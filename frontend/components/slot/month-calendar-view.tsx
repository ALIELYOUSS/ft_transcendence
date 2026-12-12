"use client";

import { eachDayOfInterval, endOfMonth, endOfWeek, format, isSameMonth, isToday, startOfMonth, startOfWeek } from "date-fns";
import { dateKey, displayTime, findEventColor } from "./calendar-utils";
import type { CalendarEvent } from "./calendar-utils";

type MonthCalendarViewProps = {
  selectedDate: Date;
  events: CalendarEvent[];
  currentUserId: string;
  onEventSelect: (event: CalendarEvent) => void;
};

import { useDateLocale, useT } from "@/lib/i18n/client";

export function MonthCalendarView({ selectedDate, events, currentUserId, onEventSelect }: MonthCalendarViewProps) {
  const t = useT();
  const dateLocale = useDateLocale();
  const visibleStart = startOfWeek(startOfMonth(selectedDate));
  const visibleEnd = endOfWeek(endOfMonth(selectedDate));
  const days = eachDayOfInterval({ start: visibleStart, end: visibleEnd });

  return (
    <div className="p-3 sm:p-5">
      <div className="overflow-hidden rounded-lg border border-[#e8ebf2]">
        <div className="grid grid-cols-7 border-b border-[#e8ebf2] bg-[#f7f8fc]">
          {days.slice(0, 7).map((day) => (
            <div key={format(day, "EEEE")} className="py-2 text-center text-[0.5625rem] font-bold uppercase tracking-wide text-[#82899a]">
              {format(day, "EEE", { locale: dateLocale })}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const dayKey = dateKey(day);
            const dayEvents = events.filter((event) => event.date === dayKey);
            return (
              <div key={dayKey} className={`min-h-24 border-b border-r border-[#e8ebf2] p-1.5 sm:min-h-28 sm:p-2 ${isSameMonth(day, selectedDate) ? "bg-white" : "bg-[#fafbfc] text-[#a6acb9]"} ${isToday(day) ? "bg-[#fffaf0]" : ""}`}>
                <span className={`mb-1 grid size-6 place-items-center rounded-full text-[0.625rem] font-semibold ${isToday(day) ? "bg-[#efb92d] text-[#282313]" : ""}`}>
                  {format(day, "d")}
                </span>
                <div className="space-y-1">
                  {dayEvents.slice(0, 3).map((event) => {
                    const isMine = event.user.id === currentUserId;
                    const color = findEventColor(event, currentUserId);
                    return (
                      <button
                        key={event.id}
                        type="button"
                        disabled={!isMine}
                        onClick={() => onEventSelect(event)}
                        className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[0.5625rem] font-semibold ${color.event} ${isMine ? "cursor-pointer" : "cursor-default"}`}
                        title={`${displayTime(event.start)} ${event.title}`}
                      >
                        {displayTime(event.start)} {event.title}
                      </button>
                    );
                  })}
                  {dayEvents.length > 3 && <span className="block px-1 text-[0.5625rem] text-[#737c90]">+{dayEvents.length - 3} more</span>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-1 pt-3 text-[0.625rem] font-medium text-[#687187]">
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#efb92d]" />{t("slot.calendar.legendMine")}</span>
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#293044]" />{t("slot.calendar.legendFriends")}</span>
      </div>
    </div>
  );
}
