
"use client";

import dynamic from "next/dynamic";
import { useT } from "@/lib/i18n/client";

export type MapSlot = {
  id: string;
  title: string;
  hostId: string;
  endAt: string;
  isMine: boolean;
  profileImageUrl: string;
  location: {
    x: number;
    y: number;
    name: string;
  };
  markerOffset?: {
    x: number;
    y: number;
  };
};

type MapProps = {
  onSlotSelect: (slot: MapSlot | null) => void;
};

function MapLoading() {
  const t = useT();
  return (
    <div className="flex min-h-[400px] w-full flex-1 items-center justify-center">
      {t("map.loading")}
    </div>
  );
}

const LeafletMap = dynamic<MapProps>(
  () => import("./LeafletMap"),
  {
    ssr: false,
    loading: () => <MapLoading />,
  }
);

export default function Map({ onSlotSelect }: MapProps) {
  return <LeafletMap onSlotSelect={onSlotSelect} />;
}
