// "Results are published" mailing: every parent address from the imported results gets a letter with its
// login (the e-mail) and a fresh 6-digit code for /results — the same code the site sends on request
// (valid 48 h; a new one can always be requested on the page; the account password is not changed).
//
//   node --env-file=.env.local scripts/send-codes.mjs --stage "14.11.2026"            list who would get it
//   node --env-file=.env.local scripts/send-codes.mjs --stage "14.11.2026" --send     send
//   … --only parent@mail.ru         one address (e.g. your own test entry added with import-results --add)
//   … --resend                      also addresses that already got this stage's letter
//
// Docker: docker compose exec app node scripts/send-codes.mjs --stage "14.11.2026" [--send]
// Run it after `import-results` (use --merge there for a new stage). Each sent address is remembered per stage
// (res:notified:<e>), so an interrupted run can simply be started again. Letters go one by one, ~2 per second
// (Resend's default limit); the language is the one of the child's olympiad («Язык» column).
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const results = require('../api/_lib/results.js');
const { normEmail } = require('../api/_lib/auth.js');
const { key } = results;

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] || '' : null; };
const send = args.includes('--send');
const resend = args.includes('--resend');
const stage = (opt('--stage') || '').trim();
const only = opt('--only') != null ? normEmail(opt('--only')) : '';
if (!stage) {
  console.error('usage: node scripts/send-codes.mjs --stage "14.11.2026" [--send] [--only email] [--resend]');
  process.exit(1);
}

const cfg = results.config();
if (!cfg.ok) { console.error('missing env: ' + cfg.invalid.join(', ')); process.exit(1); }
const db = cfg.db;
const json = (s, d) => { try { return s ? JSON.parse(s) : d; } catch { return d; } };

const index = json(await db.get('res:index'), []);
const targets = [];
for (const email of only ? [only] : index) {
  const people = json(await db.get(key.people(email)), []).filter((p) => String(p.stage || '').includes(stage));
  if (!people.length) continue;
  const done = json(await db.get(key.notified(email)), []);
  if (done.includes(stage) && !resend) continue;
  targets.push({ email, people, done, lang: people[0].lang || 'ru' });
}

console.log(`этап «${stage}»: ${targets.length} адресов к отправке${cfg.mail.dev ? ' (dev: письма в консоль)' : ''}`);
if (!send) {
  for (const t of targets) console.log(`  ${t.email} [${t.lang}] — ${t.people.map((p) => p.name).join(', ')}`);
  console.log('ничего не отправлено; добавьте --send');
  process.exit(0);
}

let ok = 0;
const failed = [];
for (const t of targets) {
  try {
    await results.issueCode(db, cfg.mail, t.email, t.lang, { ready: true });
    await db.set(key.notified(t.email), JSON.stringify([...new Set([...t.done, stage])]));
    ok++;
    process.stdout.write(`\r  отправлено ${ok}/${targets.length}`);
  } catch (e) {
    failed.push(`${t.email}: ${String(e?.message || e).slice(0, 120)}`);
  }
  await new Promise((r) => setTimeout(r, 600));
}
console.log(`\nготово: отправлено ${ok}, ошибок ${failed.length}`);
for (const f of failed) console.log('  ' + f);
if (failed.length) console.log('запустите команду ещё раз — уже получившие письмо адреса будут пропущены');
