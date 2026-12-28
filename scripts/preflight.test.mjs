import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const script = new URL('./preflight.mjs', import.meta.url);
const run = env => spawnSync(process.execPath, [script.pathname], { encoding: 'utf8', env: { ...process.env, ...env } });

test('production preflight accepts complete config without exposing credentials', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acedia-upload-'));
  try {
    const secret = 'a-test-secret-that-is-long-enough-123456';
    const result = run({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://private-user:private-pass@example.invalid:5432/acedia', JWT_SECRET: secret, CLIENT_ORIGIN: 'https://acedia.example', UPLOAD_DIR: dir, PORT: '10000' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /preflight passed/);
    assert.doesNotMatch(result.stdout + result.stderr, /private-user|private-pass|a-test-secret/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('production preflight blocks missing browser origin and non-persistent upload configuration', () => {
  const result = run({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://user:pass@example.invalid:5432/acedia', JWT_SECRET: 'a-test-secret-that-is-long-enough-123456', CLIENT_ORIGIN: '', UPLOAD_DIR: '/path/that/does/not/exist' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /CLIENT_ORIGIN is required/);
  assert.match(result.stderr, /UPLOAD_DIR must exist and be writable/);
});

test('production preflight rejects insecure or path-qualified browser origins', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acedia-upload-'));
  try {
    const result = run({ NODE_ENV: 'production', DATABASE_URL: 'postgresql://user:pass@example.invalid:5432/acedia', JWT_SECRET: 'a-test-secret-that-is-long-enough-123456', CLIENT_ORIGIN: 'http://acedia.example/workspace', UPLOAD_DIR: dir });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /exact HTTPS origin/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
