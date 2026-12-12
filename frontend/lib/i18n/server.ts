import { cookies } from 'next/headers';
import { createTranslator, DEFAULT_LANGUAGE, isLanguage, LANGUAGE_COOKIE, type Language } from './config';

export async function getLanguage(): Promise<Language> {
  const value = (await cookies()).get(LANGUAGE_COOKIE)?.value;
  return isLanguage(value) ? value : DEFAULT_LANGUAGE;
}

export async function getT() {
  return createTranslator(await getLanguage());
}
