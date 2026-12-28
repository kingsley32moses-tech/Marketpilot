import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
const read = path => fs.readFile(new URL(path, import.meta.url), 'utf8');

test('Student activation codes are hashed, expire after 30 days and can be safely reissued', async () => {
  const db = await read('../server/src/db.js');
  const api = await read('../server/src/index.js');
  assert.match(db, /activation_code_expires_at TIMESTAMPTZ/);
  assert.match(db, /ALTER TABLE school_student_roster ADD COLUMN IF NOT EXISTS activation_code_expires_at/);
  assert.match(api, /activation_code_hash,activation_code_expires_at,created_by/);
  assert.match(api, /NOW\(\)\+INTERVAL '30 days'/);
  assert.match(api, /student-roster\/:id\/reissue-code",allow\("admin"\)/);
  assert.match(api, /claimed_user_id IS NULL AND status='enrolled' RETURNING id,full_name,identifier_type,identifier_value,activation_code_expires_at/);
  assert.match(api, /activation_code_expires_at IS NULL OR r\.activation_code_expires_at>NOW\(\)/);
});

test('Student and teacher onboarding explains the real school handoff', async () => {
  const ui = await read('../client/src/main.jsx');
  assert.match(ui, /ask the school office or your class teacher/i);
  assert.match(ui, /Acedia does not currently send student activation codes automatically by SMS, email or WhatsApp/);
  assert.match(ui, /school administrator receives an in-app notification/);
  assert.match(ui, /Issue \/ regenerate code/);
  assert.match(ui, /Copy student instructions/);
});

test('School administrators receive in-app notifications when people request or complete enrolment', async () => {
  const api = await read('../server/src/index.js');
  assert.match(api, /New \$\{relationship\} membership request/);
  assert.match(api, /New \$\{role\} membership request/);
  assert.match(api, /Student account activated/);
  assert.match(api, /FROM users WHERE school_id=\$1 AND role='admin'/);
});

test('Student roster and membership workflows remain role and school scoped', async () => {
  const api = await read('../server/src/index.js');
  assert.match(api, /app\.post\("\/api\/academic\/student-roster",allow\("admin"\)/);
  assert.match(api, /app\.post\("\/api\/academic\/student-roster\/:id\/reissue-code",allow\("admin"\)/);
  assert.match(api, /WHERE id=\$2 AND school_id=\$3 AND claimed_user_id IS NULL AND status='enrolled'/);
  assert.match(api, /app\.post\("\/api\/membership-requests\/:id\/review",allow\("admin"\)/);
});
