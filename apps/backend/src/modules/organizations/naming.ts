/**
 * Naming + id helpers for the Organizations module. Ported verbatim from the
 * legacy `packages/factory/utils.ts` so slug/api-key generation stays byte-for-byte
 * identical to what produced existing production rows.
 */

/** Generate a random alphanumeric id of the given length. */
export function randomId(length = 24): string {
  let result = '';
  while (result.length < length) {
    result += Math.random().toString(36).substring(2);
  }
  return result.substring(0, length);
}

/**
 * Generate a public API key with the format `cmni_<mixed-case-alphanumeric-hash>`
 * (32-char hash). Preserved exactly from the legacy `generateApiKey`.
 */
export function generateApiKey(): string {
  const hash = randomId(32)
    .split('')
    .map((c) => (Math.random() > 0.5 ? c.toUpperCase() : c))
    .join('');
  return `cmni_${hash}`;
}

/**
 * Normalize a string into a URL-safe slug fragment: lowercase, accents stripped,
 * non-alphanumerics removed, whitespace collapsed to `whiteSpaceReplace`.
 */
export function normalizeString(
  value: string,
  whiteSpaceReplace = '-'
): string {
  return value
    .split('\n')[0] // take only the first line
    .trim()
    .toLowerCase()
    .normalize('NFD') // decompose accents (é → e + ´)
    .replace(/[\u0300-\u036f]/g, '') // strip diacritical marks
    .replace(/ñ/g, 'n')
    .replace(/ç/g, 'c')
    .replace(/ß/g, 'ss')
    .replace(/æ/g, 'ae')
    .replace(/œ/g, 'oe')
    .replace(/[^a-z0-9\s-]/g, '') // remove non-alphanumeric chars
    .replace(/\s+/g, whiteSpaceReplace) // whitespace → hyphen
    .replace(/-+/g, '-') // collapse multiple hyphens
    .replace(/^-|-$/g, ''); // trim leading/trailing hyphens
}
