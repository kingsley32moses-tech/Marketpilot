import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const server=fs.readFileSync(path.join(root,"server/src/index.js"),"utf8");
const ui=fs.readFileSync(path.join(root,"client/src/main.jsx"),"utf8");
const guide=fs.readFileSync(path.join(root,"client/src/your-acedia-guide.css"),"utf8");
test("student, teacher and parent accounts have separate personal workspaces and preserve their selected role",()=>{
 assert.match(server,/!\[\"parent\",\"teacher\",\"student\"\]\.includes\(role\)/);
 assert.match(server,/role===\"student\"\?`Personal student workspace/);
 assert.match(server,/role===\"teacher\"\?`Independent teaching workspace/);
 assert.match(server,/role===\"student\"\?\"Private personal student workspace\"/);
 assert.match(server,/INSERT INTO users\(school_id,name,email,password_hash,role,class_id\)/);
});
test("student account creation does not require school admission details or activation code",()=>{
 assert.match(ui,/if\(role===\"student\"\|\|role===\"parent\"\)return true/);
 assert.match(ui,/role===\"student\"\?\s*<div className=\"et-selected-school\"><ShieldCheck size=\{18\}\/><span><b>Your personal student account/);
 assert.match(ui,/if\(\[\"parent\",\"teacher\",\"student\"\]\.includes\(role\)\)/);
 assert.match(ui,/Link a school registration/);
});
test("student school linking verifies a school roster code before creating a separate school identity",()=>{
 assert.match(server,/WHERE r\.activation_code_hash=\$1 AND r\.claimed_user_id IS NULL/);
 assert.match(server,/INSERT INTO users\(school_id,name,email,password_hash,role,class_id\)/);
 assert.match(server,/token:signToken\(linkedUser\)/);
});
test("guided walkthrough stays anchored and cannot collapse between steps",()=>{
 assert.doesNotMatch(ui,/guide-spotlight-card\" style=\{anchor/);
 assert.match(guide,/min-height:280px!important/);
 assert.match(guide,/animation:none!important/);
});
test("single payment receiving number is updated everywhere in active UI and API",()=>{
 assert.match(server,/receiving_number='08880902836'/);
 assert.match(ui,/08880902836/);
 assert.doesNotMatch(server+ui,new RegExp(["0999","708","597"].join("")));
});
