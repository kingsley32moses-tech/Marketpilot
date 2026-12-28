import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const main = fs.readFileSync(new URL("../client/src/main.jsx", import.meta.url), "utf8");
const css = fs.readFileSync(new URL("../client/src/style.css", import.meta.url), "utf8");

test("platform owner console exposes grouped navigation for its major work areas", () => {
  for (const label of ["Dashboard overview", "All user accounts", "Schools &amp; workspaces", "Payment approvals", "Subscriptions", "Platform finance", "School commerce", "Affiliates", "Profile &amp; security"]) {
    assert.ok(main.includes(label), `Missing sidebar item: ${label}`);
  }
});

test("sidebar navigation targets existing owner console sections and payment tabs", () => {
  for (const key of ["overview", "schools", "users", "payments", "subscriptions", "finance", "commerce", "affiliates", "profile"]) {
    assert.ok(main.includes(`${key}:`), `Missing navigation target: ${key}`);
  }
  assert.match(main, /data-platform-tab=\{id\}/);
});

test("owner sidebar has desktop and compact mobile layouts", () => {
  assert.match(css, /\.platform-owner-sidebar\{position:fixed/);
  assert.match(css, /@media\(max-width:900px\)\{\.platform-shell/);
  assert.match(css, /flex-direction:row/);
});
