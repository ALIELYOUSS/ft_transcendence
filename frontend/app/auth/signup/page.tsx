import { AuthLayout } from '@/components/auth/auth-layout';
import { SignupCard } from '@/components/signup/signup-card';

export default function SignupPage() {
  return (
    <AuthLayout>
      <SignupCard />
    </AuthLayout>
  );
}
