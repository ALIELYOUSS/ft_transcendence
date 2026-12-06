'use client';

import { useState } from 'react';
import type { FormEvent } from 'react';
import Image from 'next/image';
import { inputClassName } from '@/components/auth/input';
import { PrimaryButton } from '@/components/auth/primary-button';
import { disableTwoFactor, enableTwoFactor, setupTwoFactor, type TwoFactorSetup } from '@/lib/auth';

type View =
  | { step: 'off' }
  | { step: 'setup'; setup: TwoFactorSetup }
  | { step: 'codes'; recoveryCodes: string[] }
  | { step: 'on' }
  | { step: 'disabling' };

const secondaryButton =
  'h-12 w-full rounded-lg border border-(--color-role-input) bg-white text-sm font-medium transition hover:bg-(--color-role-input-hover) disabled:opacity-60';

function readCode(event: FormEvent<HTMLFormElement>): string {
  event.preventDefault();
  return String(new FormData(event.currentTarget).get('code') ?? '');
}

export function TwoFactorSettings({ enabled }: { enabled: boolean }) {
  const [view, setView] = useState<View>({ step: enabled ? 'on' : 'off' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () => run(async () => setView({ step: 'setup', setup: await setupTwoFactor() }));

  function confirmSetup(event: FormEvent<HTMLFormElement>) {
    const code = readCode(event);
    return run(async () => {
      const { recoveryCodes } = await enableTwoFactor(code);
      setView({ step: 'codes', recoveryCodes });
    });
  }

  function confirmDisable(event: FormEvent<HTMLFormElement>) {
    const code = readCode(event);
    return run(async () => {
      await disableTwoFactor(code);
      setView({ step: 'off' });
      setMessage('Two-factor authentication is off');
    });
  }

  function cancel() {
    setError('');
    setView({ step: view.step === 'disabling' ? 'on' : 'off' });
  }

  function copyCodes(codes: string[]) {
    navigator.clipboard
      .writeText(codes.join('\n'))
      .then(() => setMessage('Recovery codes copied'))
      .catch(() => setError('Could not copy, please write them down'));
  }

  const codeForm = (onSubmit: (event: FormEvent<HTMLFormElement>) => void, submit: string) => (
    <form onSubmit={onSubmit} className="mt-4 flex flex-col gap-3">
      <label htmlFor="code" className="flex flex-col gap-2 text-sm text-black/70">
        Verification code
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
      <PrimaryButton>{submit}</PrimaryButton>
      <button type="button" onClick={cancel} disabled={busy} className={secondaryButton}>
        Cancel
      </button>
    </form>
  );

  return (
    <section className="w-full rounded-xl border border-(--color-role-input) p-4 sm:p-5">
      <h3 className="text-base font-semibold">Two-factor authentication</h3>
      <p className="mt-1 text-sm text-black/60">
        {view.step === 'off'
          ? 'Add an extra layer of protection with an authenticator app.'
          : 'On: signing in asks for a code from your authenticator app.'}
      </p>

      {view.step === 'off' && (
        <div className="mt-4">
          <button type="button" onClick={startSetup} disabled={busy} className={secondaryButton}>
            Turn on
          </button>
        </div>
      )}

      {view.step === 'on' && (
        <div className="mt-4">
          <button type="button" onClick={() => setView({ step: 'disabling' })} className={secondaryButton}>
            Turn off
          </button>
        </div>
      )}

      {view.step === 'setup' && (
        <div className="mt-4">
          <p className="text-sm font-medium">1. Scan this QR code with your authenticator app</p>
          <Image
            src={view.setup.qrCode}
            alt="QR code for your authenticator app"
            width={176}
            height={176}
            unoptimized
            className="mx-auto mt-3 size-44 rounded-lg border border-(--color-role-input)"
          />
          <p className="mt-3 text-xs text-black/60">Can’t scan it? Enter this key in the app:</p>
          <code className="mt-1 block break-all rounded-lg bg-(--color-role-input) px-2 py-1.5 font-mono text-sm">
            {view.setup.secret.match(/.{1,4}/g)?.join(' ')}
          </code>
          <p className="mt-4 text-sm font-medium">2. Enter the 6-digit code the app shows</p>
          {codeForm(confirmSetup, 'Turn on')}
        </div>
      )}

      {view.step === 'codes' && (
        <div className="mt-4">
          <p className="text-sm font-medium">Save your recovery codes</p>
          <p className="mt-1 text-xs text-black/60">
            If you lose your phone, each code lets you sign in once. They are shown only now.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-sm">
            {view.recoveryCodes.map(code => (
              <li key={code} className="rounded-lg bg-(--color-role-input) px-2 py-1.5 text-center">
                {code}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-col gap-3">
            <button type="button" onClick={() => copyCodes(view.recoveryCodes)} className={secondaryButton}>
              Copy codes
            </button>
            <button
              type="button"
              onClick={() => setView({ step: 'on' })}
              className="h-12 w-full rounded-lg bg-linear-to-r from-(--color-role-amber) to-(--color-role-amber-bright) text-sm font-semibold"
            >
              I saved them
            </button>
          </div>
        </div>
      )}

      {view.step === 'disabling' && (
        <div className="mt-4">
          <p className="text-sm text-black/60">Enter a code from your app, or a recovery code.</p>
          {codeForm(confirmDisable, 'Turn off')}
        </div>
      )}

      {error && (
        <p className="mt-3 text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-3 text-sm text-green-700" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
