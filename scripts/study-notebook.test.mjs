import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';

const read = path => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('Study Notebook uses an additive student-owned schema and preserves page notes', async () => {
  const db = await read('../server/src/db.js');
  assert.match(db, /CREATE TABLE IF NOT EXISTS student_study_notebook_entries/);
  assert.match(db, /student_id INTEGER NOT NULL REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(db, /material_id INTEGER REFERENCES materials\(id\) ON DELETE SET NULL/);
  assert.match(db, /ALTER TABLE student_study_notebook_entries ADD COLUMN IF NOT EXISTS page_number/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS resource_study_notes/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS resource_study_bookmarks/);
});

test('Notebook APIs scope list, update and delete operations to the signed-in student and school', async () => {
  const server = await read('../server/src/index.js');
  assert.match(server, /app\.get\("\/api\/study\/notebook",allow\("student"\)/);
  assert.match(server, /app\.post\("\/api\/study\/notebook",allow\("student"\)/);
  assert.match(server, /app\.put\("\/api\/study\/notebook\/:id",allow\("student"\)/);
  assert.match(server, /app\.delete\("\/api\/study\/notebook\/:id",allow\("student"\)/);
  assert.match(server, /WHERE id=\$11 AND school_id=\$12 AND student_id=\$13 RETURNING \*/);
  assert.match(server, /WHERE id=\$1 AND school_id=\$2 AND student_id=\$3 RETURNING id/);
  assert.match(server, /accessibleStudyMaterial\(req\.user,materialId\)/);
});

test('Notebook teacher sharing is explicit and does not expose private entries', async () => {
  const server = await read('../server/src/index.js');
  assert.match(server, /shared_with_teacher=TRUE ORDER BY updated_at DESC LIMIT 500/);
  assert.match(server, /allow\("admin","teacher"\)/);
  assert.match(server, /notebook\.rows\.map\(n=>\(\{\.\.\.n,note_type:"notebook"\}\)\)/);
});

test('Study Room exposes notebook creation, editing, search, categories and keeps quick page notes', async () => {
  const ui = await read('../client/src/StudyExperience.jsx');
  assert.match(ui, /My Study Notebook/);
  assert.match(ui, /Create your first note/);
  assert.match(ui, /Search your notebook/);
  assert.match(ui, /Chapter summaries/);
  assert.match(ui, /Formula & key points/);
  assert.match(ui, /Share this note with my teacher/);
  assert.match(ui, /Quick page note/);
  assert.match(ui, /Save note/);
  assert.match(ui, /Delete/);
});
