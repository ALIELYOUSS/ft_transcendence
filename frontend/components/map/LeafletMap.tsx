"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { divIcon, type DivIcon, type LeafletEventHandlerFnMap } from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { apiFetch } from "../../lib/api";
import type { MapSlot } from "./Map";

type MapProps = {
  onSlotSelect: (slot: MapSlot | null) => void;
};

type SlotsResponse = {
  currentUserId: string;
  slots: Array<{
    id: string;
    title: string;
    hostId: string;
    endAt: string;
    profileImageUrl: string | null;
    location: {
      x: number;
      y: number;
      name: string;
    };
  }>;
};

const DEFAULT_PROFILE_IMAGE_URL =
  "https://preview.redd.it/random-question-but-does-anyone-have-versions-of-this-cat-v0-ya8qikz9kn0f1.png?width=640&crop=smart&auto=webp&s=2487b53aa5d4ac4e710f7717a6850c83562272ab";

function escapeHtmlAttribute(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function FitSlotsInView({ positions }: { positions: [number, number][] }) {
  const map = useMap();

  useEffect(() => {
    if (positions.length === 0) return;
    if (positions.length === 1) {
      map.setView(positions[0], 12, { animate: false });
      return;
    }

    map.fitBounds(positions, {
      padding: [36, 36],
      maxZoom: 12,
      animate: false,
    });
  }, [map, positions]);

  return null;
}

const LeafletMap = memo(function LeafletMap({ onSlotSelect }: MapProps) {
  const [slots, setSlots] = useState<MapSlot[]>([]);
  const [error, setError] = useState<string | null>(null);

  const positions = useMemo(
    () =>
      slots.map(
        (slot): [number, number] => [slot.location.y, slot.location.x],
      ),
    [slots],
  );
  const slotIcons = useMemo(
    () =>
      new Map(
        slots.map((slot): [string, DivIcon] => {
          const markerClass = slot.isMine ? "" : " profile-pin-other";
          return [
            slot.id,
            divIcon({
              className: "custom-profile-marker",
              html: `<div class="profile-pin${markerClass}"><img src="${escapeHtmlAttribute(slot.profileImageUrl)}" alt="" /></div>`,
              iconSize: [52, 52],
              iconAnchor: [26, 52],
              popupAnchor: [0, -52],
            }),
          ];
        }),
      ),
    [slots],
  );
  const markerEvents = useMemo(
    () =>
      new Map(
        slots.map(
          (slot): [string, LeafletEventHandlerFnMap] => [
            slot.id,
            { click: () => onSlotSelect(slot) },
          ],
        ),
      ),
    [onSlotSelect, slots],
  );

  useEffect(() => {
    let active = true;

    apiFetch("/slots/locations")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("We could not load map slots.");
        }
        return (await response.json()) as SlotsResponse;
      })
      .then((data) => {
        if (
          typeof data.currentUserId !== "string" ||
          !Array.isArray(data.slots)
        ) {
          throw new Error("The map slots response is invalid.");
        }

        if (!active) return;
        setSlots(
          data.slots
            .filter(
              (slot) =>
                Number.isFinite(slot.location?.x) &&
                Number.isFinite(slot.location?.y),
            )
            .map((slot) => ({
              ...slot,
              isMine: slot.hostId === data.currentUserId,
              profileImageUrl: slot.profileImageUrl ?? DEFAULT_PROFILE_IMAGE_URL,
            })),
        );
        setError(null);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "We could not load map slots.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-xl">
      {error && (
        <p
          className="absolute left-3 top-3 z-[1000] rounded bg-white px-3 py-2 text-sm text-red-700 shadow"
          role="alert"
        >
          {error}
        </p>
      )}
      <MapContainer
        center={[33.5731, -7.5898]}
        zoom={6}
        scrollWheelZoom
        className="h-full w-full"
      >
        <FitSlotsInView positions={positions} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {slots.map((slot) => (
          <Marker
            key={slot.id}
            position={[slot.location.y, slot.location.x]}
            icon={slotIcons.get(slot.id)!}
            eventHandlers={markerEvents.get(slot.id)}
          >
            <Popup>
              <div className="flex items-center gap-2">
                <img
                  src={slot.profileImageUrl}
                  alt=""
                  className="size-8 rounded-full object-cover"
                />
                <div>
                  <p className="font-semibold">{slot.title}</p>
                  <p>{slot.location.name}</p>
                </div>
              </div>
              <button
                type="button"
                className="mt-2 text-sm font-semibold text-[#293044] underline"
                onClick={() => onSlotSelect(slot)}
              >
                View slot
              </button>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
});

export default LeafletMap;
