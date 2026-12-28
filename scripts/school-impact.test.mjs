import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const server=fs.readFileSync(path.join(root,'server/src/index.js'),'utf8');
const ui=fs.readFileSync(path.join(root,'client/src/main.jsx'),'utf8');
const css=fs.readFileSync(path.join(root,'client/src/acedia-visual-identity-finish.css'),'utf8');

test('school impact report derives attendance from recorded non-excused attendance only',()=>{
  const route=server.slice(server.indexOf('app.get("/api/reports"'),server.indexOf('app.get("/api/study-sessions"'));
  assert.match(route,/attendance_records/);
  assert.match(route,/status IN \('present','absent','late'\)/);
  assert.match(route,/status IN \('present','late'\)/);
  assert.match(route,/periodDays:30/);
});

test('school impact report measures recent study activity and keeps teacher data scoped',()=>{
  const route=server.slice(server.indexOf('app.get("/api/reports"'),server.indexOf('app.get("/api/study-sessions"'));
  assert.match(route,/INTERVAL '7 days'/);
  assert.match(route,/u\.class_id IN \(SELECT class_id FROM timetable_entries/);
  assert.match(route,/periodDays:7/);
});

test('follow-up signals are transparent, conservative and exclude newly created inactive accounts',()=>{
  const route=server.slice(server.indexOf('app.get("/api/reports"'),server.indexOf('app.get("/api/study-sessions"'));
  assert.match(route,/recent_absences,0\)>=3/);
  assert.match(route,/s\.last_studied_at<NOW\(\)-INTERVAL '14 days'/);
  assert.match(route,/u\.created_at<NOW\(\)-INTERVAL '14 days'/);
  assert.match(route,/No study activity recorded in 14 days/);
});

test('reports page presents impact indicators, next-step review and interpretation safeguards',()=>{
  assert.match(ui,/SCHOOL IMPACT & ACTION/);
  assert.match(ui,/Recorded attendance rate/);
  assert.match(ui,/Students active in study/);
  assert.match(ui,/Open student support cases/);
  assert.match(ui,/Suggested student follow-up/);
  assert.match(ui,/not automatic diagnoses or proof that a student is failing/);
  assert.match(ui,/Confirm the situation with the student or teacher/);
  assert.match(ui,/Review student/);
});

test('school impact dashboard is responsive and uses the existing Acedia visual layer',()=>{
  assert.match(ui,/acedia-visual-identity-finish\.css/);
  assert.match(css,/\.impact-metric-grid/);
  assert.match(css,/@media\(max-width:560px\)/);
  assert.match(css,/\.impact-follow-row/);
});

test('parent portal adds a weekly family learning summary using recorded child activity',()=>{
  assert.match(ui,/FAMILY LEARNING UPDATE/);
  assert.match(ui,/last 7 days/i);
  assert.match(ui,/Study sessions/);
  assert.match(ui,/Study tasks approved/);
  assert.match(ui,/studyTasksApproved/);
  assert.match(server,/studyTasksApproved:weeklyTasks\.rows\[0\]\?\.approved/);
  assert.match(ui,/not a measure of intelligence or guaranteed academic mastery/);
});

test('school and teacher overview surfaces a concise academic pulse with a direct route to impact reports',()=>{
  assert.match(ui,/ACADEMIC PULSE/);
  assert.match(ui,/How is learning progressing\?/);
  assert.match(ui,/Open impact report/);
  assert.match(ui,/overview-impact-values/);
});
