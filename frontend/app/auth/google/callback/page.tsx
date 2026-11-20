'use client';

import { useEffect } from 'react';

// The backend has already set the httpOnly auth cookies before redirecting here,
// so there is nothing to read from the URL.
export default function GoogleCallbackPage() {
  useEffect(() => {
    window.location.replace('/auth/login');
  }, []);

  return <main className="flex min-h-screen items-center justify-center">Signing you in...</main>;
}
