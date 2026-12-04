import { apiFetch } from "../../lib/api";
import type { CalendarEvent, Place } from "./calendar-utils";

type ApiSlot = {
  id: string;
  title: string;
  location: Place | null;
  category: string;
  startAt: string;
  endAt: string;
  capacityTarget: number;
  attendeeCount: number;
  status?: "OPEN" | "FULL" | "CLOSED";
  isJoined?: boolean;
  host: {
    id: string;
    name?: string | null;
    username?: string | null;
  };
};

type SlotsResponse = {
  currentUserId: string;
  slots: ApiSlot[];
};

const apiBaseUrl = (process.env.NEXT_PUBLIC_API_URL ?? "/api").replace(/\/+$/, "");

async function requestSlots() {
  const response = await fetch(`${apiBaseUrl}/slots`, { cache: "no-store" });

  if (!response.ok) {
    throw new Error(`Backend request failed (${response.status} ${response.statusText})`);
  }

  return response.json() as Promise<SlotsResponse>;
}

function toCalendarEvent(slot: ApiSlot): CalendarEvent {
  const start = new Date(slot.startAt);
  const end = new Date(slot.endAt);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    throw new Error(`Slot "${slot.id}" has an invalid start or end date`);
  }

  const toTime = (date: Date) => `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;

  return {
    id: slot.id,
    title: slot.title,
    date: `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`,
    start: toTime(start),
    end: toTime(end),
    location: slot.location,
    category: slot.category,
    capacity: slot.capacityTarget,
    joinedCount: slot.attendeeCount,
    status: slot.status,
    isJoined: slot.isJoined,
    user: {
      id: slot.host.id,
      name: slot.host.name ?? slot.host.username ?? undefined,
    },
  };
}

export async function getCalendarSlots(): Promise<{ currentUserId: string; events: CalendarEvent[] }> {
  const data = await requestSlots();

  if (!data || typeof data.currentUserId !== "string" || !Array.isArray(data.slots)) {
    throw new Error("The slots response must include currentUserId and a slots array");
  }

  return {
    currentUserId: data.currentUserId,
    events: data.slots.map(toCalendarEvent),
  };
}

export async function saveCalendarSlot(
  event: CalendarEvent,
  currentUserId: string,
  isEditing: boolean,
): Promise<void> {
  if (!event.location) {
    throw new Error("Select a location before saving the slot");
  }

  const response = await fetch(
    isEditing ? `${apiBaseUrl}/slots/${encodeURIComponent(event.id)}` : `${apiBaseUrl}/slots`,
    {
      method: isEditing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: event.title,
        location: event.location,
        category: event.category,
        capacityTarget: event.capacity,
        startAt: new Date(`${event.date}T${event.start}:00`).toISOString(),
        endAt: new Date(`${event.date}T${event.end}:00`).toISOString(),
        hostId: currentUserId,
      }),
    },
  );

  if (!response.ok) {
    throw new Error(`Slot request failed (${response.status} ${response.statusText})`);
  }
}

export async function deleteCalendarSlot(id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/slots/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw new Error(`Delete request failed (${response.status} ${response.statusText})`);
  }
}

export async function joinCalendarSlot(id: string): Promise<void> {
  const response = await apiFetch(`/slots/${encodeURIComponent(id)}/join`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`Could not join slot (${response.status} ${response.statusText})`);
  }
}

export async function leaveCalendarSlot(id: string): Promise<void> {
  const response = await apiFetch(`/slots/${encodeURIComponent(id)}/leave`, {
    method: "POST",
  });

  if (!response.ok) {
    throw new Error(`Could not leave slot (${response.status} ${response.statusText})`);
  }
}
