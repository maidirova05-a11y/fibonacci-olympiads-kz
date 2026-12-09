'use strict';
// npm test — GET /api/results/export (выгрузка для админки AZ Group) на файловом хранилище.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const store = require('../api/_lib/store');
const handler = require('../api/results/export');

const TOKEN = 'export-token-export-token-export-token-1';
let db;

function call({ method = 'GET', auth } = {}) {
  const req = { method, headers: auth ? { authorization: auth } : {}, query: {} };
  const out = { headers: {} };
  const res = {
    setHeader: (k, v) => { out.headers[k.toLowerCase()] = v; },
    status(c) { out.status = c; return res; },
    json(b) { out.body = b; return res; },
  };
  return Promise.resolve(handler(req, res)).then(() => out);
}

test.before(async () => {
  db = store.fileStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'res-export-')), 'store.json'));
  store._set(db);
  await db.set('res:index', JSON.stringify(['a@x.kz', 'b@x.kz', 'gone@x.kz']));
  await db.set('res:p:a@x.kz', JSON.stringify([
    { code: 'A1', name: 'Аман Ахметов', score: 72, grade: '5', school: 'Школа 1', city: 'Астана', stage: '17.10.2026, Астана', lang: 'kk', subject: 'math' },
    { code: 'A2', name: 'Дана Ахметова', score: 40, grade: '7', school: 'Школа 1', city: 'Астана', stage: '14.11.2026, Алматы', lang: 'ru', subject: 'physics' },
  ]));
  await db.set('res:p:b@x.kz', JSON.stringify([{ code: 'B1', name: 'Bob', score: '55.5', grade: '9', school: '', city: 'Шымкент', stage: '17.10.2026, Астана', lang: 'en', subject: 'math' }]));
  await db.set('res:stages', JSON.stringify({ '17.10.2026, Астана': { importedAt: '2026-10-25T10:00:00.000Z' } }));
});
test.afterEach(() => { delete process.env.RESULTS_EXPORT_TOKEN; });

test('switched off without RESULTS_EXPORT_TOKEN, 401 with a wrong key, GET only', async () => {
  assert.equal((await call({ auth: 'Bearer ' + TOKEN })).status, 404);
  process.env.RESULTS_EXPORT_TOKEN = 'short';
  assert.equal((await call({ auth: 'Bearer short' })).status, 404);
  process.env.RESULTS_EXPORT_TOKEN = TOKEN;
  assert.equal((await call()).status, 401);
  assert.equal((await call({ auth: 'Bearer ' + TOKEN.slice(1) })).status, 401);
  assert.equal((await call({ method: 'POST', auth: 'Bearer ' + TOKEN })).status, 405);
});

test('returns every row with the parent e-mail, stage meta, no-store', async () => {
  process.env.RESULTS_EXPORT_TOKEN = TOKEN;
  const r = await call({ auth: 'Bearer ' + TOKEN });
  assert.equal(r.status, 200);
  assert.equal(r.headers['cache-control'], 'no-store');
  assert.equal(r.body.ok, true);
  assert.equal(r.body.rows.length, 3);
  assert.deepEqual(r.body.stages, { '17.10.2026, Астана': { importedAt: '2026-10-25T10:00:00.000Z' } });
  const bob = r.body.rows.find((x) => x.code === 'B1');
  assert.equal(bob.email, 'b@x.kz');
  assert.equal(bob.score, 55.5);
  if ('subject' in bob) {
    assert.equal(r.body.site, 'atlantia');
    assert.equal(bob.subject, 'math');
    assert.equal(bob.final, true);
    assert.equal(r.body.rows.find((x) => x.code === 'A2').final, false);
  } else {
    assert.equal(r.body.site, 'fibonacci');
  }
});
