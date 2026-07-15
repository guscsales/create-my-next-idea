import {
  DEFAULT_LANGUAGE_CODE,
  LANGUAGE_CODES,
  LANGUAGES
} from '@repo/contracts/languages';
import { name as packageName } from '@/package.json';
import type {
  I18nCookieSource,
  I18nLanguage,
  ParsedCookieValue,
  TFunctionParams
} from './models';

export const i18nConfig = {
  defaultLocale: DEFAULT_LANGUAGE_CODE,
  locales: LANGUAGE_CODES,
  languages: LANGUAGES,
  cookieSettings: {
    maxAge: 60 * 60 * 24 * 365,
    path: '/',
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production'
  }
} as const;

export type I18nScope = 'www' | 'admin';

export const DEFAULT_I18N_SCOPE: I18nScope = 'www';

// Authenticated users: admin scope is the source of truth — both cookies
// stay in sync (set on session.create.after + on admin setLocale toggle).
// Unauthenticated visitors: www cookie alone, set by Accept-Language detection.
export function getLocaleCookieKey(
  scope: I18nScope = DEFAULT_I18N_SCOPE
): string {
  return `${packageName}.${scope}.locale`;
}

export function interpolate(
  template: string,
  params?: TFunctionParams
): string {
  if (!params || Object.keys(params).length === 0) return template;
  return Object.entries(params).reduce(
    (result, [key, value]) =>
      result.replace(new RegExp(`\\{${key}\\}`, 'g'), String(value)),
    template
  );
}

export function isI18nLanguage(value: unknown): value is I18nLanguage {
  return (
    typeof value === 'string' &&
    (LANGUAGE_CODES as readonly string[]).includes(value)
  );
}

function isCookieSource(value: string): value is I18nCookieSource {
  return value === 'auto' || value === 'manual';
}

export function parseCookieValue(
  raw: string | null | undefined
): ParsedCookieValue | null {
  if (!raw) return null;
  const [source, locale] = raw.split(':');
  if (!source || !locale) return null;
  if (!isCookieSource(source)) return null;
  if (!isI18nLanguage(locale)) return null;
  return { source, locale };
}

export function formatCookieValue(
  source: I18nCookieSource,
  locale: I18nLanguage
): string {
  return `${source}:${locale}`;
}

/**
 * Client-side locale-cookie writer — the web-app half of the locale
 * carry-forward the backend can no longer do (the legacy Better Auth
 * `session.create.after` hook and `PUT /api/account/metadata` route set these
 * cookies server-side; both now live in the frontend post-migration). Writes
 * the same cookie name/value/attributes the legacy code used
 * (`formatCookieValue` + `i18nConfig.cookieSettings`). No-ops on the server.
 */
export function setLocaleCookieClient(
  locale: I18nLanguage,
  scopes: I18nScope[] = ['admin'],
  source: I18nCookieSource = 'manual'
): void {
  if (typeof document === 'undefined') return;

  const { maxAge, path, sameSite, secure } = i18nConfig.cookieSettings;
  const attributes = [
    `Max-Age=${maxAge}`,
    `Path=${path}`,
    `SameSite=${sameSite}`
  ];
  if (secure) attributes.push('Secure');
  const serializedAttributes = attributes.join('; ');
  const value = formatCookieValue(source, locale);

  for (const scope of scopes) {
    // biome-ignore lint/suspicious/noDocumentCookie: matches the sidebar cookie pattern; Cookie Store API not yet available across all targets.
    document.cookie = `${getLocaleCookieKey(scope)}=${value}; ${serializedAttributes}`;
  }
}

export function localeFromUrlPrefix(pathname: string): I18nLanguage | null {
  for (const code of LANGUAGE_CODES) {
    const prefix = LANGUAGES[code].urlPrefix;
    if (!prefix) continue;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      return code;
    }
  }
  return null;
}

export function stripUrlPrefix(pathname: string, locale: I18nLanguage): string {
  const prefix = LANGUAGES[locale].urlPrefix;
  if (!prefix) return pathname;
  if (pathname === prefix) return '/';
  if (pathname.startsWith(`${prefix}/`)) {
    return pathname.slice(prefix.length);
  }
  return pathname;
}

export function buildLocalizedPath(
  pathname: string,
  locale: I18nLanguage
): string {
  const prefix = LANGUAGES[locale].urlPrefix;
  if (!prefix) return pathname;
  if (pathname === '/') return prefix;
  return `${prefix}${pathname.startsWith('/') ? pathname : `/${pathname}`}`;
}
