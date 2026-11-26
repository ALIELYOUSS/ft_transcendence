
import Sidebar from "../component/leftbar";

export default function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full bg-[#F5F5F2]">
      <Sidebar />

      <main className="flex h-screen min-h-0 min-w-0 flex-1 flex-col overflow-hidden pt-16">
        {children}
      </main>
    </div>
  );
}


