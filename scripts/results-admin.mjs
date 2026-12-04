// Checking and fixing the results cabinet data by hand (parents who cannot see their child on /results).
//
//   node --env-file-if-exists=.env.local scripts/results-admin.mjs find "Құсман" "aauly2503@gmail.com" …
//       what the cabinet holds for these names / e-mails: participants, stages, scores, letter sent, account
//   node … scripts/results-admin.mjs check "Результаты 14.11.xlsx" [--stage "14.11.2026"]
//       every row of the sheet against the store: rows the import skipped (and why), addresses or children
//       missing in the store, different scores, addresses that never got the «results are published» letter
//   node … scripts/results-admin.mjs move old@mail new@mail [--name "Құсман"] [--apply]
//       moves the children (all, or the ones whose name contains --name) to another parent e-mail. Without
//       --apply only shows what would change. An old address left without children loses its account and codes.
//       Afterwards mail the new address its code: scripts/send-codes.mjs --stage "<дата>" --only new@mail --send
//       and fix the e-mail in the sheet too, or the next import brings the old address back.
//
// Docker: docker compose exec app node scripts/results-admin.mjs …  (the sheet: docker compose cp file app:/tmp/r.xlsx)
import { createRequire } from 'node:module';
import { parseSheet } from './lib/results-sheet.mjs';

const require = createRequire(import.meta.url);
const store = require('../api/_lib/store.js');
const { normEmail, isEmail } = require('../api/_lib/auth.js');
const { key } = require('../api/_lib/results.js');

const [cmd, ...rest] = process.argv.slice(2);
const flags = new Set(rest.filter((a) => a.startsWith('--') && !['--stage', '--name'].includes(a)));
const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] || '' : ''; };
const params = rest.filter((a, i) => !a.startsWith('--') && !['--stage', '--name'].includes(rest[i - 1]));

const usage = () => {
  console.error('usage: results-admin.mjs find <имя|почта>… | check <file.xlsx> [--stage дата] | move <old> <new> [--name часть ФИО] [--apply]');
  process.exit(1);
};
if (!cmd) usage();

const db = store.get();
if (!db) { console.error('no store: set DATABASE_URL (Docker) or UPSTASH_REDIS_REST_URL/TOKEN'); process.exit(1); }
const json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };
const norm = (s) => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();
const people = async (e) => json(await db.get(key.people(e)), []);
const index = json(await db.get('res:index'), []);

async function describe(email) {
  const list = await people(email);
  const acct = json(await db.get(key.acct(email)), null);
  const otp = json(await db.get(key.otp(email)), null);
  const notified = json(await db.get(key.notified(email)), []);
  const fails = Number(await db.get(key.fail(email))) || 0;
  console.log(`\n${email}${index.includes(email) ? '' : '  (НЕТ в res:index)'}`);
  for (const p of list) console.log(`  • ${p.name} — этап ${p.stage || '?'}, балл ${p.score}, класс ${p.grade || '—'}, ${p.school || '—'}, ${p.city || '—'}, язык ${p.lang}`);
  if (!list.length) console.log('  • детей нет — войти на сайт с этой почтой нельзя');
  console.log(`  письмо «результаты опубликованы»: ${notified.length ? notified.join('; ') : 'не отправлялось'}`);
  console.log(`  аккаунт: ${acct ? `есть (${acct.custom ? 'свой пароль' : 'пароль = код из письма'}, вход ${acct.t || '?'})` : 'ещё ни разу не входили'}`
    + `; действующий код: ${otp ? 'есть' : 'нет'}${fails > 10 ? '; ЗАБЛОКИРОВАН на 30 мин (много неверных паролей)' : ''}`);
}

