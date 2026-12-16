'use strict';
// npm test — scripts/import-results.mjs on a temp file store (never a real database): a plain re-import must not
// silently wipe the results of earlier stages; --merge keeps them, --replace wipes them on purpose.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const SCRIPT = path.resolve(__dirname, '..', 'scripts', 'import-results.mjs');

// Minimal .xlsx (stored zip, inline strings) — enough for scripts/lib/xlsx.mjs.
function zip(files) {
  const parts = []; const dir = []; let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const n = Buffer.from(name); const d = Buffer.from(text);
    const h = Buffer.alloc(30);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt32LE(d.length, 18); h.writeUInt32LE(d.length, 22); h.writeUInt16LE(n.length, 26);
    const c = Buffer.alloc(46);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt32LE(d.length, 20); c.writeUInt32LE(d.length, 24);
    c.writeUInt16LE(n.length, 28); c.writeUInt32LE(off, 42);
    parts.push(h, n, d); dir.push(c, n); off += 30 + n.length + d.length;
  }
  const cd = Buffer.concat(dir);
  const e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(dir.length / 2, 8); e.writeUInt16LE(dir.length / 2, 10); e.writeUInt32LE(cd.length, 12); e.writeUInt32LE(off, 16);
  return Buffer.concat([...parts, cd, e]);
}
function xlsx(file, rows) {
  const cell = (ref, v) => `<c r="${ref}" t="inlineStr"><is><t>${v}</t></is></c>`;
  const body = rows.map((r, i) => `<row r="${i + 1}">${r.map((v, j) => (v === '' ? '' : cell(String.fromCharCode(65 + j) + (i + 1), v))).join('')}</row>`).join('');
  fs.writeFileSync(file, zip({
    'xl/workbook.xml': '<workbook><sheets><sheet name="Результаты" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': `<worksheet><sheetData>${body}</sheetData></worksheet>`,
  }));
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'import-'));
const storeFile = path.join(dir, 'store.json');
const HEAD = ['Код', 'ФИО', 'Балл', 'Почта', ''];
const stageA = path.join(dir, 'a.xlsx');
const stageB = path.join(dir, 'b.xlsx');
xlsx(stageA, [HEAD, ['1', 'Иванов Иван', '50', 'a@mail.ru', '17.10.2026, Астана'], ['2', 'Петров Пётр', '40', 'b@mail.ru', '17.10.2026, Астана']]);
xlsx(stageB, [HEAD, ['3', 'Сидоров Сидор', '60', 'c@mail.ru', '14.11.2026, Астана']]);

function run(...args) {
  const env = { ...process.env, RESULTS_DEV_STORE: storeFile };
  for (const k of ['DATABASE_URL', 'TEST_DATABASE_URL', 'UPSTASH_REDIS_REST_URL', 'KV_REST_API_URL', 'VERCEL']) delete env[k];
  return spawnSync(process.execPath, [SCRIPT, ...args], { env, encoding: 'utf8' });
}
const people = (e) => { const s = JSON.parse(fs.readFileSync(storeFile, 'utf8')); return s['res:p:' + e] ? JSON.parse(s['res:p:' + e].v) : null; };

test('a plain import refuses to wipe earlier stages; --merge keeps them; --replace wipes on purpose', () => {
  let r = run(stageA);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(people('a@mail.ru').length, 1);

  // the same single stage again (a corrected sheet) still works without flags
  r = run(stageA);
  assert.equal(r.status, 0, r.stderr);

  // a new stage without --merge would delete stage 17.10 for everybody: refused, nothing written
  const before = fs.readFileSync(storeFile, 'utf8');
  r = run(stageB);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /--merge/);
  assert.equal(fs.readFileSync(storeFile, 'utf8'), before);

  r = run(stageB, '--merge');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(people('a@mail.ru')[0].stage, '17.10.2026, Астана');
  assert.equal(people('c@mail.ru')[0].stage, '14.11.2026, Астана');

  r = run(stageA);
  assert.equal(r.status, 1, 'stage 14.11 would be lost');

  r = run(stageA, '--replace');
  assert.equal(r.status, 0, r.stderr);
  assert.equal(people('c@mail.ru'), null);
  assert.equal(people('b@mail.ru').length, 1);
});
