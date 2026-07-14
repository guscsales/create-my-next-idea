/**
 * Language primitives for the metadata module. A self-contained port of the
 * subset the account/user-metadata logic needs from the legacy
 * `packages/factory/languages.ts` (`LANGUAGE_CODES` / `DEFAULT_LANGUAGE_CODE` /
 * `LanguageCode`). Defined locally so the backend stays library-agnostic and
 * free of the web-app-coupled factory package — the same approach the auth
 * signup route takes by hardcoding `z.enum(['en', 'pt'])`. The factory file
 * remains the single source of truth until the T16 consolidation.
 */
export const LANGUAGE_CODES = ['en', 'pt'] as const;

export type LanguageCode = (typeof LANGUAGE_CODES)[number];

export const DEFAULT_LANGUAGE_CODE: LanguageCode = 'en';

/** Narrows an unknown value to a supported `LanguageCode`. */
export function isLanguageCode(value: unknown): value is LanguageCode {
  return (
    typeof value === 'string' &&
    (LANGUAGE_CODES as readonly string[]).includes(value)
  );
}
