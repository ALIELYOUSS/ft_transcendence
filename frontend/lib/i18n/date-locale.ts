import { de, enUS, fr, type Locale } from 'date-fns/locale';
import type { Language } from './config';

const DATE_LOCALES: Record<Language, Locale> = { en: enUS, fr, de };

export function dateLocale(language: Language): Locale {
  return DATE_LOCALES[language];
}
