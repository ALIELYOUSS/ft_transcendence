import { AuthLayout } from '@/components/auth/auth-layout';
import { AccountCard } from '@/components/account/account-card';

export default function AccountPage() {
  return (
    <AuthLayout>
      <AccountCard />
    </AuthLayout>
  );
}
