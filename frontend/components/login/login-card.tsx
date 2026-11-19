'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { AuthPrompt } from '@/components/auth/auth-prompt';
import { GoogleButton } from '@/components/auth/google-button';
import { Input } from '@/components/auth/input';
import { LegalNotice } from '@/components/auth/legal-notice';
import { PasswordInput } from '@/components/auth/password-input';
import { PrimaryButton } from '@/components/auth/primary-button';

export function LoginCard() {
  const [error, setError] = useState('');

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);

    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: formData.get('email'),
          password: formData.get('password'),
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || 'Invalid email or password');
      }

      setError('');
      // TODO: store the access token and redirect once the home page exists.
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong');
    }
  }

  return (
    <div className="flex w-[390px] max-w-full flex-col items-center rounded-xl border-2 border-[#E8E4D8] px-8 py-10">
      <Image
        src="/logo.png"
        alt="WeMeet logo"
        width={80}
        height={82}
        className="h-[82px] w-[80px] object-contain"
      />

      <h2 className="mt-5 text-center text-2xl font-semibold text-black">
        Welcome back to We<span className="text-[var(--color-role-amber)]">Meet</span>
      </h2>
      <p className="mt-2 text-center text-sm text-black/70">
        Please enter your details to sign in to your account.
      </p>

      <div className="mt-7 w-full">
        <GoogleButton label="Continue with Google" />
      </div>

      <div className="my-5 flex w-full items-center gap-3 text-xs text-black/50">
        <span className="h-px flex-1 bg-[#E8E4D8]" />
        <span>or</span>
        <span className="h-px flex-1 bg-[#E8E4D8]" />
      </div>

      <form onSubmit={handleLogin} className="flex w-full flex-col gap-4">
        <Input
          id="email"
          label="Email"
          type="email"
          placeholder="email@example.com"
          autoComplete="email"
        />
        <PasswordInput
          id="password"
          placeholder="Enter your password"
          autoComplete="current-password"
        />
        <div className="mt-2">
          <PrimaryButton>Sign in</PrimaryButton>
        </div>
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </form>

      <div className="mt-6 space-y-2">
        <AuthPrompt question="Don't have an account?" linkText="Sign up" href="/auth/signup" />
        <LegalNotice action="signing in" />
      </div>
    </div>
  );
}
