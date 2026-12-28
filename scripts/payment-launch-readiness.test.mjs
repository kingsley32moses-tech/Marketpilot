import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { encryptPayoutDetails, decryptPayoutDetails, payoutEncryptionKeyReady } from '../server/src/payout-security.js';

const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
const ui = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
const preflight = fs.readFileSync(new URL('./preflight.mjs', import.meta.url), 'utf8');

test('affiliate payout details use authenticated AES-256-GCM encryption at rest', () => {
  const previous = process.env.PAYOUT_DETAILS_ENCRYPTION_KEY;
  process.env.PAYOUT_DETAILS_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString('base64');
  try {
    const plain = 'Example Bank | 1234567890 | Name';
    const encrypted = encryptPayoutDetails(plain);
    assert.ok(encrypted.startsWith('enc:v1:'));
    assert.ok(!encrypted.includes('1234567890'));
    assert.equal(decryptPayoutDetails(encrypted), plain);
    const tampered = encrypted.slice(0, -2) + 'AA';
    assert.throws(() => decryptPayoutDetails(tampered));
    assert.equal(decryptPayoutDetails('Legacy Mobile Money number'), 'Legacy Mobile Money number');
    assert.equal(payoutEncryptionKeyReady(), true);
  } finally {
    if (previous === undefined) delete process.env.PAYOUT_DETAILS_ENCRYPTION_KEY;
    else process.env.PAYOUT_DETAILS_ENCRYPTION_KEY = previous;
  }
});

test('provider receipts are unique independently of webhook event IDs', () => {
  assert.match(db, /CREATE TABLE IF NOT EXISTS platform_provider_receipts/);
  assert.match(db, /UNIQUE\(provider,provider_reference\)/);
  assert.match(server, /ON CONFLICT\(provider,provider_reference\) DO NOTHING RETURNING id/);
});

test('PayPal is USD-only and validates the verified sale against the current subscription price', () => {
  assert.match(server, /PayPal checkout is reserved for USD subscriptions/);
  assert.match(server, /v1\/billing\/plans\/\$\{encodeURIComponent\(c\.planId\)\}/);
  assert.match(server, /planPrice\?\.currency_code/);
  assert.match(server, /resource\.amount\?\.value\?\?resource\.amount\?\.total/);
  assert.match(server, /resource\.amount\?\.currency_code\|\|resource\.amount\?\.currency/);
  assert.match(server, /expected_currency/);
  assert.match(server, /expected_amount/);
  assert.match(server, /NOW\(\)\+INTERVAL '30 days'/);
  assert.match(server, /available_at<=NOW\(\)/);
  assert.match(server, /affiliate-commissions\/:id\/void/);
  assert.match(server, /supplementary_data\?\.related_ids\?\.subscription_id/);
});

test('TelcoMW verifies the server-bound reference and PD status, comparing optional amount/currency fields when supplied', () => {
  assert.match(server, /feedback\.amount===undefined\?null:Number\(feedback\.amount\)/);
  assert.match(server, /TelcoMW returned an amount that does not match this payment request/);
  assert.match(server, /providerCurrency!==null&&providerCurrency!==\'MWK\'/);
  assert.match(server, /TelcoMW's documented status response confirms the unique reference and PD/);
});

test('subscription checkout uses the manual Malawi mobile-money reference flow and defers international payments', () => {
  assert.match(ui, /Make Payment/);
  assert.match(ui, /08880902836/);
  assert.match(ui, /STEP 2 · MAKE YOUR PAYMENT/);
  assert.match(ui, /Airtel Money/);
  assert.match(ui, /TNM Mpamba/);
  assert.match(ui, /International payments are coming soon/);
  assert.match(server, /manual-payment-requests/);
});

test('bank settlement records are separate from income and retain void audit details', () => {
  assert.match(db, /CREATE TABLE IF NOT EXISTS platform_bank_settlements/);
  assert.match(db, /UNIQUE\(bank_name,account_label,currency,bank_reference\)/);
  assert.match(server, /app\.post\(\"\/api\/platform\/finance\/settlements\",platformAuth/);
  assert.match(server, /app\.patch\(\"\/api\/platform\/finance\/settlements\/:id\/void\",platformAuth/);
  assert.match(server, /provider==='TelcoMW'&&currency!=='MWK'/);
  assert.match(server, /provider==='PayPal'&&currency!=='USD'/);
  assert.match(ui, /Provider settlements received by bank/);
  assert.match(ui, /voidBankSettlement/);
});

test('production launch gate validates provider and payout environment configuration', () => {
  assert.match(preflight, /REQUIRE_LIVE_PAYMENTS/);
  assert.match(preflight, /PAYOUT_DETAILS_ENCRYPTION_KEY/);
  assert.match(preflight, /PAYPAL_WEBHOOK_ID/);
  assert.match(preflight, /TELCOMW_IPN_URL/);
});
