import { describe, expect, it, vi } from 'vitest';

vi.mock('@/env', () => ({
  env: {
    ENCRYPTION_SECRET:
      'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2'
  }
}));

import { decrypt, encrypt } from '../encryption';

describe('encryption', () => {
  describe('encrypt', () => {
    it('returns a string starting with ev: prefix', () => {
      const result = encrypt('hello world');
      expect(result.startsWith('ev:')).toBe(true);
    });

    it('produces different ciphertexts for the same plaintext (random IV)', () => {
      const a = encrypt('same value');
      const b = encrypt('same value');
      expect(a).not.toBe(b);
    });

    it('encrypts an empty string', () => {
      const result = encrypt('');
      expect(result.startsWith('ev:')).toBe(true);
    });

    it('produces output with three colon-separated segments after ev: prefix', () => {
      const result = encrypt('test');
      const parts = result.split(':');
      expect(parts).toHaveLength(4); // ev, iv, authTag, ciphertext
      expect(parts[0]).toBe('ev');
    });
  });

  describe('decrypt', () => {
    it('round-trips: decrypt(encrypt(x)) === x', () => {
      const original = 'hello world';
      const encrypted = encrypt(original);
      expect(decrypt(encrypted)).toBe(original);
    });

    it('round-trips with empty string', () => {
      const encrypted = encrypt('');
      expect(decrypt(encrypted)).toBe('');
    });

    it('round-trips with JSON string', () => {
      const json = JSON.stringify({
        googleAnalytics: { measurementId: 'G-ABC123' }
      });
      const encrypted = encrypt(json);
      expect(decrypt(encrypted)).toBe(json);
    });

    it('returns non-prefixed values as-is (backwards compat)', () => {
      expect(decrypt('plain text')).toBe('plain text');
      expect(decrypt('not-encrypted')).toBe('not-encrypted');
    });

    it('returns values not starting with ev: as-is', () => {
      expect(decrypt('{"key":"value"}')).toBe('{"key":"value"}');
    });

    it('throws on corrupted ciphertext', () => {
      expect(() => decrypt('ev:bad:data:here')).toThrow();
    });
  });
});
