"use client";

import { format } from "date-fns";
import { useEffect, useRef } from "react";
import {
  dateKey,
  displayTime,
  FIRST_HOUR,
  findEventColor,
  HALF_HOUR_MINUTES,
  HOUR_HEIGHT,
  LAST_HOUR,
  pad,
} from "./calendar-utils";
import type { CalendarEvent } from "./calendar-utils";
import { useDateLocale, useT } from "@/lib/i18n/client";

type WeekCalendarViewProps = {
  days: Date[];
  events: CalendarEvent[];
  currentUserId: string;
  getAttendeeCount: (event: CalendarEvent) => number;
  onEventSelect: (event: CalendarEvent) => void;
};

type PositionedEvent = {
  event: CalendarEvent;
  lane: number;
  laneCount: number;
};

function positionOverlappingEvents(events: CalendarEvent[]): PositionedEvent[] {
  const timedEvents = events
    .map((event) => {
      const [startHour, startMinute] = event.start.split(":").map(Number);
      const [endHour, endMinute] = event.end.split(":").map(Number);
      return {
        event,
        start: startHour * 60 + startMinute,
        end: endHour * 60 + endMinute,
      };
    })
    .sort((first, second) =>
      first.start - second.start ||
      first.end - second.end ||
      first.event.id.localeCompare(second.event.id),
    );
  const positioned: PositionedEvent[] = [];

  for (let index = 0; index < timedEvents.length;) {
    const cluster = [timedEvents[index]];
    let clusterEnd = timedEvents[index].end;
    index += 1;

    while (index < timedEvents.length && timedEvents[index].start < clusterEnd) {
      cluster.push(timedEvents[index]);
      clusterEnd = Math.max(clusterEnd, timedEvents[index].end);
      index += 1;
    }

    const laneEnds: number[] = [];
    const assignments = cluster.map((timedEvent) => {
      let lane = laneEnds.findIndex((end) => end <= timedEvent.start);
      if (lane === -1) lane = laneEnds.length;
      laneEnds[lane] = timedEvent.end;
      return { event: timedEvent.event, lane };
    });

    positioned.push(
      ...assignments.map(({ event, lane }) => ({
        event,
        lane,
        laneCount: laneEnds.length,
      })),
    );
  }

  return positioned;
}

