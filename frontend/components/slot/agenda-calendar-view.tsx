"use client";

import { format } from "date-fns";
import { dateKey, displayTime, findEventColor, isPastSlot } from "./calendar-utils";
import type { CalendarEvent } from "./calendar-utils";
import { useDateLocale, useT } from "@/lib/i18n/client";

type AgendaCalendarViewProps = {
  days: Date[];
  events: CalendarEvent[];
  currentUserId: string;
  getAttendeeCount: (event: CalendarEvent) => number;
  onEventSelect: (event: CalendarEvent) => void;
};

export function AgendaCalendarView({ days, events, currentUserId, getAttendeeCount, onEventSelect }: AgendaCalendarViewProps) {
  const t = useT();
  const dateLocale = useDateLocale();
  return (
    <div className="divide-y divide-[#edf0f5]">
      {days.map((day) => {
        const dayKey = dateKey(day);
        const dayEvents = events.filter((event) => event.date === dayKey).sort((a, b) => a.start.localeCompare(b.start));
        return (
          <div key={dayKey} className="grid gap-2 px-3 py-3 sm:grid-cols-[130px_1fr]">
            <strong className="text-xs">{format(day, "EEEE, MMM d", { locale: dateLocale })}</strong>
            <div className="space-y-1">
              {dayEvents.map((event) => {
                const color = findEventColor(event, currentUserId);
                const isMine = event.user.id === currentUserId;
                const hasStarted = isPastSlot(event.date, event.start);
                return (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => onEventSelect(event)}
                    aria-label={t(hasStarted ? "slot.calendar.eventLabelStarted" : "slot.calendar.eventLabel", { title: event.title, start: displayTime(event.start), end: displayTime(event.end) })}
                    className={`flex w-full cursor-pointer items-center gap-3 rounded border px-2 py-1.5 text-left hover:brightness-95 ${color.event}`}
                  >
                    <span className="text-[0.625rem]">{displayTime(event.start)} - {displayTime(event.end)}</span>
                    <span className="truncate text-xs font-semibold">{event.title}</span>
                    {hasStarted && (
                      <span className="shrink-0 rounded bg-black/10 px-1.5 py-0.5 text-[0.5625rem] font-semibold">
                        Started · joining unavailable
                      </span>
                    )}
                    <span className="text-[0.625rem]">{isMine ? "You" : event.user.name ?? "Friend"} · {event.category} · {getAttendeeCount(event)}/{event.capacity}</span>
                    <span className="ml-auto hidden truncate text-[0.625rem] opacity-70 sm:block">{event.location?.name}</span>
                  </button>
                );
              })}
              {dayEvents.length === 0 && (
                <p className="text-[0.6875rem] text-[#82899a]">{t("slot.calendar.noSlots")}</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}