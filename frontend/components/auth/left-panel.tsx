'use client';

import Image from 'next/image';
import { useT } from '@/lib/i18n/client';

export function LeftPanel() {
  const t = useT();
  return (
    <aside className="sticky top-0 hidden h-screen w-[45%] max-w-[565px] shrink-0 overflow-hidden bg-[#0b0e12] text-white lg:block">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 80% 60% at 90% 0%, var(--color-role-amber-glow) 15%, var(--color-role-amber-soft) 45%, transparent 75%)',
            'radial-gradient(ellipse 70% 50% at 50% 50%, rgb(255 255 255 / 4%) 0%, transparent 70%)',
            'radial-gradient(ellipse 60% 40% at 0% 100%, var(--color-role-cool-glow) 0%, transparent 70%)',
          ].join(','),
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-between p-10">
        <div className="flex items-center gap-2">
          <div className="h-12 w-12 overflow-hidden rounded-lg border border-white/10 bg-black">
            <Image src="/logo.png" alt={t('auth.logoAlt')} width={48} height={48} />
          </div>
          <span className="text-sm">
            We<span className="text-[var(--color-role-amber)]">Meet</span>
          </span>
        </div>

        <div>
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.2em] text-[var(--color-role-amber)]">
            {t('auth.panelEyebrow')}
          </p>
          <h1 className="mt-3 text-4xl font-medium tracking-tight xl:text-5xl">
            {t('auth.panelTitle')}
          </h1>
          <p className="mt-4 max-w-xs text-sm text-white/60">
            {t('auth.panelText')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
        </div>
      </div>
    </aside>
  );
}
