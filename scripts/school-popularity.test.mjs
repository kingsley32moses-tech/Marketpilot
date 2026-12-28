import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(new URL('..',import.meta.url).pathname);
const server=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
const db=fs.readFileSync(path.join(root,'server/src/db.js'),'utf8');
const client=fs.readFileSync(path.join(root,'client/src/main.jsx'),'utf8');
const academic=fs.readFileSync(path.join(root,'client/src/AcademicWorkspace.jsx'),'utf8');

test('school popularity uses one persistent support vote per Acedia account and school',()=>{
  assert.match(db,/CREATE TABLE IF NOT EXISTS school_support_votes/);
  assert.match(db,/UNIQUE\(school_id,user_id\)/);
  assert.match(server,/app\.post\("\/api\/schools\/:schoolId\/support"/);
  assert.match(server,/SELECT id FROM school_support_votes WHERE school_id=\$1 AND user_id=\$2 FOR UPDATE/);
  assert.match(server,/DELETE FROM school_support_votes WHERE id=\$1/);
});

test('school popularity ranking is public, global and excludes independent teacher workspaces',()=>{
  assert.match(server,/ROW_NUMBER\(\) OVER\(ORDER BY COALESCE\(v\.support_count,0\) DESC,s\.name\) AS rank_position/);
  assert.match(server,/COALESCE\(s\.is_independent,FALSE\)=FALSE/);
  assert.match(server,/school_support_votes WHERE school_id=s\.id/);
});

test('school discovery shows rank, supporter count and a reversible support action',()=>{
  assert.match(client,/COMMUNITY POPULARITY/);
  assert.match(client,/I like this school/);
  assert.match(client,/supported_by_me/);
  assert.match(client,/Popularity rank/);
});

test('academic student ranking remains a separate verified-results feature',()=>{
  assert.match(academic,/Balanced average %/);
  assert.match(academic,/rankFor\(x\)/);
});
