'use client';

import { useT } from '@/lib/i18n/client';

type LegalNoticeProps = {
  action: 'signing in' | 'signing up';
};

export function LegalNotice({ action }: LegalNoticeProps) {
  const t = useT();
  return (
    <p className="text-center text-xs text-black/55">
      {t(action === 'signing in' ? 'auth.legalSignIn' : 'auth.legalSignUp')}{' '}
      <a href="/terms" className="text-[var(--color-role-amber)] underline hover:text-black">
        {t('auth.terms')}
      </a>{' '}
      {t('auth.and')}{' '}
      <a href="/privacy" className="text-[var(--color-role-amber)] underline hover:text-black">
        {t('auth.privacy')}
      </a>
      {t('auth.legalEnd')}
    </p>
  );
}
