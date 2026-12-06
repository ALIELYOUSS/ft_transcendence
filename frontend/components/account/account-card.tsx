'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { getMe, logout, type User } from '@/lib/auth';
import { TwoFactorSettings } from './two-factor-settings';

export function AccountCard() {
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    let cancelled = false;
    getMe().then(me => {
      if (!cancelled) setUser(me);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleLogout() {
    await logout();
    window.location.replace('/auth/login');
  }

  return (
    <div className="flex w-full max-w-[520px] flex-col items-center rounded-2xl border-2 border-(--color-role-input) bg-white px-5 py-8 shadow-xl shadow-black/10 sm:px-10 sm:py-12">
      <Image
        src="/logo.png"
        alt="WeMeet logo"
        width={80}
        height={80}
        className="h-16 w-16 rounded-2xl object-cover sm:h-20 sm:w-20"
      />
      <h2 className="mt-5 text-center text-2xl font-semibold sm:text-3xl">Your account</h2>
      {user ? (
        <p className="mt-2 text-center text-sm text-black/70 sm:text-base">
          Signed in as <span className="font-medium text-black">{user.username}</span> ({user.email})
        </p>
      ) : (
        <p className="mt-2 text-center text-sm text-black/50">Loading…</p>
      )}

      {user && (
        <div className="mt-8 w-full">
          <TwoFactorSettings enabled={user.twoFactorEnabled} />
        </div>
      )}

      <button
        type="button"
        onClick={handleLogout}
        className="mt-8 text-sm font-medium text-black/70 underline-offset-2 hover:underline"
      >
        Sign out
      </button>
    </div>
  );
}
