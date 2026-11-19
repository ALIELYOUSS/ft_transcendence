
"use client";

import dynamic from "next/dynamic";

const LeafletMap = dynamic(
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

export default function Map() {
  return <LeafletMap />;
}

