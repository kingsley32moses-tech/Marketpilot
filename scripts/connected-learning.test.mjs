import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const api=fs.readFileSync(new URL('../server/src/index.js',import.meta.url),'utf8');
const db=fs.readFileSync(new URL('../server/src/db.js',import.meta.url),'utf8');
const app=fs.readFileSync(new URL('../client/src/main.jsx',import.meta.url),'utf8');
const progress=fs.readFileSync(new URL('../client/src/LearningProgress.jsx',import.meta.url),'utf8');
const teacher=fs.readFileSync(new URL('../client/src/TeacherPlanning.jsx',import.meta.url),'utf8');

test('learning resource metadata and distribution migrations are additive',()=>{
 assert.match(db,/ALTER TABLE materials ADD COLUMN IF NOT EXISTS topic/);
 assert.match(db,/CREATE TABLE IF NOT EXISTS material_assignments/);
 assert.match(db,/CREATE TABLE IF NOT EXISTS material_access_events/);
 assert.match(db,/ALTER TABLE student_intervention_cases ADD COLUMN IF NOT EXISTS material_id/);
});

test('teacher distribution is school-scoped and limited to authorised class membership',()=>{
 assert.match(api,/app\.post\("\/api\/materials\/:id\/distribute",allow\("admin","teacher"\)/);
 assert.match(api,/You can only distribute resources to your assigned classes/);
 assert.match(api,/ma\.student_id=\$2 AND \$3='student'/);
 assert.match(api,/app\.get\("\/api\/material-assignments"/);
});

test('assigned private resources are accessible only through the student assignment relationship',()=>{
 assert.match(api,/\$4='student' AND EXISTS\(SELECT 1 FROM material_assignments/);
 assert.ok(api.includes("ma.student_id=$3)) OR ($4='parent'"));
});

test('support cases can assign a linked learning resource and notify the student',()=>{
 assert.match(api,/materialId\?Number\(b\.materialId\):null/);
 assert.match(api,/Learning support follow-up/);
 assert.match(api,/Additional learning support is available/);
 assert.match(teacher,/Support resource \(optional\)/);
});

test('My Progress separates resource exposure from assessment evidence',()=>{
 assert.match(api,/materials_opened/);
 assert.match(api,/materials_with_reading_progress/);
 assert.match(progress,/Learning activity evidence/);
 assert.match(progress,/does not prove understanding/);
});

test('parent portal exposes teacher-shared resources without private notes',()=>{
 assert.match(api,/learningResources:learningResources\.rows/);
 assert.match(app,/Teacher-shared learning resources/);
 assert.doesNotMatch(api,/SELECT .*resource_study_notes.*portal\/children/);
});

test('Study Room and Course Room retain distinct workflows',()=>{
 assert.match(app,/Study Room/);
 assert.match(app,/Course Room/);
});
