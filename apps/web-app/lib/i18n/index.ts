export type { I18nScope } from './config';
export {
  buildLocalizedPath,
  DEFAULT_I18N_SCOPE,
  formatCookieValue,
  getLocaleCookieKey,
  i18nConfig,
  interpolate,
  isI18nLanguage,
  localeFromUrlPrefix,
  parseCookieValue,
  setLocaleCookieClient,
  stripUrlPrefix
} from './config';
export type {
  DictionariesLoaders,
  Dictionary,
  I18nCookieSource,
  I18nLanguage,
  I18nLanguageDescriptor,
  I18nLocaleCode,
  LoadedI18n,
  ParsedCookieValue,
  TFunction,
  TFunctionParams
} from './models';
export type { I18nProviderProps } from './provider';
export { I18nProvider, useI18n } from './provider';
