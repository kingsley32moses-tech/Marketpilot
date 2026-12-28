import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../client/src/style.css', import.meta.url), 'utf8');

test('school registration grants a 14-day trial and safely extends still-running legacy school trials', () => {
  assert.match(server, /NOW\(\)\+INTERVAL '14 days'/);
  assert.match(server, /trial:\{days:14/);
  assert.match(db, /trial_ends_at=trial_starts_at\+INTERVAL '14 days'/);
  assert.match(db, /trial_ends_at>NOW\(\)/);
});

test('manual payment wizard uses one receiving number and creates a reference before transfer', () => {
  assert.match(server, /receiving_number\) VALUES\(\$1,\$2,\$3,\$4,'MWK','Airtel Money','08880902836'\)/);
  assert.match(ui, /ACEDIA PAYMENT NUMBER/);
  assert.match(ui, /08880902836/);
  assert.doesNotMatch(ui, /0880902836/);
  assert.match(ui, /Make Payment/);
  assert.match(ui, /YOUR ACEDIA PAYMENT REFERENCE/);
});

test('payment confirmation collects payer matching details and makes transaction ID optional', () => {
  assert.match(db, /sender_full_name TEXT NOT NULL DEFAULT ''/);
  assert.match(db, /sender_phone TEXT NOT NULL DEFAULT ''/);
  assert.match(db, /sender_bank_name TEXT NOT NULL DEFAULT ''/);
  assert.match(server, /transaction ID is optional/i);
  assert.match(ui, /Sender's full name/);
  assert.match(ui, /Phone number used to send the money/);
  assert.match(ui, /Bank-to-wallet/);
  assert.match(ui, /Transaction ID <span className="optional-field">\(optional\)<\/span>/);
});

test('unactivated workspace features are visually disabled while permitted personal study remains available', () => {
  assert.match(server, /subscription_access_active/);
  assert.match(ui, /subscriptionLocked/);
  assert.match(ui, /nav-link-locked/);
  assert.match(ui, /Study Room","My Library/);
  assert.match(css, /\.nav-link-locked\{filter:grayscale\(1\)/);
});

test('student roster panels use the light responsive Acedia surface', () => {
  assert.match(css, /\.school-roster-enrolment\{background:#fff!important/);
  assert.match(css, /@media\(max-width:600px\)/);
});


test('any authenticated school member can view and submit the school payment without platform-owner permission', () => {
  assert.match(server, /app\.get\("\/api\/subscription",allow\("admin","teacher","student","parent"\)/);
  assert.match(server, /app\.post\("\/api\/subscription\/manual-payment-requests",allow\("admin","teacher","student","parent"\)/);
  assert.match(server, /app\.post\("\/api\/subscription\/manual-payment-requests\/:id\/report",allow\("admin","teacher","student","parent"\)/);
  assert.match(server, /async function canSubmitWorkspaceSubscriptionPayment/);
  assert.match(server, /req\.path\.startsWith\("\/subscription\/manual-payment-requests"\)/);
  assert.match(ui, /\["Subscription",ShieldCheck\]/);
  assert.match(ui, /Any school member can help submit its payment confirmation/);
});

test('student and parent payment views do not expose other payers personal or finance history', () => {
  assert.match(server, /Non-staff school members can see the school's subscription and request status/);
  assert.match(server, /result\.payments=\[\];result\.payment_intents=\[\]/);
});
