"use client";

import { useState } from "react";
import Map from "@/components/map/Map";
import type { MapSlot } from "@/components/map/Map";

export default function MapPage() {
  const [selectedSlot, setSelectedSlot] = useState<MapSlot | null>(null);

  return (
    <div className="flex-1">
      <div className="flex flex-col gap-4 lg:flex-row">
        <aside className="rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner lg:w-1/4">
          <div className="min-h-32 rounded-[20px] border border-[#ece5dc] bg-white p-2">
            {selectedSlot ? (
              <div className="space-y-4 p-3">
                <div className="flex items-center gap-3">
                  <img
                    src={selectedSlot.profileImageUrl}
                    alt="Slot host profile"
                    referrerPolicy="no-referrer"
                    className="size-12 shrink-0 rounded-full border-2 border-white object-cover shadow"
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-lg font-semibold text-[#252a37]">
                      {selectedSlot.title}
                    </h2>
                    <p className="mt-1 truncate text-sm text-gray-600">
                      {selectedSlot.location.name}
                    </p>
                  </div>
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
        </aside>
        <section className="min-w-0 flex-1 rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
          <div className="rounded-[20px] border border-[#ece5dc] bg-white p-2">
            <Map onSlotSelect={setSelectedSlot} />
          </div>
        </section>
      </div>
    </div>
  );
}
