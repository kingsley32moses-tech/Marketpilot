import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const server=fs.readFileSync(new URL('../server/src/index.js',import.meta.url),'utf8');
const db=fs.readFileSync(new URL('../server/src/db.js',import.meta.url),'utf8');
const migration=fs.readFileSync(new URL('../server/migrations/20261221_manual_whatsapp_subscription_payments.sql',import.meta.url),'utf8');
const client=fs.readFileSync(new URL('../client/src/main.jsx',import.meta.url),'utf8');

test('manual mobile-money payment references use an additive persistent table and status lifecycle',()=>{
 assert.match(db,/CREATE TABLE IF NOT EXISTS manual_subscription_payment_requests/);
 assert.match(migration,/serial_reference TEXT NOT NULL UNIQUE/);
 assert.match(migration,/reference_issued.*payment_reported.*verified/);
});
test('school and independent teacher owners can request only MWK Airtel Money or Mpamba references',()=>{
 assert.match(server,/app\.post\("\/api\/subscription\/manual-payment-requests",allow\("admin","teacher"\)/);
 assert.match(server,/\["Airtel Money","TNM Mpamba"\]/);
 assert.match(server,/canManageWorkspaceSubscription\(req,res\)/);
 assert.match(server,/String\(subscription\.currency\)\.toUpperCase\(\)!=="MWK"/);
});
test('owner verification checks the actual provider transaction reference before activating one month',()=>{
 assert.match(server,/app\.patch\("\/api\/platform\/manual-subscription-payments\/:id\/verify",platformAuth/);
 assert.match(server,/That mobile-money transaction reference has already been recorded/);
 assert.match(server,/status='active',starts_at=GREATEST\(COALESCE\(ends_at\+1,CURRENT_DATE\)/);
 assert.match(server,/verified_by=\$2,verified_at=NOW\(\)/);
});
test('WhatsApp payment contact numbers are environment configured and never embedded in source',()=>{
 assert.match(server,/ACEDIA_WHATSAPP_NUMBER/);
 assert.match(server,/ACEDIA_MPAMBA_NUMBER/);
 assert.match(server,/ACEDIA_AIRTEL_MONEY_NUMBER/);
 assert.match(client,/https:\/\/wa\.me\//);
});
test('paid marketplace and live-session checkout remain unavailable until merchant arrangements are ready',()=>{
 assert.match(server,/Paid course sales are on the upcoming release list/);
 assert.match(server,/Paid course checkout is coming soon/);
 assert.match(server,/Paid live-session admission is coming soon/);
});
test('affiliate applications and referral tracking remain closed until February 2027',()=>{
 assert.match(server,/Partner Programme is preparing for its February 2027 launch/);
 assert.match(server,/Acedia Partner Programme launches in February 2027/);
 assert.match(server,/New referral attribution is paused until the February 2027 partner-programme launch/);
 assert.match(client,/AffiliateComingSoon/);
 assert.match(client,/Launching February 2027/);
});

test('customers can report a mobile-money transaction ID without activating their subscription',()=>{
 assert.match(server,/app\.post\("\/api\/subscription\/manual-payment-requests\/:id\/report",allow\("admin","teacher"\)/);
 assert.match(server,/status='payment_reported',updated_at=NOW\(\)/);
 assert.match(server,/Your transaction ID has been submitted/);
 assert.match(server,/if\(current\.rows\[0\]\.status==="verified"\)/);
 assert.match(client,/Submit payment details for review/);
 assert.match(client,/Payment details received/);
});
test('subscription help explains the full manual process and the Malawi payment review window',()=>{
 assert.match(client,/How to complete your payment/);
 assert.match(client,/12:00 a\.m\. and 4:00 a\.m\. Malawi time \(CAT\)/);
 assert.match(client,/This is a review window, not a promise of instant activation/);
 assert.match(client,/Never share your mobile-money PIN/);
});
test('expired independent-teacher workspaces are routed to the accessible subscription page',()=>{
 assert.match(client,/INDEPENDENT_TEACHER_SUBSCRIPTION_REQUIRED/);
 assert.match(client,/sessionRole==="teacher"&&sessionIsIndependent/);
 assert.match(client,/if\(page==="Subscription"\)/);
});
