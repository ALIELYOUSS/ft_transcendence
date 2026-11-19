import { LeftPanel } from './left-panel';

type AuthLayoutProps = {
  children: React.ReactNode;
};

// Shared shell for the login and signup pages: brand panel on the left, form card on the right.
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen w-full flex-col bg-[var(--color-role-base)] text-[var(--color-role-white)] md:flex-row">
      <LeftPanel />
      <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col items-center justify-center gap-6 bg-[#fdfcf9] px-8 py-10 text-[var(--color-role-black)] md:min-h-0">
        {children}
      </div>
    </main>
  );
}
