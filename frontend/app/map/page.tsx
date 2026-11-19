
"use client";

import Map from "@/components/map/Map";
import Sidebar from "@/components/layout/leftbar";

export default function MapPage() {
  return (
    <div className="min-h-screen bg-[#e7e1d6]">
      <div className="mx-auto flex min-h-screen w-full overflow-hidden border border-[#e7e0d8] bg-[#f3f3f1] shadow-[0_20px_50px_rgba(18,22,30,0.08)]">

        {/* Sidebar on the left */}
        <Sidebar />

        {/* Map content */}
        <main className="h-[900px] flex-1 bg-[#f3f3f1] px-4 pb-4 pt-20">
            <div className="flex flex-row gap-4">
            <div className="mx-auto h-[900px] w-1/5 rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
            <div className="h-full w-full overflow-hidden rounded-[20px] border border-[#ece5dc] bg-white p-2">
              <>this must be the meta data</>
            </div>
          </div>
          <div className="mx-auto h-[900px] w-4/5 rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
            <div className="h-full w-full overflow-hidden rounded-[20px] border border-[#ece5dc] bg-white p-2">
              <Map />
            </div>
          </div>
          </div>
        </main>

      </div>
    </div>
  );
}
