import { apiFetch } from "../../lib/api";
import { tNow } from "@/lib/i18n/config";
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

// Server message -> translation key (locales/*.json, slot.errors).
const userFacingApiErrors: Record<string, string> = {
  "slot is closed": "slot.errors.closed",
  "slot has already started": "slot.errors.started",
  "slot has ended": "slot.errors.ended",
  "slot is full": "slot.errors.full",
  "slot not found": "slot.errors.notFound",
  "the host cannot leave their own slot":
    "slot.errors.hostCannotLeave",
  "slot is being updated; please try again":
    "slot.errors.busy",
  "endat must be after startat": "slot.errors.endBeforeStart",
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
    userFacingApiErrors[serverMessage.toLowerCase()]
      ? tNow(userFacingApiErrors[serverMessage.toLowerCase()])
      : fallback,
  );
}

async function requestSlots() {
  const response = await apiFetch("/slots", { cache: "no-store" });

  if (!response.ok) {
    throw await getApiError(response, tNow("slot.errors.loadFailed"));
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
    throw new Error(tNow("slot.errors.locationRequired"));
  }

  const response = await apiFetch(
    isEditing ? `/slots/${encodeURIComponent(event.id)}` : "/slots",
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
        ? tNow("slot.errors.saveFailed")
        : tNow("slot.errors.createFailed"),
    );
  }
}

export async function deleteCalendarSlot(id: string): Promise<void> {
  const response = await apiFetch(`/slots/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    throw await getApiError(response, tNow("slot.errors.deleteFailed"));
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
        ? tNow("slot.errors.joinFailed")
        : tNow("slot.errors.leaveFailed"),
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
