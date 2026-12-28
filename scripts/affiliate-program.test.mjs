import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(new URL('..',import.meta.url).pathname);
const server=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
const db=fs.readFileSync(path.join(root,'server/src/db.js'),'utf8');
const client=fs.readFileSync(path.join(root,'client/src/main.jsx'),'utf8');

test('affiliate programme persists accounts, attribution and one-time commission records',()=>{
  for(const table of ['affiliate_accounts','affiliate_referrals','affiliate_commissions'])assert.match(db,new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`));
  assert.match(db,/school_id INTEGER NOT NULL UNIQUE REFERENCES schools\(id\)/);
  assert.match(db,/status TEXT NOT NULL DEFAULT 'earned'/);
});

test('commission is credited only from verified subscription receipts covering the first full plan',()=>{
  assert.match(server,/async function awardAffiliateCommission/);
  assert.match(server,/p\.amount>=ss\.amount/);
  assert.doesNotMatch(server,/HAVING\s+SUM\(p\.amount\)>=ss\.amount/);
  assert.match(server,/ON CONFLICT\(school_id\) DO NOTHING/);
  assert.match(server,/awardAffiliateCommission\(client,payment\.school_id\)/);
  assert.match(server,/awardAffiliateCommission\(client,link\.rows\[0\]\.school_id\)/);
  assert.match(server,/awardAffiliateCommission\(client,schoolId\)/);
});

test('commission schedule matches Malawi and international pricing',()=>{
  assert.match(server,/THEN 75000 ELSE 75 END/);
  assert.match(server,/THEN 'MWK' ELSE 'USD' END/);
  assert.match(server,/amount:200000,currency:'MWK'/);
  assert.match(server,/amount:200,currency:'USD'/);
});

test('only approved affiliates can attribute new paying workspaces and self-referrals are rejected',()=>{
  assert.match(server,/referral_code=\$1 AND status='approved'/);
  assert.match(server,/affiliate\.rows\[0\]\.email\)\.toLowerCase\(\)===String\(referredEmail/);
  assert.match(server,/attachAffiliateReferral\(client,s\.rows\[0\]\.id,referralCode,cleanEmail\)/);
  assert.match(server,/if\(role==="teacher"\)await attachAffiliateReferral/);
});

test('affiliate self-service, owner approval and payout verification endpoints exist',()=>{
  for(const route of ['/api/affiliate/apply','/api/affiliate/login','/api/affiliate/dashboard','/api/affiliate/payout-request','/api/platform/affiliates','/api/platform/affiliate-commissions/:id/pay'])assert.ok(server.includes(route),`missing ${route}`);
  assert.match(server,/status='paid',paid_at=NOW\(\),paid_reference/);
  assert.match(server,/status='payout_requested'/);
});

test('registration carries referral attribution and country-based plan price',()=>{
  assert.match(client,/acedia_referral_code/);
  assert.match(client,/referralCode,email:form\.email/);
  assert.match(client,/country:form\.country,referralCode/);
  assert.match(client,/MWK 200,000/);
  assert.match(client,/USD 200/);
  assert.match(client,/function AffiliatePortal\(\)/);
  assert.match(client,/Affiliate programme/);
  assert.match(client,/Your referral activity and rewards are tracked transparently/);
  assert.match(client,/first full subscription payment/);
  assert.match(client,/From referral to reward/);
  assert.match(client,/Clear rewards\. Trackable payouts/);
  assert.doesNotMatch(client,/never collect money from the school|You do not collect the subscription fee|Registration alone earns nothing|registration by itself does not earn you anything/i);
  assert.match(server,/largest_verified_payment/);
});


test('affiliate link analytics count unique browser sessions and never identify visitors',()=>{
  assert.match(db,/CREATE TABLE IF NOT EXISTS affiliate_clicks/);
  assert.match(db,/UNIQUE\(affiliate_id,visitor_session_id\)/);
  assert.match(server,/api\/affiliate\/track-click/);
  assert.match(server,/ON CONFLICT\(affiliate_id,visitor_session_id\) DO NOTHING/);
  assert.match(server,/COUNT\(\*\)::int unique_clicks/);
});

test('approved and paused affiliates can sign in and manage payout details',()=>{
  assert.match(server,/!\['approved','paused'\]\.includes\(q\.rows\[0\]\.status\)/);
  assert.match(server,/api\/affiliate\/profile/);
  assert.match(server,/payout_method=\$2,payout_details=\$3/);
});

test('affiliate portal exposes referral stages, self-service payout settings and partner admin',()=>{
  assert.match(client,/My referrals/);
  assert.match(client,/Account settings/);
  assert.match(client,/Request available payout/);
  assert.match(client,/function PlatformAdmin\(\)/);
  assert.match(client,/Unique link visits/);
});
