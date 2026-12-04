'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { AuthPrompt } from '@/components/auth/auth-prompt';
import { GoogleButton } from '@/components/auth/google-button';
import { LegalNotice } from '@/components/auth/legal-notice';
import { PrimaryButton } from '@/components/auth/primary-button';
import { InterestPicker } from './interest-picker';
import { SignupFields } from './signup-fields';

export function SignupCard() {
  const [selectedInterests, setSelectedInterests] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    // Save the form now: React sets event.currentTarget to null once the handler awaits.
    const form = event.currentTarget;
    const formData = new FormData(form);

    const body = {
      username: formData.get('username'),
      email: formData.get('email'),
      password: formData.get('password'),
      interests: selectedInterests,
    };

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Registration failed');
      }

      setSuccess('Account created successfully');
      setError('');
      form.reset();
      setSelectedInterests([]);
    } catch (error) {
      setSuccess('');
      setError(error instanceof Error ? error.message : 'Something went wrong');
    }
  }

  return (
    // w-full + max-w: takes the whole width on phones, stops growing at 590px on bigger screens.
    <div className="flex w-full max-w-[590px] flex-col items-center rounded-2xl border-2 border-[var(--color-role-input)] bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-10">
      <Image
        src="/logo.png"
        alt="WeMeet logo"
        width={80}
        height={80}
        className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
      />
      <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">
        Create your <span className="text-[var(--color-role-amber)]">WeMeet</span> account
      </h2>
      <p className="mt-2 text-center text-sm text-black/65 sm:text-base">
        Start making meaningful connections.
      </p>

      <form onSubmit={handleSubmit} className="mt-8 flex w-full flex-col gap-5">
        <GoogleButton label="Sign up with Google" />
        <div className="flex items-center gap-3 text-xs text-black/50">
          <span className="h-px flex-1 bg-[var(--color-role-input)]" />
          <span>or sign up with</span>
          <span className="h-px flex-1 bg-[var(--color-role-input)]" />
        </div>
        <SignupFields />
        <InterestPicker value={selectedInterests} onChange={setSelectedInterests} />
        <PrimaryButton>
          Create account <span aria-hidden="true">→</span>
        </PrimaryButton>
        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="text-sm text-green-700" role="status">
            {success}
          </p>
        )}
      </form>

      <div className="mt-6 space-y-2">
        <AuthPrompt question="Already have an account?" linkText="Sign in" href="/auth/login" />
        <LegalNotice action="signing up" />
      </div>
    </div>
  );
}
