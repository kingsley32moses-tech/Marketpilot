import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('public robots policy allows Meta link-preview crawlers', () => {
  const robots = readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8');
  assert.match(robots, /User-agent:\s*facebookexternalhit[\s\S]*?Allow:\s*\//i);
  assert.match(robots, /User-agent:\s*Facebot[\s\S]*?Allow:\s*\//i);
});

test('initial HTML includes canonical and Open Graph metadata for Meta previews', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /rel="canonical" href="https:\/\/marketpilot-vc9z\.onrender\.com\//);
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:description"/);
  assert.match(html, /property="og:url"/);
});

test('public crawler routes are not subject to API CORS restrictions', () => {
  const server = readFileSync(new URL('../server/index.js', import.meta.url), 'utf8');
  assert.match(server, /app\.use\(['"]\/api['"],\s*cors\(/);
  assert.match(server, /app\.get\(['"]\/robots\.txt['"]/);
});
