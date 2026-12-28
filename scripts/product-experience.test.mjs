import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
const root=path.resolve(import.meta.dirname,'..');
const ui=fs.readFileSync(path.join(root,'client/src/main.jsx'),'utf8');
const css=fs.readFileSync(path.join(root,'client/src/acedia-product-system.css'),'utf8');
test('authoritative product system loads after legacy style layers',()=>{
  assert.match(ui,/import "\.\/acedia-product-system\.css";/);
  assert.ok(ui.indexOf('import "./acedia-product-system.css";')>ui.indexOf('import "./acedia-responsive-integrity.css";'));
  assert.match(css,/:root\s*\{/);
});
test('public product preview uses role-specific capability lists rather than a generic fake dashboard',()=>{
  assert.match(ui,/const previewTools=\{"Students":\[/);
  assert.match(ui,/previewTools\[previewRole\]\.map/);
  assert.doesNotMatch(ui,/8 submissions to review|3 classes need updates|12 new study sessions/);
});
test('public homepage explains the platform in concrete school-work language',()=>{
  assert.match(ui,/One workspace for the work that makes a school thrive/);
  assert.match(ui,/school administration, classroom work, student learning and family communication/);
});
test('workspace search label matches its actual Discover Schools destination',()=>{
  assert.match(ui,/aria-label="Search schools and community" placeholder="Search schools & community"/);
  assert.match(ui,/initialQuery=\{workspaceSearch\}/);
});
test('account menu actions no longer duplicate the same Settings destination',()=>{
  assert.match(ui,/Profile & account settings/);
  assert.match(ui,/setPage\("Notifications"\);setProfileMenu\(false\)/);
});
test('dashboard illustration and restrained decorative identity are restored by the final visual layer',()=>{
  const visual=fs.readFileSync(path.join(root,'client/src/acedia-visual-identity-finish.css'),'utf8');
  assert.match(ui,/import \"\.\/acedia-visual-identity-finish\.css\";/);
  assert.match(visual,/\.dashboard-welcome \.banner-art\s*\{\s*display:\s*grid\s*!important/);
  assert.match(visual,/prefers-reduced-motion:\s*reduce/);
  assert.match(visual,/max-width:\s*700px/);
  assert.match(ui,/stats\.students\|\|0/);
});
test('new product system includes mobile and reduced-motion safeguards',()=>{
  assert.match(css,/@media\(max-width:560px\)/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)/);
  assert.match(css,/\.role-preview-worklist li\{display:grid/);
});
test('role navigation keeps core sections open and collapses secondary sections with expandable controls',()=>{
  assert.match(ui,/secondary=\{student:\["CONNECT","ACCOUNT"\],teacher:\["SCHOOL COMMUNITY","RESOURCES & ACCOUNT"\]/);
  assert.match(ui,/aria-expanded=\{!collapsedNav\[group\.label\]\}/);
  assert.match(ui,/!collapsedNav\[group\.label\]&&<div className="nav-group-items"/);
  assert.match(ui,/setCollapsedNav\(state=>state\[activeGroup\.label\]/);
});
test('Discover social experience has a compact mobile-first community entry point',()=>{
  const discover=fs.readFileSync(path.join(root,'client/src/acedia-discover-surface-and-search-fix.css'),'utf8');
  assert.match(ui,/ACEDIA COMMUNITY/);
  assert.match(ui,/Start a conversation with your school community/);
  assert.match(discover,/\.discover-community-start/);
  assert.match(discover,/grid-template-columns:repeat\(4,minmax\(0,1fr\)\)/);
});
