import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd();
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
test('v2 acquisition migration is additive and workspace scoped',()=>{
 const sql=read('database/migrations/007_multiplatform_acquisition.sql');
 for(const table of ['mp_channel_connections','mp_prospects','mp_prospect_identities','mp_conversations','mp_messages','mp_consent_records','mp_discovery_runs','mp_operator_activity','mp_autonomy_rules']) assert.match(sql,new RegExp(`create table if not exists ${table}`));
 assert.match(sql,/enable row level security/i);
 assert.match(sql,/workspace_members wm/);
});
test('acquisition API authenticates and checks workspace membership',()=>{
 const api=read('server/acquisition.js');
 assert.match(api,/auth\.getUser\(token\)/);
 assert.match(api,/workspace_members/);
 assert.match(api,/eq\('workspace_id',wid\)/);
});
test('outbound messages require recorded opt-in and verified provider',()=>{
 const api=read('server/acquisition.js');
 assert.match(api,/p\.consent_status!=='opted_in'/);
 assert.match(api,/c\.status!=='verified'/);
 assert.match(api,/MARKETPILOT_DAILY_MESSAGE_LIMIT/);
});
test('provider credentials use authenticated encryption',()=>{
 const api=read('server/acquisition.js');
 assert.match(api,/aes-256-gcm/);
 assert.match(api,/createCipheriv/);
 assert.match(api,/createDecipheriv/);
});
test('frontend exposes acquisition network and provider status',()=>{
 const ui=read('src/main.jsx');
 assert.match(ui,/AcquisitionNetwork/);
 assert.match(ui,/Acquisition network/);
 assert.match(ui,/Record opt-in/);
});

test('integration secrets are server-only and removed from workspace metadata',()=>{
 const sql=read('database/migrations/008_server_only_integration_secrets.sql');
 assert.match(sql,/create table if not exists mp_integration_secrets/i);
 assert.match(sql,/revoke all on table mp_integration_secrets from anon, authenticated/i);
 assert.match(sql,/drop column encrypted_credentials/i);
 assert.match(sql,/grant all on table mp_integration_secrets to service_role/i);
});
test('platform catalog does not advertise unimplemented publishing or messaging',()=>{
 const api=read('server/acquisition.js');
 assert.match(api,/publishing:false/);
 assert.match(api,/not_implemented/);
 assert.match(api,/credential activation is currently supported only for WhatsApp and Telegram/i);
});

test('Facebook Messenger adapter implements Page OAuth, signed webhooks, inbox and send endpoints', async () => {
  const fs = await import('node:fs');
  const source = fs.readFileSync(new URL('../server/facebook.js', import.meta.url), 'utf8');
  for (const marker of ['META_APP_ID', 'pages_messaging', 'x-hub-signature-256', '/webhook', '/inbox', '/messages/send', '/sync-history', 'message_echoes', 'human_takeover', 'facebook_native_human', 'facebook_messenger_ai_reply', '24 * 60 * 60 * 1000']) assert.ok(source.includes(marker), `missing ${marker}`);
  assert.ok(source.includes("authority !== 'autonomous'"));
  assert.ok(source.includes("process.env.FACEBOOK_MESSENGER_AUTO_REPLY !== 'true'"));
});

test('Facebook Page Messenger migration keeps OAuth tokens in service-role-only storage', async () => {
  const fs = await import('node:fs');
  const migration = fs.readFileSync(new URL('../database/migrations/009_facebook_messenger_inbox.sql', import.meta.url), 'utf8');
  assert.ok(migration.includes('mp_fb_oauth_sessions'));
  assert.ok(migration.includes('add column if not exists metadata jsonb'));
  assert.ok(migration.includes('revoke all on table mp_fb_oauth_sessions from anon, authenticated'));
  assert.ok(migration.includes('grant all on table mp_fb_oauth_sessions to service_role'));
});


