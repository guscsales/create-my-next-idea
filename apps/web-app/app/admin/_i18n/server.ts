import { cache } from 'react';
import type { DictionariesLoaders } from '@/lib/i18n';
import { loadDictionary } from '@/lib/i18n/server';

export const dictionariesLoaders: DictionariesLoaders = {
  en: () => import('./dictionaries/en.json').then((m) => m.default),
  // Admin copy is English-only today; pt falls back to the en dictionary,
  // matching loadDictionary's runtime fallback to DEFAULT_LANGUAGE_CODE.
  pt: () => import('./dictionaries/en.json').then((m) => m.default)
};

export const getI18n = cache(() =>
  loadDictionary(dictionariesLoaders, 'admin')
);
