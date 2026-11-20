'use client';

import { useState } from 'react';
import { inputClassName } from './input';

type PasswordInputProps = {
  id: string;
  placeholder?: string;
  autoComplete?: 'new-password' | 'current-password';
  // Only for NEW passwords (signup). The login form leaves these empty,
  // so users with an older, shorter password can still sign in.
  minLength?: number;
  maxLength?: number;
};

export function PasswordInput({
  id,
  placeholder,
  autoComplete = 'new-password',
  minLength,
  maxLength,
}: PasswordInputProps) {
  const [isVisible, setIsVisible] = useState(false);

  return (
    <label htmlFor={id} className="flex flex-col gap-2 text-sm text-black/70">
      Password
      <span className="relative">
        <input
          id={id}
          name={id}
          type={isVisible ? 'text' : 'password'}
          placeholder={placeholder}
          autoComplete={autoComplete}
          minLength={minLength}
          maxLength={maxLength}
          className={`${inputClassName} pr-16`}
        />
        <button
          type="button"
          onClick={() => setIsVisible(!isVisible)}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded px-2 py-1 text-xs text-black/60 hover:text-black focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)]"
        >
          {isVisible ? 'Hide' : 'Show'}
        </button>
      </span>
    </label>
  );
}
