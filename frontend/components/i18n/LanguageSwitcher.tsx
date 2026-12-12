'use client';

import { Check, ChevronDown, Languages } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { LANGUAGE_NAMES, LANGUAGES, type Language } from '@/lib/i18n/config';
import { useI18n } from '@/lib/i18n/client';

// Pass a positioned className (e.g. "absolute right-3 top-3") to place it; default is relative.
// Same look as the other TopBar controls: 40px high, rounded-xl, tint on hover,
// menu styled like the account menu.
export function LanguageSwitcher({ className = '', tone = 'light' }: { className?: string; tone?: 'light' | 'plain' }) {
  const { language, setLanguage, t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const choose = (code: Language) => {
    setOpen(false);
    if (code !== language) setLanguage(code);
  };

  return (
    <div ref={ref} className={className || "relative"}>
      <button
        type="button"
        aria-label={`${t('common.language')}: ${LANGUAGE_NAMES[language]}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className={`flex h-10 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-ink transition-colors hover:bg-tint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 ${
          open ? 'bg-tint' : ''
        } ${tone === 'light' ? 'border border-line bg-white' : ''}`}
      >
        <Languages className="size-4.5 text-ink-muted" aria-hidden />
        <span className="uppercase">{language}</span>
        <ChevronDown className={`size-3.5 text-ink-muted transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={t('common.language')}
          className="absolute right-0 z-2000 mt-3 w-44 overflow-hidden rounded-2xl border border-line bg-white p-2 shadow-xl"
        >
          {LANGUAGES.map((code) => {
            const selected = code === language;
            return (
              <li key={code}>
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  lang={code}
                  onClick={() => choose(code)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-ink hover:bg-[#fff3b0] ${
                    selected ? 'font-semibold' : ''
                  }`}
                >
                  <span className="w-6 text-xs font-semibold uppercase text-ink-muted">{code}</span>
                  <span className="flex-1">{LANGUAGE_NAMES[code]}</span>
                  {selected && <Check className="size-4 text-brand" aria-hidden />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
