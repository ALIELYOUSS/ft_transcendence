'use client';

import { useEffect } from 'react';

// The backend has already set the httpOnly auth cookies before redirecting here,
// so there is nothing to read from the URL: go straight to the app.
export default function GoogleCallbackPage() {
  useEffect(() => {
    window.location.replace('/feed');
  }, []);

  return <main className="flex min-h-screen items-center justify-center">Signing you in...</main>;
}
