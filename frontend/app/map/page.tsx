
"use client";

import { useState } from "react";
import Map from "@/components/map/Map";
import type { MapSlot } from "@/components/map/Map";
import Sidebar from "@/components/layout/leftbar";

export default function MapPage() {
  const [selectedSlot, setSelectedSlot] = useState<MapSlot | null>(null);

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
              {selectedSlot ? (
                <div className="space-y-4 p-3">
                  <div>
                    <h2 className="text-lg font-semibold text-[#252a37]">
                      {selectedSlot.title}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                      {selectedSlot.location.name}
                    </p>
                  </div>
                  <p className="flex items-center gap-2 text-sm text-gray-700">
                    <span
                      className={`h-3 w-3 rounded-full ${selectedSlot.isMine ? "bg-orange-500" : "bg-blue-600"}`}
                      aria-hidden="true"
                    />
                    {selectedSlot.isMine ? "My slot" : "Other user's slot"}
                  </p>
                  <dl className="space-y-2 border-t border-gray-200 pt-3 text-sm">
                    <div>
                      <dt className="text-gray-500">Latitude</dt>
                      <dd className="text-gray-800">{selectedSlot.location.y}</dd>
                    </div>
                    <div>
                      <dt className="text-gray-500">Longitude</dt>
                      <dd className="text-gray-800">{selectedSlot.location.x}</dd>
                    </div>
                  </dl>
                </div>
              ) : (
                <p className="p-3 text-sm text-gray-500">
                  Select a slot on the map to view its details.
                </p>
              )}
            </div>
          </div>
          <div className="mx-auto h-[900px] w-4/5 rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
            <div className="h-full w-full overflow-hidden rounded-[20px] border border-[#ece5dc] bg-white p-2">
              <Map onSlotSelect={setSelectedSlot} />
            </div>
          </div>
          </div>
        </main>

      </div>
    </div>
  );
}
