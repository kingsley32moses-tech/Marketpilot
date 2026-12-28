import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const db=fs.readFileSync(new URL('../server/src/db.js',import.meta.url),'utf8');
const server=fs.readFileSync(new URL('../server/src/index.js',import.meta.url),'utf8');
const ui=fs.readFileSync(new URL('../client/src/main.jsx',import.meta.url),'utf8');
const css=fs.readFileSync(new URL('../client/src/affiliate-program.css',import.meta.url),'utf8');
test('trial timestamps are additive and preserve existing subscription records',()=>{
 assert.match(db,/ADD COLUMN IF NOT EXISTS trial_starts_at TIMESTAMPTZ/);
 assert.match(db,/ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ/);
});
test('new school workspaces receive exactly seven days from database time',()=>{
 assert.match(server,/status,trial_starts_at,trial_ends_at\) VALUES\(\$1,\$2,\$3,'pending',NOW\(\),NOW\(\)\+INTERVAL '7 days'\)/);
});
test('new independent teachers receive a trial but independent parent workspaces do not',()=>{
 assert.match(server,/CASE WHEN \$2='Independent Teacher Monthly' THEN NOW\(\) ELSE NULL END/);
 assert.match(server,/CASE WHEN \$2='Independent Teacher Monthly' THEN NOW\(\)\+INTERVAL '7 days' ELSE NULL END/);
});
test('server access gates accept only an unexpired trial or a paid active subscription',()=>{
 assert.match(server,/row\.trial_ends_at&&new Date\(row\.trial_ends_at\)>new Date\(\)/);
 assert.match(server,/trial_active/);
});
test('subscription UI clearly explains trial duration and expiry without charging during trial',()=>{
 assert.match(ui,/Your 7-day free trial is active/);
 assert.match(ui,/No payment is taken during the trial/);
 assert.match(ui,/trial_days_remaining/);
});
test('affiliate visual treatment matches Acedia light workspace palette',()=>{
 assert.match(css,/affiliate-intro-designed\{[^}]*background:linear-gradient\(145deg,#ffffff/);
 assert.match(css,/affiliate-intro-designed \.affiliate-reward-grid-designed>div\{background:#fff/);
 assert.doesNotMatch(css,/\.affiliate-intro-designed\{[^}]*background:linear-gradient\(145deg,#10253d/);
});
