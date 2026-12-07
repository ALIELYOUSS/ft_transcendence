
"use client";

import { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { apiFetch } from "../../lib/api";

const DEFAULT_PROFILE_IMAGE_URL =
  "https://preview.redd.it/random-question-but-does-anyone-have-versions-of-this-cat-v0-ya8qikz9kn0f1.png?width=640&crop=smart&auto=webp&s=2487b53aa5d4ac4e710f7717a6850c83562272ab";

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

type LeafletMapProps = MapProps & {
  profileImageUrl: string;
};

const LeafletMap = dynamic<LeafletMapProps>(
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
  const [profileImageUrl, setProfileImageUrl] = useState(DEFAULT_PROFILE_IMAGE_URL);

  useEffect(() => {
    apiFetch("/settings/profile/me")
      .then((response) => response.json())
      .then((profile) => setProfileImageUrl(profile.avatarUrl || "https://preview.redd.it/random-question-but-does-anyone-have-versions-of-this-cat-v0-ya8qikz9kn0f1.png?width=640&crop=smart&auto=webp&s=2487b53aa5d4ac4e710f7717a6850c83562272ab"))
      .catch((profile) => setProfileImageUrl( "https://preview.redd.it/random-question-but-does-anyone-have-versions-of-this-cat-v0-ya8qikz9kn0f1.png?width=640&crop=smart&auto=webp&s=2487b53aa5d4ac4e710f7717a6850c83562272ab"));
  }, []);

  return (
    <LeafletMap
      onSlotSelect={onSlotSelect}
      profileImageUrl={profileImageUrl}
    />
  );
}