test('native messaging migration adds webhook dedupe and sync audit tables without replacing inbox tables',()=>{
 const sql=read('database/migrations/010_native_messaging_webhooks.sql');
 for(const table of ['mp_webhook_events','mp_sync_history']) assert.match(sql,new RegExp(`create table if not exists ${table}`));
 assert.ok(sql.includes('unique(provider, provider_event_id)'));
 assert.match(sql,/enable row level security/i);
 assert.match(sql,/revoke all on table mp_webhook_events from anon, authenticated/i);
 assert.match(sql,/alter table mp_conversations add column if not exists customer_notes/i);
});
test('native WhatsApp and Telegram adapters verify signed or secret-token webhooks and enforce send eligibility',()=>{
 const api=read('server/native-messaging.js');
 assert.match(api,/x-hub-signature-256/);
 assert.match(api,/x-telegram-bot-api-secret-token/);
 assert.match(api,/mp_webhook_events/);
 assert.ok(api.includes("prospect.consent_status!=='opted_in'"));
 assert.ok(api.includes('24*60*60*1000'));
 assert.match(read('server/acquisition.js'),/setWebhook/);
});
test('WhatsApp and Telegram are not marked verified until live provider verification',()=>{
 const api=read('server/acquisition.js');
 assert.match(api,/getMe/);
 assert.match(api,/setWebhook/);
 assert.match(api,/external_account_id:accountId/);
});

test('AI Operations Command Center exposes platform monitoring, conversation inspection and discovery history', async () => {
  const fs = await import('node:fs');
  const source = fs.readFileSync(new URL('../src/main.jsx', import.meta.url), 'utf8');
  assert.match(source, /function AIOperationsCenter/);
  assert.match(source, /mp_channel_connections/);
  assert.match(source, /mp_conversations/);
  assert.match(source, /mp_messages/);
  assert.match(source, /mp_discovery_runs/);
  assert.match(source, /AI CMO chats/);
  assert.match(source, /Conversation monitor/);
  assert.match(source, /setInterval\(\(\)=>load\(true\),15000\)/);
});

test('AI Operations includes a visual agent session replay based on recorded activity',()=>{
 const ui=read('src/main.jsx');
 for(const marker of ['Live agent view','VISUAL SESSION REPLAY','ops-browser','Agent activity','visual reconstruction from saved activity records','Open actual source page']) assert.ok(ui.includes(marker),`missing ${marker}`);
 const css=read('src/styles.css');
 assert.match(css,/\.ops-live-layout/);
 assert.match(css,/\.ops-browser/);
});

test('External Tools & Execution Centre includes workspace-scoped tools, tasks, deliverables and audit events',()=>{
 const sql=read('database/migrations/011_external_tools_execution_hub.sql');
 for(const table of ['mp_external_tools','mp_external_tasks','mp_external_deliverables','mp_external_task_events']) assert.match(sql,new RegExp(`create table if not exists public\\.${table}`));
 assert.match(sql,/enable row level security/);assert.match(sql,/claim_external_tool_task/);assert.match(sql,/workspace_id,tool_id/);assert.match(sql,/delivery_token_hash/);assert.match(sql,/role <> 'analyst'/);
});

test('External tools API encrypts credentials and enforces workspace roles and signed callbacks',()=>{
 const api=read('server/external-tools.js');
 for(const marker of ['aes-256-gcm','mp_integration_secrets','auth.getUser(token)','workspace_members','x-marketpilot-signature','createHmac','timingSafeEqual','statusUrlTemplate','callbackSecret','/tasks/:id/approve','/tasks/:id/deliver','/tasks/:id/retry','/delivery/:token','delivery_token_hash']) assert.ok(api.includes(marker),`missing ${marker}`);
});

test('External execution worker submits jobs, polls providers and records returned deliverables',()=>{
 const worker=read('worker/index.js'),api=read('server/external-tools.js');
 assert.match(worker,/processExternalToolTask/);assert.match(worker,/pollExternalToolStatuses/);assert.match(api,/mp_external_deliverables/);assert.match(api,/external_job_id/);
});

test('External Tools UI supports connector setup, task dispatch, revisions, approval and customer delivery',()=>{
 const ui=read('src/main.jsx');
 for(const marker of ['ExternalExecutionHub','External tools & execution','Connect a tool','Queue production task','Returned deliverables','Request revision','Approve deliverable','Mark delivered to customer','Auto-select by task type','Execution history']) assert.ok(ui.includes(marker),`missing ${marker}`);
});

test('landing page uses a dark-blue animated hero while authentication and product sections remain light',()=>{
 const ui=read('src/main.jsx'),css=read('src/styles.css');
 for(const marker of ['landing-hero-shell','landing-demo','typing-word','Create your free account','auth-nav-login','auth-main']) assert.ok(ui.includes(marker),`missing ${marker}`);
 for(const marker of ['.landing-hero-shell{','.landing-demo{','.typing-word{','.auth-shell{','.auth-nav{','.auth-card-wide{','prefers-reduced-motion:reduce']) assert.ok(css.includes(marker),`missing ${marker}`);
 assert.match(css,/\.landing-section[^\{]*\{[^}]*background:#fff/s);
});
