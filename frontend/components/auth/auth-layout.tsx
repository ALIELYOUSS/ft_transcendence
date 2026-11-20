import { LeftPanel } from './left-panel';

type AuthLayoutProps = {
  children: React.ReactNode;
};

// Shared shell for the login and signup pages.
// - Phone / tablet: only the form card, centered.
// - Desktop (lg = 1024px and up): brand panel on the left, form card on the right.
export function AuthLayout({ children }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen w-full bg-[#fdfcf9] font-[family-name:var(--font-inter)] text-[var(--color-role-black)]">
      <LeftPanel />
      <div className="flex min-h-screen w-full min-w-0 flex-1 items-center justify-center px-4 py-8 sm:px-8 sm:py-12">
        {children}
      </div>
    </main>
  );
}
