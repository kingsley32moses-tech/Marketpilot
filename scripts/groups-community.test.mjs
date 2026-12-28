import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
const api = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../client/src/style.css', import.meta.url), 'utf8');
const discoverCss = fs.readFileSync(new URL('../client/src/acedia-discover-surface-and-search-fix.css', import.meta.url), 'utf8');

test('group workspace exposes posts, chat, members and meetings without replacing existing areas', () => {
  assert.match(app, /groupWorkspaceTab==="members"/);
  assert.match(app, /groupWorkspaceTab==="posts"/);
  assert.match(app, /groupWorkspaceTab==="chat"/);
  assert.match(app, /openGroupMeeting\(activeStudyGroup\)/);
  assert.match(app, /api\(`\/community\/groups\/\$\{g\.id\}\/members`\)/);
});

test('group post reactions and comments use existing authenticated post interaction endpoints', () => {
  assert.match(app, /reactToGroupPost\(post\)/);
  assert.match(app, /toggleGroupPostComments\(post\)/);
  assert.match(app, /submitGroupPostComment\(e,post\)/);
  assert.match(api, /app\.post\("\/api\/community\/posts\/:id\/reaction"/);
  assert.match(api, /app\.post\("\/api\/community\/posts\/:id\/comments"/);
  assert.match(api, /Join this group to interact with its posts\./);
});

test('group member directory is school-scoped and requires group membership', () => {
  assert.match(api, /app\.get\("\/api\/community\/groups\/:id\/members"/);
  assert.match(api, /g\.school_id=\$2 AND gm\.user_id=\$3/);
  assert.match(api, /u\.school_id=g\.school_id/);
  assert.match(app, /school-community-member-directory/);
  assert.match(app, /contacts\.filter\(person=>/);
});

test('group chat messages can only be edited or deleted by their author while still a member', () => {
  assert.match(api, /app\.patch\("\/api\/community\/groups\/:id\/messages\/:messageId"/);
  assert.match(api, /m\.author_id=\$4/);
  assert.match(api, /app\.delete\("\/api\/community\/groups\/:id\/messages\/:messageId"/);
  assert.match(api, /m\.author_id=\$2/);
  assert.match(api, /gm\.user_id=\$2/);
  assert.match(app, /saveGroupMessageEdit\(m\)/);
  assert.match(app, /messages\/\$\{m\.id\}.*method:"DELETE"/);
});

test('message edit timestamps are additive and existing group messages are preserved', () => {
  assert.match(db, /ALTER TABLE study_group_messages ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW\(\)/);
  assert.doesNotMatch(db, /DROP\s+TABLE|TRUNCATE\s+/i);
  assert.match(api, /m\.updated_at/);
});

test('new interaction surfaces have responsive styling', () => {
  assert.match(css, /\.sg-group-post-actions/);
  assert.match(css, /\.school-community-member-card/);
  assert.match(css, /@media\(max-width:650px\).*\.sg-group-member-grid/s);
});


test('group chat supports school-member-only threaded replies and message reactions', () => {
  assert.match(db, /reply_to_message_id INTEGER REFERENCES study_group_messages\(id\) ON DELETE SET NULL/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS study_group_message_reactions/);
  assert.match(api, /app\.post\("\/api\/community\/groups\/:id\/messages\/:messageId\/reactions"/);
  assert.match(api, /Choose a supported reaction/);
  assert.match(api, /reply_to_message_id/);
  assert.match(app, /groupReplyTarget/);
  assert.match(app, /reactToGroupMessage\(m,"helpful"\)/);
});

test('group chat adds conversation search, type filters and inline message editing', () => {
  assert.match(app, /Search this conversation/);
  assert.match(app, /groupMessageTypeFilter/);
  assert.match(app, /groupEditingMessage===m\.id/);
  assert.match(app, /groupMessagesEndRef/);
  assert.match(css, /\.sg-chat-tools/);
  assert.match(css, /\.sg-replying-to/);
});

test('group chat retrieves the newest 100 messages instead of repeatedly returning the oldest messages', () => {
  assert.match(api, /WHERE m\.group_id=\$1 ORDER BY m\.created_at DESC,m\.id DESC LIMIT 100/);
  assert.match(api, /res\.json\(q\.rows\.reverse\(\)\)/);
});

test('Discover mobile layout prioritises community participation and connected messaging', () => {
  assert.match(app, /ACEDIA COMMUNITY/);
  assert.match(app, /discover-community-start/);
  assert.match(app, /Search classmates, discussions and groups/);
  assert.match(app, /relation\?\.status==="accepted"/);
  assert.match(discoverCss, /\.discover-community-start/);
  assert.match(discoverCss, /@media\(max-width:600px\)[\s\S]*\.discover-v2 \.acedia-connection-nav/);
});

test('direct messages return the newest history in chronological display order', () => {
  assert.match(api, /ORDER BY m\.created_at DESC,m\.id DESC LIMIT 100`,\[req\.user\.schoolId,req\.user\.id,other\]\);res\.json\(q\.rows\.reverse\(\)\)/);
});

test('long direct and group conversations scroll inside their own viewport and keep new messages visible', () => {
  assert.match(app, /threadMessagesRef=useRef\(null\)/);
  assert.match(app, /threadMessagesRef\.current\.scrollTop=threadMessagesRef\.current\.scrollHeight/);
  assert.match(app, /box\.scrollTo\(\{top:box\.scrollHeight,behavior:"smooth"\}\)/);
  assert.match(css, /\.group-chat-workspace \.sg-chat-messages\{height:100%;min-height:0;max-height:none;overflow-y:auto/);
  assert.match(css, /\.thread-messages\{min-height:0;max-height:none/);
});

test('direct-message polling preserves an older reading position when a new message arrives', () => {
  assert.match(app, /threadAutoScrollRef=useRef\(true\)/);
  assert.match(app, /if\(nearBottom\)threadAutoScrollRef\.current=true;setMessages\(rows\)/);
  assert.match(app, /&&threadAutoScrollRef\.current\)\{threadMessagesRef\.current\.scrollTop=threadMessagesRef\.current\.scrollHeight;threadAutoScrollRef\.current=false/);
  assert.match(app, /threadAutoScrollRef\.current=true;setMessages\(\[\]\);setActiveContact\(person\)/);
});

test("Discover keeps healthy categories available when an individual category query fails",()=>{
  const server=fs.readFileSync(new URL("../server/src/index.js",import.meta.url),"utf8");
  const client=fs.readFileSync(new URL("../client/src/main.jsx",import.meta.url),"utf8");
  assert.match(server,/Promise\.allSettled\(jobs\)/);
  assert.match(server,/failedCategories/);
  assert.match(server,/\[discover\] partial category failure/);
  assert.match(client,/Other available results are still shown/);
});

test("group chat mobile composer stays in page flow and exposes every control without horizontal overflow",()=>{
  const css=fs.readFileSync(new URL("../client/src/acedia-dec16-screenshot-repair.css",import.meta.url),"utf8");
  assert.match(css,/grid-template-columns:repeat\(2,minmax\(0,1fr\)\)!important/);
  assert.match(css,/overflow:visible/);
  assert.match(css,/sg-resource-fields\{grid-template-columns:minmax\(0,1fr\)/);
});
