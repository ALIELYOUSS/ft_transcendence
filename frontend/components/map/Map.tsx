
"use client";

import dynamic from "next/dynamic";

export type MapSlot = {
  id: string;
  title: string;
  hostId: string;
  isMine: boolean;
  location: {
    x: number;
    y: number;
    name: string;
  };
};

type MapProps = {
  onSlotSelect: (slot: MapSlot | null) => void;
};

const LeafletMap = dynamic<MapProps>(
  () => import("./LeafletMap"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[400px] w-full flex items-center justify-center">
        Loading map...
      </div>
    ),
  }
);

export default function Map({ onSlotSelect }: MapProps) {
  return <LeafletMap onSlotSelect={onSlotSelect} />;
}

