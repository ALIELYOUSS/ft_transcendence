
"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "../../lib/api";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
} from "react-leaflet";

import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { MapSlot } from "./Map";
import { SLOT_PROFILE_IMAGE_URL } from "./Map";

type SlotData = {
  id: string;
  title: string;
  hostId: string;
  endAt: string;
  location: {
    x: number;
    y: number;
    name: string;
  };
};

type SlotsResponse = {
  currentUserId: string;
  slots: SlotData[];
};

function randomizeOverlappingMarkers(slots: MapSlot[]): MapSlot[] {
  const groups = new Map<string, MapSlot[]>();
  for (const slot of slots) {
    const key = `${slot.location.x.toFixed(6)},${slot.location.y.toFixed(6)}`;
    const group = groups.get(key) ?? [];
    group.push(slot);
    groups.set(key, group);
  }

  return [...groups.values()].flatMap((group) => {
    if (group.length < 2) return group;

    const radius = Math.max(48, (group.length * 64) / (2 * Math.PI));
    const rotation = Math.random() * 2 * Math.PI;
    return group.map((slot, index) => {
      const angle = rotation + (2 * Math.PI * index) / group.length;
      return {
        ...slot,
        markerOffset: {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
        },
      };
    });
  });
}

const createProfileIcon = (
  isMine: boolean,
  markerOffset: MapSlot["markerOffset"],
  profileImageUrl: string,
) =>
  L.divIcon({
    className: "custom-profile-marker",
    html: `
      <div class="profile-pin ${isMine ? "" : "profile-pin-other"}">
        <img src="${profileImageUrl}" alt="Slot host profile" />
      </div>
    `,
    iconSize: [56, 66],
    iconAnchor: [28 - (markerOffset?.x ?? 0), 66 - (markerOffset?.y ?? 0)],
    popupAnchor: [0, -66],
  });

// Automatically show all slots
function FitMarkers({ slots }: { slots: MapSlot[] }) {
  const map = useMap();
  const lastFitKey = useRef("");
  const fitKey = slots.map((slot) => slot.id).join(",");

  useEffect(() => {
    if (slots.length === 0 || fitKey === lastFitKey.current) return;
    lastFitKey.current = fitKey;

    const bounds = L.latLngBounds(
      slots.map((slot) => [
        slot.location.y,
        slot.location.x,
      ])
    );

    map.fitBounds(bounds, {
      padding: [50, 50],
      maxZoom: 13,
    });
  }, [fitKey, map, slots]);

  return null;
}

// Display all markers
function LocationMarkers({
  slots,
  onSlotSelect,
}: {
  slots: MapSlot[];
  onSlotSelect: (slot: MapSlot) => void;
}) {
  const map = useMap();

  return (
    <>
      {slots.map((slot) => {
        const position: [number, number] = [
          slot.location.y,
          slot.location.x,
        ];

        return (
          <Marker
            key={slot.id}
            position={position}
            icon={createProfileIcon(
              slot.isMine,
              slot.markerOffset,
              slot.profileImageUrl,
            )}
            eventHandlers={{
              click: () => {
                onSlotSelect(slot);
                map.flyTo(position, 17, {
                  duration: 1.5,
                });
              },
            }}
          >
            <Popup>
              <div>
                <strong>{slot.title}</strong>

                <p>{slot.location.name}</p>

                <p>{slot.isMine ? "My slot" : "Friend's slot"}</p>

                <p>
                  Latitude: {slot.location.y}
                  <br />
                  Longitude: {slot.location.x}
                </p>
              </div>
            </Popup>
          </Marker>
        );
      })}
    </>
  );
}

export default function LeafletMap({
  onSlotSelect,
}: {
  onSlotSelect: (slot: MapSlot | null) => void;
}) {
  const [slots, setSlots] = useState<MapSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    async function fetchLocations() {
      try {
        const response = await apiFetch("/slots/locations", { cache: "no-store" });

        if (!response.ok) {
          throw new Error(`HTTP error: ${response.status}`);
        }

        const data: SlotsResponse = await response.json();

        const validSlots = data.slots.filter(
            (slot) =>
              new Date(slot.endAt).getTime() > Date.now() &&
              Number.isFinite(slot.location.x) &&
              Number.isFinite(slot.location.y)
          );
        const mapSlots = randomizeOverlappingMarkers(validSlots.map((slot) => ({
          ...slot,
          isMine: slot.hostId === data.currentUserId,
          profileImageUrl: SLOT_PROFILE_IMAGE_URL,
        })));

        setSlots(mapSlots);
        onSlotSelect(mapSlots[0] ?? null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Failed to fetch slots"
        );
      } finally {
        setLoading(false);
      }
    }

    fetchLocations();
  }, [onSlotSelect]);

  if (loading) return <p>Loading map...</p>;

  if (error) return <p>Error: {error}</p>;

  const defaultPosition: [number, number] = [
    32.8819,
    -6.9063,
  ];
  const activeSlots = slots.filter(
    (slot) => new Date(slot.endAt).getTime() > now,
  );
  const expiredSlots = slots.filter(
    (slot) => new Date(slot.endAt).getTime() <= now,
  );

  return (
    <div className="w-full">
      {/* Legend */}
      <div className="flex gap-6 mb-4 items-center">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[var(--color-slot-mine)]" />
          <span>My slots</span>
        </div>

        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-[var(--color-slot-other)]" />
          <span>Friends' slots</span>
        </div>
      </div>

      <MapContainer
        className="rounded-xl"
        center={defaultPosition}
        zoom={12}
        style={{ height: "850px", width: "100%" }}
      >
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />

        <LocationMarkers slots={activeSlots} onSlotSelect={onSlotSelect} />

        <FitMarkers slots={activeSlots} />
      </MapContainer>

      {expiredSlots.length > 0 && (
        <p role="status" className="mt-2 text-sm text-amber-800">
          The time has passed for {expiredSlots.length} slot
          {expiredSlots.length === 1 ? "" : "s"}. They are no longer available.
        </p>
      )}
      <p className="mt-2 text-sm text-gray-500">
        {activeSlots.length} slots displayed
      </p>
    </div>
  );
}
