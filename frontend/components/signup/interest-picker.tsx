'use client';

import { useState } from 'react';
import { INTEREST_CATEGORIES, INTERESTS, InterestCategory } from './signup-interests';
import { useT } from '@/lib/i18n/client';
import { translateOr } from '@/lib/i18n/config';

type InterestPickerProps = {
  value: string[];
  onChange: (next: string[]) => void;
};

export function InterestPicker({ value, onChange }: InterestPickerProps) {
  const [activeCategory, setActiveCategory] = useState<InterestCategory>('Creative');
  const t = useT();

  function toggleInterest(interest: string) {
    onChange(
      value.includes(interest) ? value.filter(item => item !== interest) : [...value, interest]
    );
  }

  return (
    <section className="w-full rounded-xl border border-[var(--color-role-input)] bg-[#FBFAF6] p-3 sm:p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-black">{t('signup.circleTitle')}</h3>
          <p className="mt-1 text-xs leading-5 text-black/55">
            {t('signup.circleText')}
          </p>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-full bg-[var(--color-role-amber)]/20 px-2 py-1 text-[0.6875rem] text-black">
          {t('signup.selected', { count: value.length })}
        </span>
      </div>

      <div
        className="mt-4 flex gap-1 rounded-lg bg-black/5 p-1"
        role="tablist"
        aria-label={t('signup.categories')}
      >
        {INTEREST_CATEGORIES.map(category => (
          <button
            key={category}
            type="button"
            role="tab"
            aria-selected={activeCategory === category}
            onClick={() => setActiveCategory(category)}
            className={`flex-1 whitespace-nowrap rounded-md px-2 py-2 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)] ${
              activeCategory === category
                ? 'bg-[var(--color-role-amber)] text-black'
                : 'text-black/55 hover:text-black'
            }`}
          >
            {translateOr(t, `interests.categories.${category}`, category)}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 rounded-lg border border-[var(--color-role-input)] p-2 sm:p-3">
        {INTERESTS[activeCategory].map(interest => {
          const selected = value.includes(interest);
          return (
            <button
              key={interest}
              type="button"
              aria-pressed={selected}
              onClick={() => toggleInterest(interest)}
              className={`rounded-full border px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)] ${
                selected
                  ? 'border-[var(--color-role-amber)] bg-[var(--color-role-amber)] text-black'
                  : 'border-[var(--color-role-input)] bg-white text-black/65 hover:border-[var(--color-role-amber)]'
              }`}
            >
              {selected ? '✓ ' : '+ '}
              {translateOr(t, `interests.items.${interest}`, interest)}
            </button>
          );
        })}
      </div>
    </section>
  );
}