export function WeekCalendarView({ days, events, currentUserId, getAttendeeCount, onEventSelect }: WeekCalendarViewProps) {
  const t = useT();
  const dateLocale = useDateLocale();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const hours = Array.from({ length: LAST_HOUR - FIRST_HOUR }, (_, index) => FIRST_HOUR + index);
  const halfHourSlots = Array.from({ length: hours.length * 2 }, (_, index) => {
    const minutes = FIRST_HOUR * 60 + index * HALF_HOUR_MINUTES;
    return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
  });

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const desiredTop = (15 - FIRST_HOUR) * HOUR_HEIGHT - 44;
    container.scrollTop = Math.min(desiredTop, container.scrollHeight - container.clientHeight);
  }, []);

  return (
    <div className="mx-auto w-full max-w-6xl px-3 py-3 sm:px-5">
      <div ref={scrollContainerRef} tabIndex={0} aria-label={t("slot.calendar.grid")} className="max-h-[min(70vh,860px)] overflow-auto rounded-xl border border-[#e4e7ef] bg-white shadow-[0_6px_22px_rgba(37,42,55,0.06)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#efb92d]">
      <div className="min-w-[760px]">
        <div className="sticky top-0 z-30 grid grid-cols-[58px_repeat(7,minmax(0,1fr))] border-b border-[#e5e8f0] bg-[#f5f6fb] shadow-[0_2px_5px_rgba(37,42,55,0.06)]">
          <div className="bg-[#f5f6fb]" />
          {days.map((day) => {
            const isToday = dateKey(day) === dateKey(new Date());
            return (
              <div key={dateKey(day)} className={`border-l border-[#e5e8f0] py-2 text-center ${isToday ? "bg-[#fff2cc]" : "bg-[#f5f6fb]"}`}>
                <div className="text-[0.5625rem] font-bold uppercase text-[#667087]">{format(day, "EEE", { locale: dateLocale })}</div>
                <div className={`mx-auto mt-1 grid size-7 place-items-center rounded-full text-xs font-bold ${isToday ? "bg-[#efb92d] text-[#282313]" : "text-[#343b4b]"}`}>{format(day, "dd")}</div>
              </div>
            );
          })}
        </div>
        <div className="grid grid-cols-[58px_repeat(7,minmax(0,1fr))]">
          <div>
            {hours.map((hour) => (
              <div key={hour} style={{ height: HOUR_HEIGHT }} className="relative border-b border-[#edf0f5] pr-2 text-right text-[0.5625rem] text-[#82899a]">
                <span className={`absolute right-2 ${hour === FIRST_HOUR ? "top-0" : "-top-1.5"}`}>{displayTime(`${pad(hour)}:00`)}</span>
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => {
            const dayKey = dateKey(day);
            const isToday = dayKey === dateKey(new Date());
            return (
              <div key={dayKey} style={{ height: hours.length * HOUR_HEIGHT }} className={`relative border-l border-[#edf0f5] ${isToday ? "bg-[#fffaf0]" : dayIndex % 2 === 0 ? "bg-white" : "bg-[#fbfcff]"}`}>
                {halfHourSlots.map((time) => (
                  <div
                    key={time}
                    aria-hidden="true"
                    style={{ height: HOUR_HEIGHT / 2 }}
                    className={`border-b ${time.endsWith(":00") ? "border-[#e5e8ef]" : "border-[#f1f2f5]"}`}
                  />
                ))}
                {positionOverlappingEvents(events.filter((event) => event.date === dayKey)).map(({ event, lane, laneCount }) => {
                  const [startHour, startMinute] = event.start.split(":").map(Number);
                  const [endHour, endMinute] = event.end.split(":").map(Number);
                  const top = ((startHour + startMinute / 60) - FIRST_HOUR) * HOUR_HEIGHT;
                  const height = Math.max(34, ((endHour + endMinute / 60) - (startHour + startMinute / 60)) * HOUR_HEIGHT - 3);
                  const isCompact = height < 56;
                  const color = findEventColor(event, currentUserId);
                  const isMine = event.user.id === currentUserId;
                  const details = (
                    <div className="min-w-0">
                      <div className="flex items-start justify-between gap-1">
                        <span className="min-w-0 truncate text-[0.625rem] font-bold leading-tight">{event.title}</span>
                        <span className="shrink-0 rounded bg-black/10 px-1 text-[0.5rem] font-bold leading-4">{getAttendeeCount(event)}/{event.capacity}</span>
                      </div>
                      <span className="mt-0.5 block truncate text-[0.5625rem] leading-tight">{displayTime(event.start)} - {displayTime(event.end)}</span>
                      {!isCompact && <span className="mt-1 block truncate text-[0.5rem] leading-tight opacity-80">{event.location?.name ?? event.category}</span>}
                      {!isCompact && <span className="mt-0.5 block truncate text-[0.5rem] leading-tight opacity-75">Host: {isMine ? "You" : event.user.name ?? "Friend"}</span>}
                    </div>
                  );
                  return (
                    <button
                      key={event.id}
                      type="button"
                      onClick={() => onEventSelect(event)}
                      aria-label={t("slot.calendar.eventLabel", { title: event.title, start: displayTime(event.start), end: displayTime(event.end) })}
                      title={`${event.title} · ${displayTime(event.start)} - ${displayTime(event.end)}`}
                      style={{
                        top,
                        height,
                        left: `calc(${(100 * lane) / laneCount}% + 4px)`,
                        right: `calc(${(100 * (laneCount - lane - 1)) / laneCount}% + 4px)`,
                      }}
                      className={`absolute z-10 overflow-hidden rounded-lg border py-1.5 pl-2.5 pr-1.5 text-left shadow-[0_2px_8px_rgba(37,42,55,0.12)] transition duration-150 ${color.event} cursor-pointer hover:-translate-y-px hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#293044]`}
                    >
                      <span aria-hidden="true" className={`absolute bottom-2 left-0 top-2 w-0.5 rounded-r ${isMine ? "bg-[#9b6500]" : "bg-[#aeb9d6]"}`} />
                      {details}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    </div>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-2 pt-3 text-[0.625rem] font-medium text-[#687187]">
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#efb92d]" />{t("slot.calendar.legendYou")}</span>
        <span className="flex items-center gap-1.5"><i className="size-2 rounded-full bg-[#293044]" />{t("slot.calendar.legendFriends")}</span>
      </div>
    </div>
  );
}