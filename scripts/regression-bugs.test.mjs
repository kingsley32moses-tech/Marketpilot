import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const app = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
const a11y = fs.readFileSync(new URL('../client/src/acedia-public-accessibility-fix.css', import.meta.url), 'utf8');

test('public registration route has a real form and successful auth exits the public route', () => {
  assert.match(app, /className="et-registration-form"[\s\S]*?onSubmit=\{e=>\{if\(step===4\)submit\(e\);else e\.preventDefault\(\)\}\}/);
  assert.match(app, /window\.history\.replaceState\(\{acediaPage:"Overview"\},"",workspacePath\("Overview"\)\)/);
  assert.match(app, /if\(\(window\.location\.pathname==="\/get-started"\|\|window\.location\.pathname==="\/sign-in"\)&&\(!token\|\|!user\)\)return <PublicAccess onAuthenticated=\{completeAuthentication\}\/>/);
  assert.match(app, /mode==="register"/);
});


test('workspace page navigation is URL-backed and survives reload and browser history', () => {
  assert.match(app, /const WORKSPACE_PAGES=\[/);
  assert.match(app, /const pageFromPath=\(pathname\)=>/);
  assert.match(app, /const workspacePath=\(page\)=>/);
  assert.match(app, /setPage=useCallback\(\(nextPage\)=>/);
  assert.match(app, /window\.history\.pushState\(\{acediaPage:next\},"",path\)/);
  assert.match(app, /window\.addEventListener\("popstate",syncWorkspaceRoute\)/);
  assert.match(app, /const allowed=visibleNav\.some/);
  assert.match(app, /window\.history\.replaceState\(\{acediaPage:"Overview"\},"",workspacePath\("Overview"\)\)/);
  assert.match(app, /window\.location\.pathname\.startsWith\("\/workspace\/"\)/);
});

test('session restoration avoids briefly rendering the public homepage after reload', () => {
  assert.match(app, /token&&!user&&sessionChecking/);
  assert.match(app, /Restoring your Acedia workspace/);
  assert.match(app, /refresh\(\)\.finally\(\(\)=>\{if\(active\)setSessionChecking\(false\)\}\)/);
});

test('mobile study focus panel and button feedback remain visible and immediate', () => {
  const css = fs.readFileSync(new URL('../client/src/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.sr-focus-card\{width:100%;min-height:245px/);
  assert.match(css, /font-size:clamp\(54px,14vw,72px\)/);
  assert.match(css, /button:not\(:disabled\):active/);
  assert.match(css, /button:disabled\{ cursor:wait; \}/);
});

test('school directory search renders profile actions and manages profile tab state', () => {
  assert.match(app, /\[detailTab,setDetailTab\]=useState\("Overview"\)/);
  assert.match(app, /aria-label=\{`View profile for \$\{s\.name\}`\}/);
  assert.match(app, /className="text-button public-school-profile-link"/);
  assert.match(app, /new URLSearchParams\(\{q:clearAll\?\"\":query\.trim\(\),location:clearAll\?\"\":location\.trim\(\),level:\(nextLevel\|\|\"\"\)\.trim\(\)\}\)/);
  assert.match(app, /directory-level-browse/);
  assert.match(app, /search\(null,next\)/);
  assert.match(app, /directory-clear-filters/);
  assert.match(app, /search\(null,\"\",true\)/);
  assert.match(server, /COALESCE\(school_type,''\) ILIKE/);
  assert.match(server, /COALESCE\(education_level,''\) ILIKE/);
});

test('public homepage and directory keep strong foreground/background contrast', () => {
  assert.match(a11y, /color:\s*#40536a/i);
  assert.match(a11y, /color:\s*#172f49/i);
  assert.match(a11y, /background-color:\s*#175fbd/i);
  assert.match(a11y, /color:\s*#fff/i);
  assert.match(a11y, /outline:\s*3px solid #155a9e/i);
});

test('school discovery keeps search, category browsing and section navigation distinct', () => {
  assert.match(app, /discover-search-primary/);
  assert.match(app, /discover-filter-panel/);
  assert.match(app, /discover-filter-chips/);
  assert.match(app, /availableDiscoverSections\.map/);
  assert.match(app, /setCategory\(k\)/);
  assert.match(app, /className="discover-subhead"/);
});

test('Courses is a dedicated student-only workspace route and sidebar item', async () => {
  const source = await fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
  assert.match(source, /"Study Room","Courses","Learning Plan"/);
  assert.match(source, /student:\[[\s\S]*?\["Courses",GraduationCap\]/);
  assert.match(source, /page==="Courses"&&user\.role==="student"&&<Courses token=\{token\}\/>/);
});

test('student Course Room does not turn library documents into a second guided reader', async () => {
  const source = await fs.readFileSync(new URL('../client/src/Courses.jsx', import.meta.url), 'utf8');
  assert.match(source, /Courses from your teachers/);
  assert.match(source, /TEACHER-PUBLISHED LEARNING/);
  assert.match(source, /Open your learning materials in Study Room/);
  assert.doesNotMatch(source, /pdfjsLib|mammoth|ac-document-player|ac-document-pathways|extractDocumentTopics/);
});

test('Courses offers learner-controlled visual and focus preferences', async () => {
  const source = await fs.readFileSync(new URL('../client/src/Courses.jsx', import.meta.url), 'utf8');
  assert.match(source, /Playful & child-friendly/);
  assert.match(source, /Balanced & illustrated/);
  assert.match(source, /Mature & minimal/);
  assert.match(source, /Gentle — calm pace/);
  assert.match(source, /Focused — fewer distractions/);
  assert.match(source, /Energetic — lively prompts/);
});


test('render boundary exposes local component diagnostics and supports a clean retry', () => {
  assert.match(app, /Technical diagnostic details/);
  assert.match(app, /this\.state\.errorInfo\?\.componentStack/);
  assert.match(app, /retry=\(\)=>this\.setState/);
  assert.match(app, /<React\.Fragment key=\{this\.state\.attempt\}>/);
});

test('session bootstrap normalizes unexpected collection and object payloads before rendering', () => {
  assert.match(app, /const asArray=\(value\)=>Array\.isArray\(value\)\?value:\[\]/);
  assert.match(app, /setClasses\(asArray\(c\)\)/);
  assert.match(app, /setMaterials\(asArray\(m\)\)/);
  assert.match(app, /setPosts\(asArray\(cp\)\)/);
  assert.match(app, /setReportData\(\{\.\.\.reports,students:asArray\(reports\.students\),summary:asRecord\(reports\.summary\)\}\)/);
});

test('successful API responses with invalid JSON fail clearly instead of silently returning an empty object', () => {
  assert.match(app, /if\(r\.ok\)throw new Error\(`The server returned an unreadable response/);
});

test('service worker deployment cache version is advanced to invalidate prior static cache entries', () => {
  const sw = fs.readFileSync(new URL('../client/public/service-worker.js', import.meta.url), 'utf8');
  assert.match(sw, /acedia-static-v13/);
});

test('subscription checkout state is owned by the component that renders the checkout', () => {
  const appComponent = app.slice(app.indexOf('function App(){'), app.indexOf('function PublicHome(){'));
  const featureWorkspace = app.slice(app.indexOf('function FeatureWorkspace('), app.indexOf('function PlatformAdmin(){'));
  assert.doesNotMatch(appComponent, /\[subscriptionChannel,setSubscriptionChannel\]/);
  assert.match(featureWorkspace, /\[paymentWizardStep,setPaymentWizardStep\]=useState\(0\)/);
  assert.match(featureWorkspace, /senderFullName/);
  assert.match(featureWorkspace, /Transaction ID <span className="optional-field">\(optional\)<\/span>/);
  assert.match(featureWorkspace, /08880902836/);
});

test('school subscription failures never send student, teacher or parent accounts to checkout', () => {
  const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  assert.match(server, /code:"SCHOOL_SUBSCRIPTION_REQUIRED"/);
  assert.match(server, /Students, teachers and parents are not billed individually/);
  assert.match(app, /error\.code=d\?\.code\|\|null/);
  assert.match(app, /if\(sessionRole==="admin"\|\|sessionRole==="teacher"\|\|sessionRole==="student"\|\|sessionRole==="parent"\)\{setPage\("Subscription"\)/);
  assert.match(app, /Any school member can help submit its payment confirmation/);
});

test('navigation section labels are tailored to the active account role', () => {
  assert.match(app, /student:\[/);
  assert.match(app, /teacher:\[/);
  assert.match(app, /parent:\[/);
  assert.match(app, /label:"MY LEARNING"/);
  assert.match(app, /label:"TEACHING"/);
  assert.match(app, /label:"SCHOOL CONNECTION"/);
});

test('Teacher Course Studio builds a reviewed lesson sequence from selected school documents', () => {
  const source = fs.readFileSync(new URL('../client/src/TeacherPlanning.jsx', import.meta.url), 'utf8');
  assert.match(source, /TEACHER COURSE AUTHORING/);
  assert.match(source, /readCourseSource\(m,api\)/);
  assert.match(source, /mammoth\.extractRawText/);
  assert.match(source, /pdfjsLib\.getDocument/);
  assert.match(source, /Shape your lesson sequence/);
  assert.match(source, /combine up to 5 documents/);
  assert.match(source, /sourceMaterialIds/);
  assert.match(source, /courseTopic/);
  assert.match(source, /tp-course-section-content/);
  assert.match(source, /Review your course/);
  assert.match(source, /api\(courseEditingId\?`\/courses\/\$\{courseEditingId\}\/versions`:'\/courses'/);
  assert.match(source, /sourceContent:`SOURCE DOCUMENT/);
  const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  assert.match(server, /staffClassAccess\(req,classId\)/);
  const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
  assert.match(db, /CREATE TABLE IF NOT EXISTS learning_courses/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS learning_course_lessons/);
  assert.match(db, /source_material_ids JSONB/);
  assert.match(server, /app.post\(\"\/api\/courses\",allow\(\"admin\",\"teacher\"\)/);
  assert.match(app, /<TeacherPlanning api=\{api\} user=\{user\} people=\{people\} classes=\{classes\} materials=\{materials\}\/>/);
});


test('Course Studio supports reusable templates, typed lessons, drag ordering and immutable revision history', () => {
  const ui = fs.readFileSync(new URL('../client/src/TeacherPlanning.jsx', import.meta.url), 'utf8');
  const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
  assert.match(ui, /COURSE_TEMPLATES/);
  assert.match(ui, /tp-course-template-picker/);
  assert.match(ui, /LESSON_TYPES/);
  assert.match(ui, /lessonType:s\.lessonType\|\|'reading'/);
  assert.match(ui, /draggable onDragStart/);
  assert.match(ui, /Create revision/);
  assert.match(ui, /\/courses\/\$\{courseEditingId\}\/versions/);
  assert.match(server, /app\.get\("\/api\/courses\/:id\/versions"/);
  assert.match(server, /app\.post\("\/api\/courses\/:id\/versions"/);
  assert.match(server, /learning_course_versions/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS learning_course_versions/);
  assert.match(db, /lesson_type TEXT NOT NULL DEFAULT 'reading'/);
});

test('Student Courses consumes teacher-published courses and renders ordered source content', () => {
  const source = fs.readFileSync(new URL('../client/src/Courses.jsx', import.meta.url), 'utf8');
  assert.match(source, /fetch\('\/api\/courses'/);
  assert.match(source, /TEACHER-PUBLISHED LEARNING/);
  assert.match(source, /source_content/);
  const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  assert.match(server, /c.status='published'/);
  assert.match(server, /cl.id=\(SELECT class_id FROM users/);
});


test('PayPal checkout is authenticated and requires server-side recurring plan configuration', () => {
  const server = fs.readFileSync(new URL('../server/src/index.js', import.meta.url), 'utf8');
  const route = server.indexOf('app.post("/api/subscription/payments/paypal"');
  const authMiddleware = server.indexOf('app.use("/api",auth)');
  assert.ok(route > authMiddleware, 'PayPal subscription creation must be behind API authentication');
  assert.match(server, /PAYPAL_PLAN_ID/);
  assert.match(server, /v1\/billing\/subscriptions/);
  assert.match(server, /PAYMENT\.SALE\.COMPLETED/);
  assert.match(server, /verify-webhook-signature/);
  assert.match(server, /ON CONFLICT\(event_id\) DO NOTHING/);
  assert.match(server, /PayPal verified webhook/);
});

test('PayPal subscription events are stored additively and do not replace existing TelcoMW records', () => {
  const db = fs.readFileSync(new URL('../server/src/db.js', import.meta.url), 'utf8');
  assert.match(db, /CREATE TABLE IF NOT EXISTS paypal_subscription_links/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS paypal_webhook_events/);
  assert.match(db, /CREATE TABLE IF NOT EXISTS telcomw_subscription_payment_intents/);
  const client = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
  assert.match(client, /International payments are coming soon/);
  assert.match(client, /manual-payment-requests/);
  assert.match(server, /Automated subscription checkout is not available yet/);
});

test('account identity preserves independent versus school workspace type after registration and login', () => {
  assert.match(server, /s\.is_independent FROM users u JOIN schools s ON s\.id=u\.school_id WHERE lower\(trim\(u\.email\)\)/);
  assert.match(server, /is_independent:Boolean\(u\.is_independent\)/);
  assert.match(server, /s\.is_independent,CASE WHEN u\.avatar_file/);
  assert.match(server, /user:\{\.\.\.user,is_independent:true\}/);
});

test('workspace identity label reflects the actual account role and independent-space status', () => {
  assert.match(app, /user\.is_independent\?"Personal learning space"/);
  assert.match(app, /user\.role==="student"\?"Student workspace"/);
  assert.match(app, /user\.role==="parent"\?"Family workspace"/);
  assert.match(app, /user\.role==="teacher"\?"Teaching workspace"/);
  assert.match(app, /"School workspace"/);
});

test('Student course catalogue is feature-led and course lessons open in a dedicated full-screen player', () => {
  const source = fs.readFileSync(new URL('../client/src/Courses.jsx', import.meta.url), 'utf8');
  const styles = fs.readFileSync(new URL('../client/src/courses.css', import.meta.url), 'utf8');
  assert.match(source, /COURSE ROOM · TEACHER-LED LEARNING/);
  assert.match(source, /ac-course-value-grid/);
  assert.match(source, /ACEDIA COURSE PLAYER/);
  assert.match(source, /openLearningPage\(course\.id\)/);
  assert.doesNotMatch(source, /openLearningPage\("document"/);
  assert.match(source, /URLSearchParams\(window\.location\.search\)/);
  assert.match(styles, /\.ac-course-fullscreen\{position:fixed!important/);
  assert.match(styles, /\.ac-published-learning-layout\{display:grid/);
});

test("Courses imports every icon used by its rendered lesson and catalogue UI", () => {
  const source = fs.readFileSync(new URL("../client/src/Courses.jsx", import.meta.url), "utf8");
  assert.match(source, /import \{[^}]*\bCheckCircle2\b[^}]*\} from "lucide-react"/);
});

test('Course Room keeps teacher lesson workflow distinct and directs independent reading to Study Room', () => {
  const source = fs.readFileSync(new URL('../client/src/Courses.jsx', import.meta.url), 'utf8');
  assert.match(source, /ac-course-player/);
  assert.match(source, /ac-player-curriculum/);
  assert.match(source, /Mark lesson complete/);
  assert.match(source, /acedia-course-progress-/);
  assert.match(source, /Open your learning materials in Study Room/);
  assert.doesNotMatch(source, /ac-document-player|GUIDED SOURCE READING|contents list in this document/);
  assert.match(source, /reflection saved on this device/i);
});

test('Teacher Course Studio recognises Chichewa Mutu headings and excludes table-of-contents entries', () => {
  const source = fs.readFileSync(new URL('../client/src/TeacherPlanning.jsx', import.meta.url), 'utf8');
  assert.match(source, /chapter\|mutu\|unit\|topic\|lesson\|section/);
  assert.match(source, /contentsLine/);
  assert.match(source, /filter\(line=>!contentsLine\(line\)\)/);
});

test('Dark-blue dashboard welcome banners keep readable light text and a high-contrast action', () => {
  const entry = fs.readFileSync(new URL('../client/src/main.jsx', import.meta.url), 'utf8');
  const styles = fs.readFileSync(new URL('../client/src/acedia-dashboard-hero-contrast-fix.css', import.meta.url), 'utf8');
  assert.match(entry, /import "\.\/acedia-dashboard-hero-contrast-fix\.css";/);
  assert.ok(entry.indexOf('acedia-dashboard-hero-contrast-fix.css') > entry.indexOf('acedia-usability-finish.css'));
  assert.match(styles, /\.content \.welcome-banner h2[\s\S]*?color:\s*#ffffff\s*!important/);
  assert.match(styles, /\.content \.welcome-banner p[\s\S]*?color:\s*#e1edf9\s*!important/);
  assert.match(styles, /\.content \.welcome-banner \.banner-button[\s\S]*?color:\s*#174f86\s*!important/);
  assert.match(styles, /@media \(max-width: 680px\)/);
});

test('group posts open a dedicated composer with image attachment and publish to the active group', () => {
  assert.match(app, /"Group Post Composer"/);
  assert.match(app, /setPage\("Group Post Composer"\)/);
  assert.match(app, /sg-post-composer-page/);
  assert.match(app, /groupPostImage/);
  assert.match(app, /preparePostImage\(file\)/);
  assert.match(app, /imageData:groupPostImage/);
  assert.match(app, /setGroupWorkspaceTab\("posts"\)/);
  assert.match(server, /app\.post\("\/api\/community\/groups\/:id\/posts"/);
  assert.match(server, /imageData=String\(req\.body\?\.imageData\|\|''\)/);
});

test('mobile study reader uses the available phone width for PDF and readable text pages', () => {
  const css = fs.readFileSync(new URL('../client/src/study-experience.css', import.meta.url), 'utf8');
  assert.match(css, /study-pdf-page canvas\{width:100%\!important/);
  assert.match(css, /study-pdf-page:has\(\.study-readable-document\)\{width:100%/);
  assert.match(css, /study-readable-document\{width:100%;max-width:none/);
  assert.match(css, /font-size:17px\!important;line-height:1\.82/);
});

test('group navigation labels remain compact and group feed has a dedicated create-post action', () => {
  const css = fs.readFileSync(new URL('../client/src/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.sg-chat-tabs\{display:grid\!important/);
  assert.match(css, /\.sg-chat-tabs \.sg-chat-tab\{[\s\S]*?white-space:nowrap/);
  assert.match(css, /\.sg-post-feed-toolbar/);
  assert.match(css, /\.sg-post-composer-card/);
});

test('My Progress keeps the core profile available when optional learning endpoints fail', () => {
  const progress = fs.readFileSync(new URL('../client/src/LearningProgress.jsx', import.meta.url), 'utf8');
  assert.match(progress, /const p=await api\(`\/learning\/profile\?/);
  assert.match(progress, /Promise\.allSettled\(/);
  assert.match(progress, /api\("\/learning\/grade-scale"\)/);
  assert.match(progress, /api\("\/learning\/focus\/active"\)/);
  assert.match(progress, /setLoading\(false\)/);
  assert.match(progress, /setBands\(exampleBands\)/);
  assert.match(progress, /Try again/);
});

test('learning profile API validates the target student and enforces same-school teacher access', () => {
  assert.match(server, /if\(!Number\.isSafeInteger\(sid\)\|\|sid<1\)return res\.status\(400\)/);
  assert.match(server, /u\.id=\$1 AND u\.school_id=\$2 AND u\.role='student'/);
  assert.match(server, /You can only view students in your assigned classes\./);
  assert.match(server, /e\.school_id=r\.school_id/);
});

test('2X recall opens a full-screen mobile question challenge with a timed fail-and-advance path', () => {
  const study = fs.readFileSync(new URL('../client/src/StudyExperience.jsx', import.meta.url), 'utf8');
  const css = fs.readFileSync(new URL('../client/src/study-experience.css', import.meta.url), 'utf8');
  assert.match(study, /study-recall-modal-backdrop/);
  assert.match(study, /setRecallLeft\(Math\.max\(45,Math\.min\(180,Number\(pageSeconds\)\|\|90\)\)\)/);
  assert.match(study, /async function expireRecall\(\)/);
  assert.match(study, /Timed out — no answer submitted\./);
  assert.match(study, /advanceAfterRecall\(\)/);
  assert.match(study, /aria-modal="true"/);
  assert.match(css, /backdrop-filter:blur\(13px\)/);
  assert.match(css, /@media\(max-width:600px\)\{\.study-recall-modal-backdrop/);
  assert.match(css, /min-height:145px/);
});

test('Study Room defines the page-advance handler used by reader controls and 2X recall', () => {
  const study = fs.readFileSync(new URL('../client/src/StudyExperience.jsx', import.meta.url), 'utf8');
  assert.match(study, /async function goNext\(\)/);
  assert.match(study, /if\(page>=pageCount\)return/);
  assert.match(study, /await savePage\(next\)/);
  assert.match(study, /if\(method==="pomodoro"&&breakMode==="pages"\)/);
  assert.match(study, /if\(page<pageCount\)goNext\(\);else setStage\("reflection"\)/);
});
