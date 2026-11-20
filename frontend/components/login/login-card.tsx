'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { AuthPrompt } from '@/components/auth/auth-prompt';
import { GoogleButton } from '@/components/auth/google-button';
import { Input } from '@/components/auth/input';
import { LegalNotice } from '@/components/auth/legal-notice';
import { PasswordInput } from '@/components/auth/password-input';
import { PrimaryButton } from '@/components/auth/primary-button';

// Where to go after login: the page saved in ?next=... by proxy.ts, or the feed.
// Only paths on our own site are allowed ("/chat"), never "https://other.site" or "//other.site".
function pageAfterLogin(): string {
  const next = new URLSearchParams(window.location.search).get('next');
  if (next && next.startsWith('/') && !next.startsWith('//')) {
    return next;
  }
  return '/feed';
}

export function LoginCard() {
  const router = useRouter();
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

      // The backend has set the httpOnly cookies: go to the app.
      setError('');
      router.replace(pageAfterLogin());
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Something went wrong');
    }
  }

  return (
    // w-full + max-w: takes the whole width on phones, stops growing at 480px on bigger screens.
    <div className="flex w-full max-w-[480px] flex-col items-center rounded-2xl border-2 border-(--color-role-input) bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-12">
      <Image
        src="/logo.png"
        alt="WeMeet logo"
        width={80}
        height={80}
        className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
      />

      <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">
        Welcome back to We<span className="text-(--color-role-amber)">Meet</span>
      </h2>
      <p className="mt-2 text-center text-sm text-black/70 sm:text-base">
        Please enter your details to sign in to your account.
      </p>

      <div className="mt-8 w-full">
        <GoogleButton label="Continue with Google" />
      </div>

      <div className="my-6 flex w-full items-center gap-3 text-xs text-black/50">
        <span className="h-px flex-1 bg-(--color-role-input)" />
        <span>or</span>
        <span className="h-px flex-1 bg-(--color-role-input)" />
      </div>

      <form onSubmit={handleLogin} className="flex w-full flex-col gap-5">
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
