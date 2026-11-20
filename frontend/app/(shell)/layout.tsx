import { AppSidebar } from '@/components/shell/Sidebar';
import { Footer } from '@/components/shell/Footer';
import { TopBar } from '@/components/shell/TopBar';
import { ToastProvider } from '@/components/ui/Toast';

// App shell from the sbouaa branch: sidebar, top bar and footer.
// It wraps every page inside app/(shell)/: feed, map, slot, chat, profiles, settings.
// "(shell)" is a Next.js route group: the folder name is NOT part of the URL,
// so app/(shell)/settings/page.tsx is still /settings.
// Every logged-in page lives here; login, signup, terms and privacy stay outside.
export default function ShellLayout({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      {/* pb-20 on phones: room under the page for the bottom navigation bar */}
      <div className="flex min-h-dvh items-start gap-2 bg-night p-2 pb-20 font-[family-name:var(--font-inter)] text-ink md:gap-4 md:pb-2">
        <AppSidebar />
        <div className="flex min-h-[calc(100dvh-5.5rem)] min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-canvas md:min-h-[calc(100dvh-1rem)]">
          <TopBar />
          <main className="flex flex-1 flex-col gap-7 px-4 py-6 sm:px-8 md:py-8 lg:px-12">{children}</main>
          <Footer />
        </div>
      </div>
    </ToastProvider>
  );
}
