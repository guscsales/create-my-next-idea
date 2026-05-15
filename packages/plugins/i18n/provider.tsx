'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useMemo
} from 'react';
import { Cookies } from 'react-cookie';
import {
  DEFAULT_I18N_SCOPE,
  formatCookieValue,
  getLocaleCookieKey,
  type I18nScope,
  i18nConfig,
  interpolate
} from './config';
import type {
  Dictionary,
  I18nLanguage,
  I18nLanguageDescriptor,
  TFunction,
  TFunctionParams
} from './models';

type I18nContextValue = {
  locale: I18nLanguage;
  descriptor: I18nLanguageDescriptor;
  dictionary: Dictionary;
  scope: I18nScope;
  t: TFunction;
  setLocale: (locale: I18nLanguage) => void;
};

const I18nContext = createContext<I18nContextValue | null>(null);

export type I18nProviderProps = {
  locale: I18nLanguage;
  descriptor: I18nLanguageDescriptor;
  dictionary: Dictionary;
  scope?: I18nScope;
  children: ReactNode;
};

export function I18nProvider({
  locale,
  descriptor,
  dictionary,
  scope = DEFAULT_I18N_SCOPE,
  children
}: I18nProviderProps) {
  const router = useRouter();

  const t = useCallback(
    (key: string, params?: TFunctionParams) =>
      interpolate(dictionary[key] ?? key, params),
    [dictionary]
  );

  const setLocale = useCallback(
    (next: I18nLanguage) => {
      const cookies = new Cookies();
      const cookieValue = formatCookieValue('manual', next);
      cookies.set(
        getLocaleCookieKey(scope),
        cookieValue,
        i18nConfig.cookieSettings
      );
      if (scope === 'admin') {
        cookies.set(
          getLocaleCookieKey('www'),
          cookieValue,
          i18nConfig.cookieSettings
        );
      }
      router.refresh();
    },
    [router, scope]
  );

  const value = useMemo<I18nContextValue>(
    () => ({ locale, descriptor, dictionary, scope, t, setLocale }),
    [locale, descriptor, dictionary, scope, t, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used within an I18nProvider');
  }
  return context;
}
