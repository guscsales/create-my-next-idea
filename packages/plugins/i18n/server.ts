import 'server-only';

import { match } from '@formatjs/intl-localematcher';
import Negotiator from 'negotiator';
import { cookies, headers } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import {
  DEFAULT_LANGUAGE_CODE,
  LANGUAGE_CODES,
  LANGUAGES
} from '@/packages/factory/languages';
import { createLoggerClient } from '@/packages/plugins/logger/logger';
import {
  DEFAULT_I18N_SCOPE,
  formatCookieValue,
  getLocaleCookieKey,
  type I18nScope,
  i18nConfig,
  interpolate,
  isI18nLanguage,
  parseCookieValue
} from './config';
import type {
  DictionariesLoaders,
  I18nLanguage,
  LoadedI18n,
  TFunction
} from './models';

const logger = createLoggerClient('i18n');

const LOCALE_HEADER = 'x-i18n-locale';

export function negotiateLocaleFromHeader(
  acceptLanguage: string | null
): I18nLanguage {
  if (!acceptLanguage) return DEFAULT_LANGUAGE_CODE;
  const supported = LANGUAGE_CODES.map((c) => LANGUAGES[c].bcp47);
  const fallback = LANGUAGES[DEFAULT_LANGUAGE_CODE].bcp47;
  let preferred: string[];
  try {
    preferred = new Negotiator({
      headers: { 'accept-language': acceptLanguage }
    }).languages();
  } catch {
    return DEFAULT_LANGUAGE_CODE;
  }
  let matched: string;
  try {
    matched = match(preferred, supported, fallback);
  } catch {
    return DEFAULT_LANGUAGE_CODE;
  }
  const found = LANGUAGE_CODES.find((c) => LANGUAGES[c].bcp47 === matched);
  return found ?? DEFAULT_LANGUAGE_CODE;
}

export async function getLocale(
  scope: I18nScope = DEFAULT_I18N_SCOPE
): Promise<I18nLanguage> {
  const requestHeaders = await headers();

  const headerLocale = requestHeaders.get(LOCALE_HEADER);
  if (headerLocale && isI18nLanguage(headerLocale)) {
    return headerLocale;
  }

  const cookieStore = await cookies();

  // Admin cookie (manual) overrides every scope when set:
  // an authenticated user's preference wins everywhere.
  if (scope !== 'admin') {
    const adminCookie = cookieStore.get(getLocaleCookieKey('admin'))?.value;
    const adminParsed = parseCookieValue(adminCookie);
    if (adminParsed && adminParsed.source === 'manual') {
      return adminParsed.locale;
    }
  }

  const cookieValue = cookieStore.get(getLocaleCookieKey(scope))?.value;
  const parsed = parseCookieValue(cookieValue);
  if (parsed && parsed.source === 'manual') return parsed.locale;

  return negotiateLocaleFromHeader(requestHeaders.get('accept-language'));
}

export function getLocaleFromRequest(
  req: NextRequest,
  scope: I18nScope = DEFAULT_I18N_SCOPE
): I18nLanguage {
  if (scope !== 'admin') {
    const adminCookie = req.cookies.get(getLocaleCookieKey('admin'))?.value;
    const adminParsed = parseCookieValue(adminCookie);
    if (adminParsed && adminParsed.source === 'manual') {
      return adminParsed.locale;
    }
  }

  const cookieValue = req.cookies.get(getLocaleCookieKey(scope))?.value;
  const parsed = parseCookieValue(cookieValue);
  if (parsed && parsed.source === 'manual') return parsed.locale;
  return negotiateLocaleFromHeader(req.headers.get('accept-language'));
}

function mergeVary(existing: string | null, additions: string[]): string {
  const parts = new Set<string>();
  if (existing) {
    for (const value of existing.split(',')) {
      const trimmed = value.trim();
      if (trimmed) parts.add(trimmed);
    }
  }
  for (const value of additions) parts.add(value);
  return Array.from(parts).join(', ');
}

export function applyLocaleToResponse(
  req: NextRequest,
  res: NextResponse,
  scope: I18nScope = DEFAULT_I18N_SCOPE
): NextResponse {
  res.headers.set(
    'Vary',
    mergeVary(res.headers.get('Vary'), ['Cookie', 'Accept-Language'])
  );

  const cookieKey = getLocaleCookieKey(scope);
  const existing = parseCookieValue(req.cookies.get(cookieKey)?.value);

  if (existing && existing.source === 'manual') {
    return res;
  }

  const negotiated = negotiateLocaleFromHeader(
    req.headers.get('accept-language')
  );

  if (
    existing &&
    existing.source === 'auto' &&
    existing.locale === negotiated
  ) {
    return res;
  }

  res.cookies.set(
    cookieKey,
    formatCookieValue('auto', negotiated),
    i18nConfig.cookieSettings
  );

  return res;
}

export async function loadDictionary(
  loaders: DictionariesLoaders,
  scope: I18nScope = DEFAULT_I18N_SCOPE,
  explicitLocale?: I18nLanguage
): Promise<LoadedI18n> {
  const locale = explicitLocale ?? (await getLocale(scope));
  const descriptor = LANGUAGES[locale];

  let dictionary = {} as Awaited<ReturnType<DictionariesLoaders[I18nLanguage]>>;
  try {
    dictionary = await loaders[locale]();
  } catch (error) {
    logger.error('Failed to load dictionary', {
      locale,
      error: error instanceof Error ? error.message : String(error)
    });
    if (locale !== DEFAULT_LANGUAGE_CODE) {
      try {
        dictionary = await loaders[DEFAULT_LANGUAGE_CODE]();
      } catch (fallbackError) {
        logger.error('Failed to load fallback dictionary', {
          error:
            fallbackError instanceof Error
              ? fallbackError.message
              : String(fallbackError)
        });
      }
    }
  }

  const t: TFunction = (key, params) =>
    interpolate(dictionary[key] ?? key, params);

  return { locale, descriptor, dictionary, t };
}
