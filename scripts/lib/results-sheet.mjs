// Reads the results sheet the same way for import-results.mjs and results-admin.mjs (check).
// Returns { sheet, C (letter of each column), byEmail: Map<email, participant[]>, skipped: string[], commonStage, rows }.
import { readXlsx } from './xlsx.mjs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { normEmail, isEmail } = require('../../api/_lib/auth.js');

export const clean = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2028\u2029]/g, ' ').replace(/\s+/g, ' ').trim();
// "КӨШЕР ДІНМҰХАМЕД" → "Көшер Дінмұхамед"; mixed-case names are left as typed.
export const nameCase = (s) =>
  s === s.toUpperCase() && /\p{Lu}{2}/u.test(s)
    ? s.toLowerCase().replace(/(^|[\s\-(])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
    : s;
const langOf = (s) => (/қазақ|казах|kazakh/i.test(s) ? 'kk' : /англ|english/i.test(s) ? 'en' : 'ru');

export function parseSheet(file) {
  const { sheets } = readXlsx(file);
  const sheet = sheets.find((s) => /результат/i.test(s.name)) || sheets[0];
  const [header, ...rows] = sheet.rows;
  const col = (re) => Object.keys(header).find((k) => re.test(clean(header[k])));
  const colLeftOf = (c) => c && String.fromCharCode(c.charCodeAt(0) - 1); // single-letter columns only (A–Z)
  // Parent e-mail: «Почта» or the bilingual «Ата-анасының … почтасы / Электронная почта родителя»; never the teacher's.
  const C = {
    code: col(/^код/i), name: col(/^фио$|^аты[- ]?жөні|^ф\.?и\.?о/i), score: col(/^результат|^балл/i), city: col(/^город/i),
    school: col(/^школа/i), attended: col(/^явка/i), grade: col(/^класс/i), lang: col(/^язык/i),
    email: col(/^почта$/i) || col(/почта родителя|ата-анасының/i),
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
  for (const k of ['name', 'score', 'email']) if (!C[k]) throw new Error(`column not found: ${k} (sheet «${sheet.name}»)`);

  // Stage date/place ("17.10.2026, Астана") sits in an unnamed column; take it per row, else the most common.
  const stageOf = (r) => Object.values(r).map(clean).find((v) => DATE.test(v)) || '';
  const counts = {};
  for (const r of rows) { const s = stageOf(r); if (s) counts[s] = (counts[s] || 0) + 1; }
  const commonStage = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || '';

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
      stage: stageOf(r) || commonStage,
      lang: langOf(clean(r[C.lang])),
    });
  }
  return { sheet, C, byEmail, skipped, commonStage, rows, put };
}
