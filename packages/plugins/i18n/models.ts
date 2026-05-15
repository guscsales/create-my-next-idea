import type { Language, LanguageCode } from '@/packages/factory/languages';

export type I18nLanguage = LanguageCode;
export type I18nLanguageDescriptor = Language;
export type I18nLocaleCode = Language['bcp47'];
export type I18nCookieSource = 'auto' | 'manual';

export type Dictionary = Record<string, string>;

export type DictionariesLoaders = Record<
  I18nLanguage,
  () => Promise<Dictionary>
>;

export type TFunctionParams = Record<string, string | number>;
export type TFunction = (key: string, params?: TFunctionParams) => string;

export type LoadedI18n = {
  locale: I18nLanguage;
  descriptor: I18nLanguageDescriptor;
  dictionary: Dictionary;
  t: TFunction;
};

export type ParsedCookieValue = {
  source: I18nCookieSource;
  locale: I18nLanguage;
};
