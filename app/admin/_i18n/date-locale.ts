import type { Locale } from 'date-fns';
import { enUS, ptBR } from 'date-fns/locale';
import type { I18nLanguage } from '@/packages/plugins/i18n';

const DATE_LOCALES: Record<I18nLanguage, Locale> = {
  en: enUS,
  pt: ptBR
};

export function getDateLocale(locale: I18nLanguage): Locale {
  return DATE_LOCALES[locale] ?? enUS;
}
