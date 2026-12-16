// Loads olympiad results from the Excel sheet into the results cabinet store.
//
//   node --env-file=.env.local scripts/import-results.mjs "Результаты.xlsx"          production (Upstash)
//   node scripts/import-results.mjs "Результаты.xlsx"                                local .data/dev-store.json
//   … --dry                                    only print the summary, write nothing
//   … --add "ФИО|email|балл[|класс|школа|город]"   extra participant (repeatable), e.g. a test entry
//   … --stage "28.11.2026, Астана"             one stage for every row (the sheet's own date cells are ignored), e.g. when they
//                                              read «28.11.2026 Только для школы …» or registrants picked another date
//   … --merge                                  add a new stage: results of other stages stay, rows of the stages in
//                                              this sheet replace the earlier import of those stages, no address is removed
//   … --replace                                without --merge: allow wiping the stored results of stages that are not in this sheet
//
// Get .env.local with `vercel env pull .env.local` (it holds the Upstash keys). The sheet named
// «Результаты» is read (or the first sheet); columns are found by their header text, so their order may
// change. A certificate is issued ONLY to the address in the «Почта» column (parent e-mail); rows without
// it, without a score or with «Явка» = 0 are skipped and listed. One e-mail may have several children.
// Without --merge re-running replaces the previous import completely (accounts and passwords are kept); if the store
// holds stages this sheet does not have, it stops (they would be lost) unless --replace is given.
// Every run records when each of its stages was published (key res:stages) — shown in the admin as «дата публикации».
// The name column may have no header (sheet of 14.11.2026): then it is the column left of «Балл/Результат».
import { createRequire } from 'node:module';
import { readXlsx } from './lib/xlsx.mjs';

const require = createRequire(import.meta.url);
const store = require('../api/_lib/store.js');
const { normEmail, isEmail } = require('../api/_lib/auth.js');
const { key } = require('../api/_lib/results.js');

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const merge = args.includes('--merge');
const replace = args.includes('--replace');
const adds = [];
let file = '';
let stageArg = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--add') adds.push(args[++i] || '');
  else if (args[i] === '--stage') stageArg = String(args[++i] || '').replace(/\s+/g, ' ').trim();
  else if (!args[i].startsWith('--')) file = args[i];
}
if (!file) {
  console.error('usage: node scripts/import-results.mjs <file.xlsx> [--dry] [--merge | --replace] [--add "ФИО|email|балл"]');
  process.exit(1);
}

