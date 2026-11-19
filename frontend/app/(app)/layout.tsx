
import Sidebar from "@/components/layout/leftbar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full bg-[#F5F5F2]">
      <Sidebar />

      <main className="flex min-w-0 flex-1 flex-col pt-16">
        {children}
      </main>
    </div>
  );
}


