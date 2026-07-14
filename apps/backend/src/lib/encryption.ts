import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../../env';

/**
 * AES-256-GCM encryption helper. Moved here (from `packages/factory/encryption.ts`)
 * so the backend owns the routine that protects organization credentials at rest.
 *
 * The `ev:` prefix + segment layout is LOAD-BEARING: it decrypts existing
 * production credentials, so the semantics are preserved EXACTLY — any drift in
 * the algorithm, IV length, prefix, or segment order would corrupt every value
 * already stored with the legacy implementation.
 */
const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12;
const PREFIX = 'ev:';

function _getKey(): Buffer {
  return Buffer.from(env.ENCRYPTION_SECRET, 'hex');
}

/**
 * Encrypts a plaintext string using AES-256-GCM.
 * Returns prefixed string: "ev:<iv_b64>:<authTag_b64>:<ciphertext_b64>"
 */
export function encrypt(plaintext: string): string {
  const key = _getKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final()
  ]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypts a value. If the value starts with "ev:", it decrypts it.
 * If the value does NOT start with "ev:", it returns as-is (backwards compatible).
 */
export function decrypt(value: string): string {
  if (!value.startsWith(PREFIX)) {
    return value;
  }

  const parts = value.slice(PREFIX.length).split(':');
  const iv = Buffer.from(parts[0], 'base64');
  const authTag = Buffer.from(parts[1], 'base64');
  const ciphertext = Buffer.from(parts[2], 'base64');

  const key = _getKey();
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final()
  ]);

  return decrypted.toString('utf8');
}
