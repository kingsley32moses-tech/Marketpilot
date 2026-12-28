import test from 'node:test';
import assert from 'node:assert/strict';
import {buildStudyQuestions} from '../client/src/study-question-quality.js';

test('does not generate questions from a heading or a short topic fragment', () => {
  assert.deepEqual(buildStudyQuestions([{type:'h',text:'Algebraic fractions'}], 'Algebraic fractions'), []);
  assert.deepEqual(buildStudyQuestions([{type:'p',text:'Algebraic fractions are important.'}], 'Algebraic fractions are important.'), []);
});

test('creates a clear, grounded definition question from a substantive explanation', () => {
  const paragraph = 'A variable is a symbol used to represent an unknown number. Variables allow mathematicians to write general rules and solve problems where the value is not yet known.';
  const questions = buildStudyQuestions([{type:'p',text:paragraph}]);
  assert.equal(questions.length, 1);
  assert.equal(questions[0], 'What does the page explain about variable?');
});

test('asks a direct factual question instead of copying a corrupted sentence fragment', () => {
  const paragraph = 'The British signed the Maasai Agreements (1904 and 1911). These agreements changed where the Maasai people could live and use land. The text explains the effect of these agreements on the community.';
  const questions = buildStudyQuestions([{type:'p',text:paragraph}]);
  assert.equal(questions[0], 'What did the British sign?');
  assert.ok(!questions.some(q => /[~?].*[?]$/.test(q)));
  assert.ok(!questions.some(q => /what is this|bugan|according to this page, what does it say about ~/i.test(q)));
});

test('keeps questions at simple recall level and caps prompts at two', () => {
  const blocks = [
    {type:'p',text:'First, identify the common denominator. Next, rewrite each fraction using that denominator. Finally, simplify the result where possible. This process helps you add fractions with different denominators.'},
    {type:'p',text:'The method works because equivalent fractions have the same value. This allows the fractions to be combined accurately. The steps should be followed in the order shown.'},
    {type:'h',text:'Worked example'}
  ];
  const questions = buildStudyQuestions(blocks);
  assert.ok(questions.length >= 1 && questions.length <= 2);
  assert.match(questions[0], /what happens first/i);
  assert.ok(questions.every(q => !/analyse|evaluate|compare|justify|infer|critique/i.test(q)));
});

test('question selection opens the reader-hosted overlay and supports a step-by-step answer journey', async () => {
  const fs = await import('node:fs/promises');
  const source = await fs.readFile(new URL('../client/src/StudyExperience.jsx', import.meta.url), 'utf8');
  assert.match(source, /setMobilePanel\("read"\);setRecall\(true\)/);
  assert.match(source, /Next question/);
  assert.match(source, /Previous/);
  assert.match(source, /Finish questions and continue/);
  assert.match(source, /setRecallIndex\(v=>v\+1\)/);
});

test('does not create difficult questions from short or unsupported content', () => {
  const blocks = [{type:'h',text:'Photosynthesis'}, {type:'p',text:'Plants need sunlight.'}];
  assert.deepEqual(buildStudyQuestions(blocks), []);
});

test('does not invent a vague question when a substantive page has no safe factual pattern', () => {
  const paragraph = 'Many people in the region experienced changes during this period. The effects were different in several places and depended on local conditions. The page gives background information but no clearly stated fact that can be turned into a direct recall question.';
  assert.deepEqual(buildStudyQuestions([{type:'p',text:paragraph}]), []);
});

test('mobile study and assessment authoring guidance is present in the learner and teacher interfaces', async () => {
  const fs = await import('node:fs/promises');
  const study = await fs.readFile(new URL('../client/src/study-experience.css', import.meta.url), 'utf8');
  const app = await fs.readFile(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
  const guide = await fs.readFile(new URL('../client/src/acedia-dec16-screenshot-repair.css', import.meta.url), 'utf8');
  assert.match(study, /\.study-readable-document\{[^}]*font-size:18px/s);
  assert.match(study, /\.ac-notebook-content\{min-height:280px;font-size:17px/s);
  assert.match(app, /assignment-authoring-guidance/);
  assert.match(app, /quiz-authoring-guidance/);
  assert.match(guide, /word-break:normal/);
});
