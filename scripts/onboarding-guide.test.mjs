import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const app=fs.readFileSync(new URL("../client/src/main.jsx",import.meta.url),"utf8");
const guide=fs.readFileSync(new URL("../client/src/YourAcediaGuide.jsx",import.meta.url),"utf8");
const css=fs.readFileSync(new URL("../client/src/your-acedia-guide.css",import.meta.url),"utf8")+fs.readFileSync(new URL("../client/src/acedia-dec16-screenshot-repair.css",import.meta.url),"utf8");
const server=fs.readFileSync(new URL("../server/src/index.js",import.meta.url),"utf8");
const db=fs.readFileSync(new URL("../server/src/db.js",import.meta.url),"utf8");

test("Your Acedia Guide is permanently available in all four role navigation groups",()=>{
  assert.equal((app.match(/\["Your Acedia Guide",CircleHelp\]/g)||[]).length,4);
  assert.match(app,/"Your Acedia Guide"\]/);
});
test("repeatable animated feature tour appears on every authenticated session and can be swiped away",()=>{
  assert.match(app,/setWelcomeGuideOpen\(true\)/);
  assert.match(app,/function WelcomeFeatureTour\(/);
  assert.match(app,/onTouchStart/);
  assert.match(app,/onTouchEnd/);
  assert.match(app,/Swipe left to continue/);
  assert.match(app,/Create post/);
  assert.match(app,/Groups · Chat · Members · Meetings/);
  assert.match(app,/Explore my workspace/);
  assert.match(app,/setPage\("Your Acedia Guide"\)/);
  assert.match(css,/feature-tour-progress/);
  assert.match(css,/feature-tour-icon/);
});
test("guide content is role-specific and provides real navigation walkthroughs",()=>{
  for(const role of ["student","teacher","parent","admin"])assert.match(guide,new RegExp(`${role}:\\[`));
  assert.match(guide,/onNavigate\(current\.page\)/);
  assert.match(guide,/data-guide-target/);
  assert.match(app,/data-guide-target=\{`nav:\$\{label\}`\}/);
});
test("guide progress is persisted per authenticated user and school",()=>{
  assert.match(db,/CREATE TABLE IF NOT EXISTS user_onboarding_progress/);
  assert.match(db,/user_id INTEGER PRIMARY KEY REFERENCES users\(id\) ON DELETE CASCADE/);
  assert.match(db,/school_id INTEGER NOT NULL REFERENCES schools\(id\) ON DELETE CASCADE/);
  assert.match(db,/active_feature TEXT/);
  assert.match(db,/active_step INTEGER NOT NULL DEFAULT 0/);
  assert.match(server,/app\.get\("\/api\/onboarding\/progress"/);
  assert.match(server,/app\.put\("\/api\/onboarding\/progress"/);
  assert.match(server,/user_onboarding_progress\.school_id=EXCLUDED\.school_id/);
  assert.match(server,/activeFeature:row\.active_feature\|\|null/);
  assert.match(server,/activeStep:Number\(row\.active_step\|\|0\)/);
});
test("server restricts saved tutorial IDs to the user's current role",()=>{
  assert.match(server,/student:\["materials","study-room","courses","progress","community","messages"\]/);
  assert.match(server,/teacher:\["teacher-dashboard","teaching","materials","study-room","student-progress","assessment","messages","community"\]/);
  assert.match(server,/parent:\["parent-dashboard","children","academic-info","progress-monitoring","learning-activity","school-messages"\]/);
  assert.match(server,/admin:\["school-dashboard","school-setup","teachers","students","parents","academics","monitoring","community","school-functions"\]/);
  assert.match(server,/body\.completedFeatures\.some\(x=>typeof x!=="string"\|\|!allowed\[role\]\.includes\(x\)\)/);
});
test("guide includes FAQs, progress controls, mobile layouts and reduced-motion support",()=>{
  assert.match(guide,/Frequently asked questions/);
  assert.match(guide,/Restart guide/);
  assert.match(guide,/completedFeatures/);
  assert.match(guide,/progress\?\.activeFeature/);
  assert.match(guide,/activeStep/);
  assert.match(css,/@media\(max-width:680px\)/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
});
