'use client';

import { useEffect } from 'react';

export default function GoogleCallbackPage() {
  useEffect(() => {
    window.location.replace('/account');
  }, []);

  return <main className="flex min-h-screen items-center justify-center">Signing you in...</main>;
}
