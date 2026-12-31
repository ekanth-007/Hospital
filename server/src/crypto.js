import { createCipheriv, createDecipheriv, createHmac, randomBytes } from 'node:crypto';

export const ENCRYPTION_PREFIX = 'enc:v1:';
export const ENCRYPTED_FIELDS = {
  users: ['email'],
  patients: ['phone', 'dateOfBirth'],
  appointments: ['reasonForVisit'],
  enquiries: ['name', 'email', 'message']
};

export function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(ENCRYPTION_PREFIX);
}

function parseKey(raw, label) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error(`${label} is required in environment variables`);
  }
  const trimmed = raw.trim();
  let buf;
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    buf = Buffer.from(trimmed, 'hex');
  } else {
    buf = Buffer.from(trimmed, 'base64');
  }
  if (buf.length !== 32) {
    throw new Error(`${label} must decode to exactly 32 bytes (64 hex chars or 44 base64 chars)`);
  }
  return buf;
}

function parseHmacKey(raw, label) {
  if (typeof raw !== 'string' || !raw.trim()) {
    throw new Error(`${label} is required in environment variables`);
  }
  const trimmed = raw.trim();
  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) return Buffer.from(trimmed, 'hex');
  const buf = Buffer.from(trimmed, 'utf8');
  if (buf.length < 32) {
    throw new Error(`${label} must be at least 32 characters (or 64 hex chars)`);
  }
  return buf;
}

export function generateEphemeralKeys() {
  return {
    encryptionKey: randomBytes(32).toString('hex'),
    blindIndexKey: randomBytes(32).toString('hex'),
    jwtSecret: randomBytes(48).toString('hex')
  };
}

export function createCryptoService({ encryptionKey, blindIndexKey } = {}) {
  const key = parseKey(encryptionKey, 'ENCRYPTION_KEY');
  const indexKey = parseHmacKey(blindIndexKey, 'BLIND_INDEX_KEY');

  function encrypt(value) {
    if (value === null || value === undefined || value === '') return value;
    if (isEncrypted(value)) return value;
    const plaintext = String(value);
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${ENCRYPTION_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${ciphertext.toString('base64')}`;
  }

  function decrypt(value) {
    if (typeof value !== 'string' || !isEncrypted(value)) return value;
    const payload = value.slice(ENCRYPTION_PREFIX.length);
    const parts = payload.split(':');
    if (parts.length !== 3) throw new Error('Malformed encrypted field payload');
    const iv = Buffer.from(parts[0], 'base64');
    const tag = Buffer.from(parts[1], 'base64');
    const ciphertext = Buffer.from(parts[2], 'base64');
    if (iv.length !== 12 || tag.length !== 16) throw new Error('Invalid encrypted field parameters');
    const decipher = createDecipheriv('aes-256-gcm', key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }

  function blindIndex(value) {
    if (value === null || value === undefined || value === '') return value;
    const normalized = String(value).trim().toLowerCase();
    return createHmac('sha256', indexKey).update(normalized, 'utf8').digest('hex');
  }

  function encryptRecord(collection, doc) {
    if (!doc) return doc;
    const fields = ENCRYPTED_FIELDS[collection];
    if (!fields) return doc;
    const next = { ...doc };
    if (collection === 'users' && next.email !== undefined && next.email !== null && next.email !== '') {
      const plainEmail = isEncrypted(next.email) ? decrypt(next.email) : String(next.email);
      next.emailHash = blindIndex(plainEmail);
      next.email = isEncrypted(next.email) ? next.email : encrypt(plainEmail.trim().toLowerCase());
    }
    for (const field of fields) {
      if (collection === 'users' && field === 'email') continue;
      if (next[field] !== undefined && next[field] !== null && next[field] !== '') {
        next[field] = encrypt(next[field]);
      }
    }
    return next;
  }

  function encryptPatch(collection, patch) {
    return encryptRecord(collection, patch);
  }

  function decryptRecord(collection, doc) {
    if (!doc) return doc;
    const fields = ENCRYPTED_FIELDS[collection];
    if (!fields) return doc;
    const next = { ...doc };
    for (const field of fields) {
      if (isEncrypted(next[field])) {
        next[field] = decrypt(next[field]);
      }
    }
    return next;
  }

  return { encrypt, decrypt, blindIndex, encryptRecord, encryptPatch, decryptRecord, isEncrypted };
}
