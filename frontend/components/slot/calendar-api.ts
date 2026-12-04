import { apiFetch } from "../../lib/api";
import { hasSlotEnded } from "./calendar-utils";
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

const userFacingApiErrors: Record<string, string> = {
  "slot is closed": "This slot is no longer accepting bookings.",
  "slot has already started": "This slot has already started, so it can no longer be joined.",
  "slot has ended": "This slot has ended and is no longer available.",
  "slot is full": "This slot is full.",
  "slot not found": "This slot is no longer available.",
  "the host cannot leave their own slot":
    "Hosts cannot leave their own slot. You can edit or delete it instead.",
  "slot is being updated; please try again":
    "This slot is being updated. Please try again in a moment.",
  "endat must be after startat": "The end time must be after the start time.",
};

function getServerMessage(payload: unknown): string | undefined {
  if (typeof payload !== "object" || payload === null || !("message" in payload)) {
    return undefined;
  }

  const { message } = payload;
  if (typeof message === "string") return message;
  if (
    Array.isArray(message) &&
    message.every((item): item is string => typeof item === "string")
  ) {
    return message.join(". ");
  }
  return undefined;
}

async function getApiError(response: Response, fallback: string): Promise<Error> {
  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return new Error(fallback);
  }

  const serverMessage = getServerMessage(payload);
  if (!serverMessage) return new Error(fallback);

  return new Error(
    userFacingApiErrors[serverMessage.toLowerCase()] ?? fallback,
  );
}

async function requestSlots() {
  const response = await fetch(`${apiBaseUrl}/slots`, { cache: "no-store" });

  if (!response.ok) {
    throw await getApiError(response, "We could not load the slots. Please try again.");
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
    events: data.slots.map(toCalendarEvent).filter((event) => !hasSlotEnded(event)),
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
    throw await getApiError(
      response,
      isEditing
        ? "We could not save your changes. Please try again."
        : "We could not create the slot. Please try again.",
    );
  }
}

export async function deleteCalendarSlot(id: string): Promise<void> {
  const response = await fetch(`${apiBaseUrl}/slots/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw await getApiError(response, "We could not delete the slot. Please try again.");
  }
}

async function updateSlotParticipation(
  id: string,
  action: "join" | "leave",
): Promise<CalendarEvent> {
  const response = await apiFetch(
    `/slots/${encodeURIComponent(id)}/${action}`,
    { method: "POST" },
  );

  if (!response.ok) {
    throw await getApiError(
      response,
      action === "join"
        ? "We could not join this slot. Please try again."
        : "We could not leave this slot. Please try again.",
    );
  }

  return toCalendarEvent((await response.json()) as ApiSlot);
}

export async function joinCalendarSlot(id: string): Promise<CalendarEvent> {
  return updateSlotParticipation(id, "join");
}

export async function leaveCalendarSlot(id: string): Promise<CalendarEvent> {
  return updateSlotParticipation(id, "leave");
}
