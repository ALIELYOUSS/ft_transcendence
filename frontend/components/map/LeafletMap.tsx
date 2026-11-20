
"use client";

import { useEffect, useState } from "react";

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

type SlotData = {
  id: string;
  title: string;
  hostId: string;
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

const PROFILE_IMAGE_URL =
  "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTH37MxCuOqN0ROHlzaycbQacKpH9ObC49BmO2290bH7A&s=10";

const createProfileIcon = (isMine: boolean) =>
  L.divIcon({
    className: "custom-profile-marker",
    html: `
      <div class="profile-pin ${isMine ? "" : "profile-pin-other"}">
        <img src="${PROFILE_IMAGE_URL}" alt="Slot host profile" />
      </div>
    `,
    iconSize: [56, 66],
    iconAnchor: [28, 66],
    popupAnchor: [0, -66],
  });

// Automatically show all slots
function FitMarkers({ slots }: { slots: MapSlot[] }) {
  const map = useMap();

  useEffect(() => {
    if (slots.length === 0) return;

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
  }, [slots, map]);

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
            icon={createProfileIcon(slot.isMine)}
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

                <p>{slot.isMine ? "My slot" : "Other user's slot"}</p>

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

  useEffect(() => {
    async function fetchLocations() {
      try {
        const response = await fetch(
          "http://localhost:3001/slots/locations",
          { cache: "no-store" }
        );

        if (!response.ok) {
          throw new Error(`HTTP error: ${response.status}`);
        }

        const data: SlotsResponse = await response.json();

        const validSlots = data.slots.filter(
            (slot) =>
              Number.isFinite(slot.location.x) &&
              Number.isFinite(slot.location.y)
          );
        const mapSlots = validSlots.map((slot) => ({
          ...slot,
          isMine: slot.hostId === data.currentUserId,
        }));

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
  }, []);

  if (loading) return <p>Loading map...</p>;

  if (error) return <p>Error: {error}</p>;

  const defaultPosition: [number, number] = [
    32.8819,
    -6.9063,
  ];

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
          <span>Other slots</span>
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

        <LocationMarkers slots={slots} onSlotSelect={onSlotSelect} />

        <FitMarkers slots={slots} />
      </MapContainer>

      <p className="mt-2 text-sm text-gray-500">
        {slots.length} slots displayed
      </p>
    </div>
  );
}