const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
// "КӨШЕР ДІНМҰХАМЕД" → "Көшер Дінмұхамед"; mixed-case names are left as typed.
const nameCase = (s) =>
  s === s.toUpperCase() && /\p{Lu}{2}/u.test(s)
    ? s.toLowerCase().replace(/(^|[\s\-(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    : s;
const langOf = (s) => (/қазақ|казах|kazakh/i.test(s) ? 'kk' : /англ|english/i.test(s) ? 'en' : 'ru');

const { sheets } = readXlsx(file);
const sheet = sheets.find((s) => /результат/i.test(s.name)) || sheets[0];
const [header, ...rows] = sheet.rows;
const col = (re) => Object.keys(header).find((k) => re.test(clean(header[k])));
const colLeftOf = (c) => c && String.fromCharCode(c.charCodeAt(0) - 1); // single-letter columns only (A–Z)
// Parent e-mail: «Почта» or the bilingual «Ата-анасының … почтасы / Электронная почта родителя»; never the teacher's
// (and never «Ата-анасының ТАӘ … ФИО родителя», the parent's name, which comes first in the form).
// Other bilingual headers of the registration form («Қатысушының ТАӘ … ФИО участника», «Мектеп Школа», «Сынып Класс») are recognised too.
const C = {
  code: col(/^код/i), name: col(/^фио$|^аты[- ]?жөні|^ф\.?и\.?о/i) || col(/фио участника/i), score: col(/^результат|^балл/i), city: col(/^город/i) || col(/(^|\s)город$/i),
  school: col(/^школа/i) || col(/(^|\s)школа$/i), attended: col(/^явка/i), grade: col(/^класс/i) || col(/(^|\s)класс$/i), lang: col(/^язык/i) || col(/язык участия/i),
  email: col(/^почта$/i) || col(/почта родителя|ата-анасының.*почта/i),
};
if (!C.name && C.score && !header[colLeftOf(C.score)]) C.name = colLeftOf(C.score);
// Columns without a header (sheet of 14.11.2026): city, school, language — the column where most filled
// cells look right. City = the place named in the stage cell («14.11.2026, Астана»).
const DATE = /^\d{2}\.\d{2}\.\d{4}(,\s*[^,]+)?$/;
const looks = (test) => {
  let best, bestShare = 0.5;
  for (const k of new Set(rows.flatMap(Object.keys))) {
    if (clean(header[k]) || Object.values(C).includes(k)) continue;
    const vals = rows.map((r) => clean(r[k])).filter(Boolean);
    const share = vals.length >= 3 ? vals.filter(test).length / vals.length : 0;
    if (share > bestShare) [best, bestShare] = [k, share];
  }
  return best;
};
const places = new Set(rows.flatMap((r) => Object.values(r).map(clean).filter((v) => DATE.test(v) && v.includes(',')).map((v) => v.split(',')[1].trim().toLowerCase())));
C.lang ||= looks((v) => /^(қазақ|русский|орыс|english|ағылшын)/i.test(v));
C.city ||= looks((v) => places.has(v.toLowerCase()));
C.school ||= looks((v) => /школ|мектеп|лицей|гимнази|school|nis|binom|№\s*\d/i.test(v));
for (const k of ['name', 'score', 'email']) if (!C[k]) { console.error(`column not found: ${k} (sheet «${sheet.name}») — подпишите в первой строке столбцы «ФИО», «Балл», «Почта»`); process.exit(1); }

// Stage date/place ("17.10.2026, Астана") sits in an unnamed column; take it per row, else the most common.
if (stageArg && !DATE.test(stageArg)) { console.error(`bad --stage «${stageArg}», expected "ДД.ММ.ГГГГ, Город"`); process.exit(1); }
const stageOf = (r) => stageArg || Object.values(r).map(clean).find((v) => DATE.test(v)) || '';
const counts = {};
for (const r of rows) { const s = stageOf(r); if (s) counts[s] = (counts[s] || 0) + 1; }
const commonStage = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
if (!commonStage) { console.error('в таблице нет даты этапа вида «28.11.2026, Астана» — укажите её: --stage "ДД.ММ.ГГГГ, Город"'); process.exit(1); }
let noStage = 0; // rows without a date cell of their own: they get the most common stage

const byEmail = new Map();
const skipped = [];
const put = (email, p) => {
  if (!byEmail.has(email)) byEmail.set(email, []);
  byEmail.get(email).push(p);
};

for (const r of rows) {
  const name = nameCase(clean(r[C.name]));
  if (!name || (!r[C.code] && !r[C.score] && !r[C.email])) continue; // group headers like «Аудит 1 каз», empty rows
  const score = clean(r[C.score]);
  const email = normEmail(r[C.email]);
  const why = !email ? 'нет почты' : !isEmail(email) ? `некорректная почта «${clean(r[C.email])}»` : !/^\d+([.,]\d+)?$/.test(score) ? 'нет балла' : C.attended && clean(r[C.attended]) === '0' ? 'неявка' : '';
  if (why) { skipped.push(`${clean(r[C.code]) || '—'} ${name}: ${why}`); continue; }
  put(email, {
    code: clean(r[C.code]),
    name,
    score: Number(score.replace(',', '.')),
    grade: clean(r[C.grade]),
    school: clean(r[C.school]),
    city: clean(r[C.city]),
    stage: stageOf(r) || (noStage++, commonStage),
    lang: langOf(clean(r[C.lang])),
  });
}

for (const a of adds) {
  const [name, mail, score, grade = '', school = '', city = ''] = a.split('|').map(clean);
  const email = normEmail(mail);
  if (!name || !isEmail(email) || !/^\d+([.,]\d+)?$/.test(score || '')) { console.error(`bad --add «${a}», expected "ФИО|email|балл"`); process.exit(1); }
  put(email, { code: '', name: nameCase(name), score: Number(score.replace(',', '.')), grade, school, city: city || commonStage.split(',')[1]?.trim() || '', stage: commonStage, lang: 'ru' });
}

const total = [...byEmail.values()].reduce((n, l) => n + l.length, 0);
console.log(`лист «${sheet.name}»: ${total} участников, ${byEmail.size} адресов почты`);
for (const [e, l] of byEmail) if (l.length > 1) console.log(`  несколько детей на одной почте: ${e} — ${l.map((p) => p.name).join(', ')}`);
if (noStage) console.log(`  без своей даты этапа: ${noStage} — записаны в «${commonStage}»; если это не так, укажите --stage "ДД.ММ.ГГГГ, Город"`);
if (Object.keys(counts).length > 1 && !stageArg) console.log(`  в таблице несколько этапов: ${Object.entries(counts).map(([k, n]) => `${k} (${n})`).join('; ')}`);
if (skipped.length) {
  console.log(`пропущено ${skipped.length} (сертификат не выдаётся, пока в таблице нет почты):`);
  for (const s of skipped) console.log('  ' + s);
}
if (dry) {
  console.log('столбцы: ' + Object.entries(C).filter(([, v]) => v).map(([k, v]) => k + '=' + v).join(' '));
  console.log('пример: ' + JSON.stringify([...byEmail.values()][0]?.[0]));
  process.exit(0);
}

const db = store.get();
if (!db) { console.error('no store: set UPSTASH_REDIS_REST_URL/TOKEN (or KV_REST_API_URL/TOKEN)'); process.exit(1); }
const old = JSON.parse((await db.get('res:index')) || '[]');
const where = db.kind === 'redis' ? 'Upstash Redis' : db.kind === 'postgres' ? 'Postgres' : '.data/dev-store.json';

if (merge) {
  // New stage on top of the earlier ones: per address, drop the earlier rows of the stages in this sheet
  // (a corrected sheet replaces them) and append the new rows. Nobody is removed.
  const stages = new Set([...byEmail.values()].flat().map((p) => p.stage));
  await db.set('res:index', JSON.stringify([...new Set([...old, ...byEmail.keys()])]));
  let kept = 0;
  for (const [email, list] of byEmail) {
    const prev = JSON.parse((await db.get(key.people(email))) || '[]').filter((p) => !stages.has(p.stage));
    kept += prev.length;
    await db.set(key.people(email), JSON.stringify([...prev, ...list]));
  }
  const meta = JSON.parse((await db.get('res:stages')) || '{}') || {};
  for (const s of stages) meta[s] = { importedAt: new Date().toISOString() };
  await db.set('res:stages', JSON.stringify(meta));
  console.log(`добавлено в ${where} (этапы: ${[...stages].join('; ')}); у этих адресов сохранено прежних результатов: ${kept}; всего адресов: ${new Set([...old, ...byEmail.keys()]).size}`);
} else {
  // A plain import replaces everything: refuse when that would silently drop the results of other stages.
  if (!replace) {
    const stages = new Set([...byEmail.values()].flat().map((p) => p.stage));
    const lost = new Set();
    for (const v of old.length ? await db.getMany(old.map(key.people)) : []) {
      let list; try { list = JSON.parse(v || '[]'); } catch { list = []; }
      if (Array.isArray(list)) for (const p of list) if (p && p.stage && !stages.has(p.stage)) lost.add(p.stage);
    }
    if (lost.size) {
      console.error(`ничего не записано: без --merge будут удалены результаты этапов ${[...lost].join('; ')}. Новый этап — добавьте --merge; заменить всё намеренно — --replace`);
      process.exit(1);
    }
  }
  // Index first (old ∪ new): an interrupted import never leaves keys the next run does not know about.
  await db.set('res:index', JSON.stringify([...new Set([...old, ...byEmail.keys()])]));
  for (const [email, list] of byEmail) await db.set(key.people(email), JSON.stringify(list));
  const gone = old.filter((e) => !byEmail.has(e));
  // Addresses no longer in the sheet lose their results, account (so sessions) and pending code.
  if (gone.length) await db.del(...gone.flatMap((e) => [key.people(e), key.acct(e), key.otp(e), key.otpTry(e), key.notified(e)]));
  await db.set('res:index', JSON.stringify([...byEmail.keys()]));
  const now = new Date().toISOString();
  await db.set('res:stages', JSON.stringify(Object.fromEntries([...new Set([...byEmail.values()].flat().map((p) => p.stage))].map((s) => [s, { importedAt: now }]))));
  console.log(`записано в ${where}; удалено старых адресов: ${gone.length}`);
}
