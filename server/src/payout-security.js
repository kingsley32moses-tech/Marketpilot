import crypto from 'node:crypto';

export function payoutEncryptionKeyReady(value = process.env.PAYOUT_DETAILS_ENCRYPTION_KEY) {
  const raw = String(value || '').trim();
  if (/^[a-f0-9]{64}$/i.test(raw)) return Buffer.from(raw, 'hex').length === 32;
  if (!/^[A-Za-z0-9+/]{43}=$/.test(raw)) return false;
  try { return Buffer.from(raw, 'base64').length === 32; } catch { return false; }
}

function getKey() {
  const raw = String(process.env.PAYOUT_DETAILS_ENCRYPTION_KEY || '').trim();
  if (!payoutEncryptionKeyReady(raw)) return null;
  return /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, 'hex') : Buffer.from(raw, 'base64');
}

export function encryptPayoutDetails(value) {
  const text = String(value || '').trim();
  if (text.startsWith('enc:v1:')) return text;
  const key = getKey();
  if (!key) throw new Error('Affiliate payout encryption is not configured. Add a valid 32-byte PAYOUT_DETAILS_ENCRYPTION_KEY before accepting or changing payout details.');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return `enc:v1:${iv.toString('base64')}:${cipher.getAuthTag().toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptPayoutDetails(value) {
  const text = String(value || '');
  if (!text.startsWith('enc:v1:')) return text; // legacy records are migrated when an owner or affiliate next opens payout settings.
  const key = getKey();
  if (!key) throw new Error('PAYOUT_DETAILS_ENCRYPTION_KEY is missing or invalid; encrypted payout details cannot be displayed.');
  const parts = text.split(':');
  if (parts.length !== 5) throw new Error('Stored payout details have an invalid encrypted format.');
  const iv = Buffer.from(parts[2], 'base64');
  const tag = Buffer.from(parts[3], 'base64');
  const data = Buffer.from(parts[4], 'base64');
  if (iv.length !== 12 || tag.length !== 16) throw new Error('Stored payout details have an invalid encrypted format.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}
