import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
const api = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const study = fs.readFileSync(new URL('../client/src/StudyExperience.jsx', import.meta.url), 'utf8');
const workspace = fs.readFileSync(new URL('../client/src/AcademicWorkspace.jsx', import.meta.url), 'utf8');

test('study integrity events are stored with school, student, material and journey boundaries', () => {
  assert.match(db, /CREATE TABLE IF NOT EXISTS resource_study_integrity_events/);
  assert.match(db, /school_id INTEGER NOT NULL REFERENCES schools\(id\)/);
  assert.match(db, /journey_id BIGINT NOT NULL REFERENCES resource_study_journeys\(id\)/);
});

test('student event endpoint accepts only the supported, bounded integrity signals', () => {
  assert.match(api, /app\.post\("\/api\/study\/journeys\/:id\/integrity-events"/);
  assert.match(api, /if\(!allowed\[eventType\]\)return res\.status\(400\)/);
  assert.match(api, /INTERVAL '1 minute'/);
});

test('rapid page changes create review signals without declaring cheating', () => {
  assert.match(api, /seconds<8/);
  assert.match(api, /'rapid_page_turn','review'/);
  assert.match(workspace, /not proof of cheating/i);
});

test('Study Room reports visibility changes and pasted recall text transparently', () => {
  assert.match(study, /visibilitychange/);
  assert.match(study, /onPaste=\{recordPasteAttempt\}/);
  assert.match(study, /not automatic proof of cheating/);
});

test('teachers can review integrity events within their school and assigned classes', () => {
  assert.match(api, /app\.get\("\/api\/academic\/study-journeys\/:id\/integrity-events",allow\("admin","teacher"\)/);
  assert.match(api, /You can only review learning evidence for your assigned classes/);
  assert.match(workspace, /Integrity activity signals/);
});
