export const LANGUAGES = {
  en: {
    label: 'English',
    country: 'USA',
    code: 'en',
    bcp47: 'en-US',
    name: 'English',
    abbreviation: 'EN',
    htmlLang: 'en',
    ogLocale: 'en_US',
    cmsFolder: 'en-us',
    urlPrefix: '/en',
    dataForSeo: {
      locationCode: 2840,
      languageCode: 'en'
    }
  },
  pt: {
    label: 'Portuguese',
    country: 'Brazil',
    code: 'pt',
    bcp47: 'pt-BR',
    name: 'Português',
    abbreviation: 'PT',
    htmlLang: 'pt-BR',
    ogLocale: 'pt_BR',
    cmsFolder: 'pt-br',
    urlPrefix: '/pt',
    dataForSeo: {
      locationCode: 2076,
      languageCode: 'pt'
    }
  }
} as const;

export type LanguageCode = keyof typeof LANGUAGES;
export type Language = (typeof LANGUAGES)[LanguageCode];

export const DEFAULT_LANGUAGE_CODE: LanguageCode = 'en';
export const LANGUAGE_CODES = Object.keys(LANGUAGES) as LanguageCode[];

const LEGACY_CODE_ALIASES: Record<string, LanguageCode> = {
  'en-us': 'en',
  'en-US': 'en',
  'pt-br': 'pt',
  'pt-BR': 'pt'
};

export function getLanguage(code: string | null | undefined): Language {
  if (!code) return LANGUAGES[DEFAULT_LANGUAGE_CODE];
  if (code in LANGUAGES) return LANGUAGES[code as LanguageCode];
  const aliased = LEGACY_CODE_ALIASES[code];
  if (aliased) return LANGUAGES[aliased];
  return LANGUAGES[DEFAULT_LANGUAGE_CODE];
}
