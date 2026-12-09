'use strict';
/* Выгрузка всех результатов для админки AZ Group (www.azgroup.kz/admin → «Результаты олимпиад»).
   Один и тот же файл в atlantia-olympiads-kz и fibonacci-olympiads-kz.

   GET /api/results/export   заголовок Authorization: Bearer <RESULTS_EXPORT_TOKEN>
   → { ok, site, generatedAt, stages: { "<этап>": { importedAt } }, rows: [{ email, code, name, score, grade, school, city, stage, lang, subject?, final? }] }

   Только чтение: ничего не меняет. Без RESULTS_EXPORT_TOKEN (≥ 32 символов) адрес отвечает 404, с неверным ключом — 401.
   Ключ знает только сервер AZ Group (переменная RESULTS_SOURCES там), запрос идёт с сервера на сервер, не из браузера.
   Одна и та же строка у двух адресов почты (импорт --also) отдаётся по разу на каждый адрес — дубли убирает админка. */
const crypto = require('node:crypto');
const store = require('./store');
const { key } = require('./results');
const log = require('./log');

let subjects = null;
try { subjects = require('./subjects'); } catch { /* у Fibonacci предметов нет */ }

const readJson = (s) => { try { return s ? JSON.parse(s) : null; } catch { return null; } };
const site = () => (process.env.RESULTS_SITE || (subjects ? 'atlantia' : 'fibonacci'));

function tokenOk(req, env = process.env) {
  const want = String(env.RESULTS_EXPORT_TOKEN || '').trim();
  if (want.length < 32) return null; // выгрузка выключена
  const got = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '').trim();
  const a = crypto.createHash('sha256').update(got).digest();
  const b = crypto.createHash('sha256').update(want).digest();
  return crypto.timingSafeEqual(a, b);
}

async function exportRows(db) {
  const emails = readJson(await db.get('res:index')) || [];
  const values = await db.getMany(emails.map(key.people));
  const rows = [];
  emails.forEach((email, i) => {
    const list = readJson(values[i]);
    if (!Array.isArray(list)) return;
    for (const p of list) {
      if (!p || typeof p !== 'object') continue;
      const row = {
        email, code: String(p.code || ''), name: String(p.name || ''), score: typeof p.score === 'number' ? p.score : Number(p.score) || 0,
        grade: String(p.grade || ''), school: String(p.school || ''), city: String(p.city || ''), stage: String(p.stage || ''), lang: String(p.lang || ''),
      };
      if (subjects) {
        row.subject = subjects.SUBJECTS.includes(p.subject) ? p.subject : '';
        row.final = subjects.isFinalist(p.score);
      }
      rows.push(row);
    }
  });
  return { stages: readJson(await db.get('res:stages')) || {}, rows };
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex');
  const ok = tokenOk(req);
  if (ok === null) return res.status(404).json({ ok: false, error: 'not_found' });
  if (req.method !== 'GET') return res.status(405).json({ ok: false, error: 'method' });
  if (!ok) return res.status(401).json({ ok: false, error: 'auth' });
  const db = store.get();
  if (!db) return res.status(503).json({ ok: false, error: 'unavailable' });
  try {
    const { stages, rows } = await exportRows(db);
    return res.status(200).json({ ok: true, site: site(), generatedAt: new Date().toISOString(), stages, rows });
  } catch (e) {
    log.error('results export failed', { reason: String(e?.message || e).slice(0, 200) });
    return res.status(503).json({ ok: false, error: 'unavailable' });
  }
}

module.exports = { handler, exportRows, tokenOk };
