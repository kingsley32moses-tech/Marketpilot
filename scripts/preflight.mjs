#!/usr/bin/env node
// Safe Render/local configuration check. Never prints secrets or full URLs.
import fs from "node:fs";
import path from "node:path";
const failures = [];
const warnings = [];
const databaseUrl = process.env.DATABASE_URL || "";
const jwtSecret = process.env.JWT_SECRET || "";
const rawPort = String(process.env.PORT || "").trim();
const nodeMajor = Number(process.versions.node.split(".")[0]);
if (nodeMajor < 20) failures.push("Node.js 20 or newer is required.");

if (!databaseUrl) {
  failures.push("DATABASE_URL is missing.");
} else {
  try {
    const parsed = new URL(databaseUrl);
    if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) failures.push("DATABASE_URL must use postgres:// or postgresql://.");
    if (!parsed.hostname) failures.push("DATABASE_URL is missing its database host.");
    if (!parsed.username) failures.push("DATABASE_URL is missing its database username.");
    if (!parsed.pathname || parsed.pathname === "/") failures.push("DATABASE_URL is missing its database name.");
    if (!parsed.password) warnings.push("DATABASE_URL has no password component; confirm that this provider does not require one.");
    if (/%(?![0-9a-fA-F]{2})/.test(parsed.username) || /%(?![0-9a-fA-F]{2})/.test(parsed.password)) failures.push("DATABASE_URL contains an incomplete percent-encoding sequence. URL-encode reserved password characters.");
    console.log(`Database URL: format looks valid (host ${parsed.hostname}, database ${parsed.pathname.slice(1) || "unspecified"}); credentials hidden.`);
  } catch {
    failures.push("DATABASE_URL is not a valid URL. Copy the complete PostgreSQL connection string, not the Supabase Project URL.");
  }
}
if (jwtSecret.length < 32) failures.push("JWT_SECRET must contain at least 32 characters.");
else console.log("JWT_SECRET: present and long enough; value hidden.");
if (rawPort && (!/^\d+$/.test(rawPort) || Number(rawPort) < 1 || Number(rawPort) > 65535)) warnings.push("PORT is not a valid TCP port. Remove a manually-created PORT variable in Render and let Render supply it.");
else if (rawPort) console.log(`PORT: valid TCP port ${rawPort}.`);
const livePaymentsRequired = String(process.env.REQUIRE_LIVE_PAYMENTS || "").toLowerCase() === "true";
const paymentChecks = [
  ["TELCOMW_API_KEY", "TelcoMW API key"],
  ["TELCOMW_IPN_URL", "TelcoMW HTTPS callback URL"],
  ["PAYPAL_CLIENT_ID", "PayPal client ID"],
  ["PAYPAL_CLIENT_SECRET", "PayPal client secret"],
  ["PAYPAL_PLAN_ID", "PayPal USD subscription plan ID"],
  ["PAYPAL_WEBHOOK_ID", "PayPal webhook ID"],
  ["PAYOUT_DETAILS_ENCRYPTION_KEY", "affiliate payout encryption key"]
];
for (const [key, label] of paymentChecks) {
  const value = String(process.env[key] || "").trim();
  const present = Boolean(value);
  if (livePaymentsRequired && !present) failures.push(`${label} is required when REQUIRE_LIVE_PAYMENTS=true.`);
  else if (!present) warnings.push(`${label} is not configured; the related launch workflow is not ready.`);
}
if (process.env.PAYOUT_DETAILS_ENCRYPTION_KEY) {
  const key = String(process.env.PAYOUT_DETAILS_ENCRYPTION_KEY).trim();
  const validKey = /^[a-f0-9]{64}$/i.test(key) || (/^[A-Za-z0-9+/]{43}=$/.test(key) && Buffer.from(key, "base64").length === 32);
  if (!validKey) failures.push("PAYOUT_DETAILS_ENCRYPTION_KEY must be exactly 32 random bytes encoded as 64 hexadecimal characters or 44 base64 characters.");
}
if (process.env.PAYPAL_API_BASE && !["https://api-m.paypal.com", "https://api-m.sandbox.paypal.com"].includes(String(process.env.PAYPAL_API_BASE).replace(/\/$/, ""))) {
  failures.push("PAYPAL_API_BASE must be the official PayPal live or sandbox API host.");
}
if (process.env.PAYPAL_API_BASE === "https://api-m.sandbox.paypal.com" && livePaymentsRequired) failures.push("PayPal sandbox is selected while REQUIRE_LIVE_PAYMENTS=true.");
if (process.env.TELCOMW_IPN_URL) {
  try { if (new URL(process.env.TELCOMW_IPN_URL).protocol !== "https:") failures.push("TELCOMW_IPN_URL must use HTTPS."); }
  catch { failures.push("TELCOMW_IPN_URL must be a valid absolute URL."); }
}
if (process.env.NODE_ENV === "production") {
  const origins = String(process.env.CLIENT_ORIGIN || "").split(",").map(value => value.trim()).filter(Boolean);
  if (!origins.length) failures.push("CLIENT_ORIGIN is required in production; without it browser requests are blocked by CORS.");
  for (const origin of origins) {
    try {
      const parsed = new URL(origin);
      if (parsed.protocol !== "https:" || parsed.origin !== origin || parsed.username || parsed.password) {
        failures.push("Every production CLIENT_ORIGIN must be an exact HTTPS origin without a path, query, credentials or trailing slash.");
        break;
      }
    } catch {
      failures.push("CLIENT_ORIGIN must contain comma-separated valid HTTPS origins.");
      break;
    }
  }
  const uploadDir = String(process.env.UPLOAD_DIR || "").trim();
  if (!uploadDir) failures.push("UPLOAD_DIR is required in production and must point to persistent storage.");
  else {
    try {
      const resolved = path.resolve(uploadDir);
      const stat = fs.statSync(resolved);
      if (!stat.isDirectory()) failures.push("UPLOAD_DIR must point to an existing directory.");
      else fs.accessSync(resolved, fs.constants.W_OK);
    } catch {
      failures.push("UPLOAD_DIR must exist and be writable by the application process; mount persistent storage before startup.");
    }
  }
}
for (const warning of warnings) console.warn(`WARNING: ${warning}`);
for (const failure of failures) console.error(`ERROR: ${failure}`);
if (failures.length) process.exit(1);
console.log("Acedia environment preflight passed. This checks configuration format only; it does not connect to PostgreSQL or test credentials.");