if (cmd === 'find') {
  if (!params.length) usage();
  for (const q of params) {
    const nq = norm(q);
    const words = nq.split(' ');
    const hits = [];
    if (isEmail(normEmail(q)) && !index.includes(normEmail(q))) {
      const list = await people(normEmail(q));
      console.log(`\n«${q}»: этой почты нет среди адресов результатов${list.length ? ' (но запись res:p есть)' : ''}`);
    }
    for (const e of index) {
      if (e.includes(nq.replace(/\s/g, ''))) { hits.push(e); continue; }
      if ((await people(e)).some((p) => words.every((w) => norm(p.name).includes(w)))) hits.push(e);
    }
    if (!hits.length) console.log(`\n«${q}»: ничего не найдено в базе результатов`);
    else { console.log(`\n«${q}»: найдено адресов ${hits.length}`); for (const e of hits) await describe(e); }
  }
} else if (cmd === 'check') {
  if (!params[0]) usage();
  const stageFilter = opt('--stage');
  const { sheet, C, byEmail, skipped } = parseSheet(params[0]);
  const problems = { skipped, noAddress: [], noChild: [], score: [], notNotified: [] };
  let rowsOk = 0, total = 0;
  for (const [email, list] of byEmail) {
    const mine = list.filter((p) => !stageFilter || p.stage.includes(stageFilter));
    if (!mine.length) continue;
    total += mine.length;
    const stored = await people(email);
    if (!index.includes(email) || !stored.length) { problems.noAddress.push(`${email} — ${mine.map((p) => p.name).join(', ')}`); continue; }
    for (const p of mine) {
      const s = stored.find((x) => norm(x.name) === norm(p.name) && x.stage === p.stage);
      if (!s) problems.noChild.push(`${email} — ${p.name} (${p.stage})`);
      else if (Number(s.score) !== p.score) problems.score.push(`${email} — ${p.name}: в таблице ${p.score}, на сайте ${s.score}`);
      else rowsOk++;
    }
    const notified = json(await db.get(key.notified(email)), []);
    const stages = [...new Set(mine.map((p) => p.stage))];
    if (!stages.every((st) => notified.some((n) => st.includes(n)))) problems.notNotified.push(`${email} — ${mine.map((p) => p.name).join(', ')}`);
  }
  console.log(`лист «${sheet.name}», столбцы: ${Object.entries(C).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join(' ')}`);
  console.log(`в таблице ${total} участников с почтой${stageFilter ? ` (этап ${stageFilter})` : ''}; на сайте совпадают: ${rowsOk}`);
  const show = (title, l) => { if (l.length) { console.log(`\n${title}: ${l.length}`); for (const x of l) console.log('  ' + x); } };
  show('НЕ ЗАГРУЖЕНЫ импортом (исправьте строку в таблице и повторите импорт с --merge)', problems.skipped);
  show('почты нет на сайте (импорт этой таблицы не выполнен?)', problems.noAddress);
  show('почта есть, а ребёнка нет', problems.noChild);
  show('балл отличается', problems.score);
  show('письмо с кодом не отправлялось (send-codes.mjs --stage … --send)', problems.notNotified);
  if (Object.values(problems).every((l) => !l.length)) console.log('расхождений нет');
} else if (cmd === 'move') {
  const [from, to] = params.map(normEmail);
  if (!isEmail(from || '') || !isEmail(to || '')) usage();
  if (from === to) { console.error('адреса совпадают'); process.exit(1); }
  const nameQ = norm(opt('--name'));
  const src = await people(from);
  if (!src.length) { console.error(`у ${from} нет детей в базе — нечего переносить (проверьте: find ${from})`); process.exit(1); }
  const moving = src.filter((p) => !nameQ || nameQ.split(' ').every((w) => norm(p.name).includes(w)));
  if (!moving.length) { console.error(`у ${from} нет ребёнка с «${opt('--name')}»: ${src.map((p) => p.name).join(', ')}`); process.exit(1); }
  const staying = src.filter((p) => !moving.includes(p));
  const dst = await people(to);
  const same = (a, b) => norm(a.name) === norm(b.name) && a.stage === b.stage;
  const merged = [...dst.filter((d) => !moving.some((m) => same(m, d))), ...moving];
  console.log(`переносим ${from} → ${to}: ${moving.map((p) => `${p.name} (${p.stage})`).join(', ')}`);
  if (dst.length) console.log(`у ${to} уже есть: ${dst.map((p) => p.name).join(', ')}`);
  console.log(staying.length ? `у ${from} остаются: ${staying.map((p) => p.name).join(', ')}` : `${from} остаётся без детей — его аккаунт и коды удаляются`);
  if (!flags.has('--apply')) { console.log('ничего не изменено; добавьте --apply'); process.exit(0); }
  await db.set('res:index', JSON.stringify([...new Set([...index, to])]));
  await db.set(key.people(to), JSON.stringify(merged));
  if (staying.length) await db.set(key.people(from), JSON.stringify(staying));
  else {
    await db.del(key.people(from), key.acct(from), key.otp(from), key.otpTry(from), key.notified(from), key.fail(from));
    await db.set('res:index', JSON.stringify([...new Set([...index, to])].filter((e) => e !== from)));
  }
  const stages = [...new Set(moving.map((p) => p.stage.split(',')[0]))];
  console.log(`готово. Отправьте код на новую почту:\n  node scripts/send-codes.mjs --stage "${stages[0]}" --only ${to} --send`);
  console.log('и исправьте почту в таблице, иначе следующий импорт вернёт старый адрес.');
} else usage();

if (db.end) await db.end();
process.exit(0);
