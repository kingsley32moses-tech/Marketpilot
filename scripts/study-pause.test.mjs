import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const study = fs.readFileSync(new URL('../client/src/StudyExperience.jsx', import.meta.url), 'utf8');
const css = fs.readFileSync(new URL('../client/src/study-experience.css', import.meta.url), 'utf8');

test('timed recall overlay exposes pause and resume controls without leaving the question', () => {
  assert.match(study, /className="study-recall-pause" onClick=\{stage==="paused"\?resume:\(\)=>pause\(\)\}/);
  assert.match(study, /stage==="paused"\?<><Play size=\{14\}\/> Resume timer<\/>:<><Pause size=\{14\}\/> Pause timer<\/>/);
});

test('2X recall countdown only expires while the study session is active', () => {
  assert.match(study, /if\(recall&&stage==="study"&&recallLeft===0&&!recallExpired\)expireRecall\(\)/);
  assert.match(study, /if\(!recall\|\|stage!=="study"\|\|recallExpired/);
});

test('recall pause control remains usable on narrow phone screens', () => {
  assert.match(css, /\.study-recall-modal-actions\{[^}]*flex-wrap:wrap/);
  assert.match(css, /@media\(max-width:600px\)\{\.study-recall-modal-actions/);
});
