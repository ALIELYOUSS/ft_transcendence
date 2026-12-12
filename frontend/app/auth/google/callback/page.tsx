'use client';

import { useEffect } from 'react';
import { useT } from '@/lib/i18n/client';

export default function GoogleCallbackPage() {
  const t = useT();
  useEffect(() => {
    window.location.replace('/feed');
  }, []);

  return <main className="flex min-h-screen items-center justify-center">{t('auth.signingIn')}</main>;
}
