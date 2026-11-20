import { AppSidebar } from '@/components/shell/Sidebar';
import { Footer } from '@/components/shell/Footer';
import { TopBar } from '@/components/shell/TopBar';
import { ToastProvider } from '@/components/ui/Toast';

// App shell from the sbouaa branch: sidebar, top bar and footer.
// It only wraps the pages inside app/(shell)/ (home, profile, settings).
// "(shell)" is a Next.js route group: the folder name is NOT part of the URL,
// so app/(shell)/settings/page.tsx is still /settings.
// Login, signup, map, chat and slot keep their own layouts.
export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <div className="flex min-h-dvh gap-6 bg-night p-2 font-[family-name:var(--font-inter)] text-ink">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-canvas">
          <TopBar />
          <main className="flex flex-1 flex-col gap-7 px-5 py-8 sm:px-8 lg:px-12">{children}</main>
          <Footer />
        </div>
      </div>
    </ToastProvider>
  );
}
