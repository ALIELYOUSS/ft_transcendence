'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { AuthPrompt } from '@/components/auth/auth-prompt';
import { GoogleButton } from '@/components/auth/google-button';
import { LegalNotice } from '@/components/auth/legal-notice';
import { PrimaryButton } from '@/components/auth/primary-button';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { register } from '@/lib/auth';
import { useT } from '@/lib/i18n/client';
import { InterestPicker } from './interest-picker';
import { SignupFields } from './signup-fields';

export function SignupCard() {
  const router = useRouter();
  const t = useT();
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);

    try {
      await register({
        username: String(formData.get('username') ?? ''),
        email: String(formData.get('email') ?? ''),
        password: String(formData.get('password') ?? ''),
        interests: selectedInterests,
      });
      // Account created: go to the sign-in page, which shows a confirmation.
      router.replace('/auth/login?registered=1');
    } catch (error) {
      setError(error instanceof Error ? error.message : t('common.error'));
    }
  }

  return (
    <div className="relative flex w-full max-w-[590px] flex-col items-center rounded-2xl border-2 border-[var(--color-role-input)] bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-10">
      <LanguageSwitcher className="absolute right-3 top-3 sm:right-4 sm:top-4" />
      <Image
        src="/logo.png"
        alt={t('auth.logoAlt')}
        width={80}
        height={80}
        className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
      />
      <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">
        {t('signup.titleStart')} <span className="text-[var(--color-role-amber)]">WeMeet</span> {t('signup.titleEnd')}
      </h2>
      <p className="mt-2 text-center text-sm text-black/65 sm:text-base">
        {t('signup.subtitle')}
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex w-full flex-col gap-5">
        <GoogleButton label={t('signup.google')} />
        <div className="flex items-center gap-3 text-xs text-black/50">
          <span className="h-px flex-1 bg-[var(--color-role-input)]" />
          <span>{t('signup.orWith')}</span>
          <span className="h-px flex-1 bg-[var(--color-role-input)]" />
        </div>
        <SignupFields />
        <InterestPicker value={selectedInterests} onChange={setSelectedInterests} />
        <PrimaryButton>
          {t('signup.submit')} <span aria-hidden="true">→</span>
        </PrimaryButton>
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </form>

      <div className="mt-6 space-y-2">
        <AuthPrompt question={t('signup.haveAccount')} linkText={t('signup.signIn')} href="/auth/login" />
        <LegalNotice action="signing up" />
      </div>
    </div>
  );
}
