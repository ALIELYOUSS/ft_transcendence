
import { AppSidebar } from "@/components/shell/Sidebar";
import { Footer } from "@/components/shell/Footer";
import { TopBar } from "@/components/shell/TopBar";
import { ToastProvider } from "@/components/ui/Toast";
import { SocketPresence } from "@/components/shell/SocketPresence";
import { NotificationProvider } from "@/components/notifications/NotificationContext";

export default function ShellLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ToastProvider>
      <SocketPresence>
        <NotificationProvider>
          <div className="flex min-h-dvh items-start gap-2 bg-night p-2 pb-20 font-[family-name:var(--font-inter)] text-ink md:gap-4 md:pb-2">
            <AppSidebar />
            <div className="flex min-h-[calc(100dvh-5.5rem)] min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-canvas md:min-h-[calc(100dvh-1rem)]">
              <TopBar />
              <main className="flex flex-1 flex-col gap-7 px-4 py-6 sm:px-8 md:py-8 lg:px-12">
                {children}
              </main>
              <Footer />
            </div>
          </div>
        </NotificationProvider>
      </SocketPresence>
    </ToastProvider>
  );
}

