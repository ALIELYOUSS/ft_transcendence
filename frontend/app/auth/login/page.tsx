import { Suspense } from 'react';
import { AuthLayout } from '@/components/auth/auth-layout';
import { LoginCard } from '@/components/login/login-card';

export default function LoginPage() {
  return (
    <AuthLayout>
      {/* LoginCard reads ?step=2fa from the URL (useSearchParams needs a Suspense boundary). */}
      <Suspense>
        <LoginCard />
      </Suspense>
    </AuthLayout>
  );
}
