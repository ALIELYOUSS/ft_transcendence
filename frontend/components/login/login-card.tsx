'use client';

import { useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { AuthPrompt } from '@/components/auth/auth-prompt';
import { GoogleButton } from '@/components/auth/google-button';
import { Input, inputClassName } from '@/components/auth/input';
import { LegalNotice } from '@/components/auth/legal-notice';
import { PasswordInput } from '@/components/auth/password-input';
import { PrimaryButton } from '@/components/auth/primary-button';
import { LanguageSwitcher } from '@/components/i18n/LanguageSwitcher';
import { safeNextPath } from '@/lib/api';
import { GOOGLE_ERRORS, login, verifyTwoFactorLogin } from '@/lib/auth';
import { useT } from '@/lib/i18n/client';

function pageAfterLogin(): string {
  return safeNextPath(new URLSearchParams(window.location.search).get('next'));
}

export function LoginCard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const t = useT();
  const googleError = GOOGLE_ERRORS[searchParams.get('error') ?? ''];
  const [error, setError] = useState(googleError ? t(googleError) : '');
  const [needsCode, setNeedsCode] = useState(searchParams.get('step') === '2fa');
  // Set by the signup page after the account is created.
  const justRegistered = searchParams.get('registered') === '1';

  async function handleCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get('code') ?? '');
    try {
      await verifyTwoFactorLogin(code);
      setError('');
      router.replace(pageAfterLogin());
    } catch (error) {
      setError(error instanceof Error ? error.message : t('common.error'));
    }
  }

  function backToPassword() {
    setNeedsCode(false);
    setError('');
    router.replace('/auth/login');
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      const data = await login(String(formData.get('email') ?? ''), String(formData.get('password') ?? ''));
      setError('');
      if (data.twoFactorRequired) {
        setNeedsCode(true);
        return;
      }

      router.replace(pageAfterLogin());
    } catch (error) {
      setError(error instanceof Error ? error.message : t('common.error'));
    }
  }

  if (needsCode) {
    return (
      <div className="relative flex w-full max-w-[480px] flex-col items-center rounded-2xl border-2 border-(--color-role-input) bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-12">
        <LanguageSwitcher className="absolute right-3 top-3 sm:right-4 sm:top-4" />
        <Image
          src="/logo.png"
          alt={t('auth.logoAlt')}
          width={80}
          height={80}
          className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
        />
        <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">{t('login.twoFactorTitle')}</h2>
        <p className="mt-2 text-center text-sm text-black/70 sm:text-base">
          {t('login.twoFactorText')}
        </p>

        <form onSubmit={handleCode} className="mt-8 flex w-full flex-col gap-5">
          <label htmlFor="code" className="flex flex-col gap-2 text-sm text-black/70">
            {t('login.codeLabel')}
            <input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={20}
              required
              autoFocus
              className={`${inputClassName} tracking-widest`}
            />
          </label>
          <div className="mt-2">
            <PrimaryButton>{t('login.verify')}</PrimaryButton>
          </div>
          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
        </form>

        <button
          type="button"
          onClick={backToPassword}
          className="mt-6 text-sm font-medium text-black/70 underline-offset-2 hover:underline"
        >
          {t('login.backToSignIn')}
        </button>
      </div>
    );
  }

  return (
    <div className="relative flex w-full max-w-[480px] flex-col items-center rounded-2xl border-2 border-(--color-role-input) bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-12">
      <LanguageSwitcher className="absolute right-3 top-3 sm:right-4 sm:top-4" />
      <Image
        src="/logo.png"
        alt={t('auth.logoAlt')}
        width={80}
        height={80}
        className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
      />

      <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">
        {t('login.welcome')} We<span className="text-(--color-role-amber)">Meet</span>
      </h2>
      <p className="mt-2 text-center text-sm text-black/70 sm:text-base">
        {t('login.subtitle')}
      </p>

      <div className="mt-8 w-full">
        <GoogleButton label={t('login.google')} />
      </div>

      <div className="my-6 flex w-full items-center gap-3 text-xs text-black/50">
        <span className="h-px flex-1 bg-(--color-role-input)" />
        <span>{t('auth.or')}</span>
        <span className="h-px flex-1 bg-(--color-role-input)" />
      </div>

      {justRegistered && !error && (
        <p
          role="status"
          className="mb-5 w-full rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          {t('login.registered')}
        </p>
      )}

      <form onSubmit={handleLogin} className="flex w-full flex-col gap-5">
        <Input
          id="email"
          label={t('auth.email')}
          type="email"
          placeholder="email@example.com"
          autoComplete="email"
        />
        <PasswordInput
          id="password"
          placeholder={t('login.passwordPlaceholder')}
          autoComplete="current-password"
        />
        <div className="mt-2">
          <PrimaryButton>{t('login.signIn')}</PrimaryButton>
        </div>
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </form>

      <div className="mt-6 space-y-2">
        <AuthPrompt question={t('login.noAccount')} linkText={t('login.signUp')} href="/auth/signup" />
        <LegalNotice action="signing in" />
      </div>
    </div>
  );
}
