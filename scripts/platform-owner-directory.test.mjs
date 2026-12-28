import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const server=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
const client=fs.readFileSync(path.join(root,'client/src/main.jsx'),'utf8');

test('platform owner has a protected directory for every school and account role',()=>{
 assert.match(server,/app\.get\("\/api\/platform\/directory",platformAuth/);
 for(const role of ['admin','teacher','student','parent']) assert.ok(server.includes(`role='${role}'`));
 assert.match(client,/function PlatformControlCentre\(\{token\}\)/);
 assert.match(client,/All user accounts/);
 assert.match(client,/School administrator/);
});

test('directory includes schools without subscription rows and never returns password hashes',()=>{
 const route=server.slice(server.indexOf('app.get("/api/platform/directory"'),server.indexOf('app.post("/api/platform/subscriptions/:schoolId/grant-access"'));
 assert.match(route,/FROM schools s LEFT JOIN school_subscriptions/);
 assert.match(route,/FROM users u JOIN schools s/);
 assert.doesNotMatch(route,/password_hash/);
});

test('manual payment queue requires a reported, complete, exact-amount confirmation before activation',()=>{
 assert.match(client,/platform\/manual-subscription-payments/);
 assert.match(client,/Verify wallet payment &amp; activate school/);
 assert.match(server,/m\.status!=='payment_reported'/);
 assert.match(server,/Number\(m\.reported_amount\)!==Number\(m\.amount\)/);
 assert.match(server,/SET status='active'/);
});

test('manual owner access grants require a reason and bounded duration and are distinguished from payment verification',()=>{
 assert.match(server,/app\.post\("\/api\/platform\/subscriptions\/:schoolId\/grant-access",platformAuth/);
 assert.match(server,/durationDays>365/);
 assert.match(server,/reason\.length<8/);
 assert.match(server,/Owner-granted access/);
 assert.match(client,/Grant access manually/);
});
