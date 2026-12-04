// Loads olympiad results from the Excel sheet into the results cabinet store.
//
//   node --env-file=.env.local scripts/import-results.mjs "Результаты.xlsx"          production (Upstash)
//   node scripts/import-results.mjs "Результаты.xlsx"                                local .data/dev-store.json
//   … --dry                                    only print the summary, write nothing
//   … --add "ФИО|email|балл[|класс|школа|город]"   extra participant (repeatable), e.g. a test entry
//   … --merge                                  add a new stage: results of other stages stay, rows of the stages in
//                                              this sheet replace the earlier import of those stages, no address is removed
//
// Get .env.local with `vercel env pull .env.local` (it holds the Upstash keys). The sheet named
// «Результаты» is read (or the first sheet); columns are found by their header text, so their order may
// change. A certificate is issued ONLY to the address in the «Почта» column (parent e-mail); rows without
// it, without a score or with «Явка» = 0 are skipped and listed. One e-mail may have several children.
// Without --merge re-running replaces the previous import completely (accounts and passwords are kept).
// The name column may have no header (sheet of 14.11.2026): then it is the column left of «Балл/Результат».
import { createRequire } from 'node:module';
import { parseSheet, clean, nameCase } from './lib/results-sheet.mjs';

const require = createRequire(import.meta.url);
const store = require('../api/_lib/store.js');
const { normEmail, isEmail } = require('../api/_lib/auth.js');
const { key } = require('../api/_lib/results.js');

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const merge = args.includes('--merge');
const adds = [];
let file = '';
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--add') adds.push(args[++i] || '');
  else if (!args[i].startsWith('--')) file = args[i];
}
if (!file) {
  console.error('usage: node scripts/import-results.mjs <file.xlsx> [--dry] [--merge] [--add "ФИО|email|балл"]');
  process.exit(1);
}

const { sheet, C, byEmail, skipped, commonStage, put } = (() => {
  try { return parseSheet(file); } catch (e) { console.error(e.message); process.exit(1); }
})();

for (const a of adds) {
  const [name, mail, score, grade = '', school = '', city = ''] = a.split('|').map(clean);
  const email = normEmail(mail);
  if (!name || !isEmail(email) || !/^\d+([.,]\d+)?$/.test(score || '')) { console.error(`bad --add «${a}», expected "ФИО|email|балл"`); process.exit(1); }
  put(email, { code: '', name: nameCase(name), score: Number(score.replace(',', '.')), grade, school, city: city || commonStage.split(',')[1]?.trim() || '', stage: commonStage, lang: 'ru' });
}

const total = [...byEmail.values()].reduce((n, l) => n + l.length, 0);
console.log(`лист «${sheet.name}»: ${total} участников, ${byEmail.size} адресов почты`);
for (const [e, l] of byEmail) if (l.length > 1) console.log(`  несколько детей на одной почте: ${e} — ${l.map((p) => p.name).join(', ')}`);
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
  console.log(`добавлено в ${where} (этапы: ${[...stages].join('; ')}); у этих адресов сохранено прежних результатов: ${kept}; всего адресов: ${new Set([...old, ...byEmail.keys()]).size}`);
} else {
  // Index first (old ∪ new): an interrupted import never leaves keys the next run does not know about.
  await db.set('res:index', JSON.stringify([...new Set([...old, ...byEmail.keys()])]));
  for (const [email, list] of byEmail) await db.set(key.people(email), JSON.stringify(list));
  const gone = old.filter((e) => !byEmail.has(e));
  // Addresses no longer in the sheet lose their results, account (so sessions) and pending code.
  if (gone.length) await db.del(...gone.flatMap((e) => [key.people(e), key.acct(e), key.otp(e), key.otpTry(e), key.notified(e)]));
  await db.set('res:index', JSON.stringify([...byEmail.keys()]));
  console.log(`записано в ${where}; удалено старых адресов: ${gone.length}`);
}
