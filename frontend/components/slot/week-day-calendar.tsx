"use client";

import { addDays, addWeeks, format, startOfWeek } from "date-fns";
import { useEffect, useState } from "react";
import { AgendaCalendarView } from "./agenda-calendar-view";
import { CalendarHeader } from "./calendar-header";
import { dateKey, defaultStartTime, getAttendeeCount as countAttendees, pad } from "./calendar-utils";
import type { CalendarEvent, CalendarView } from "./calendar-utils";
import {
  deleteCalendarSlot,
  getCalendarSlots,
  joinCalendarSlot,
  leaveCalendarSlot,
  saveCalendarSlot,
} from "./calendar-api";
import { WeekCalendarView } from "./week-calendar-view";
import { SlotDialog } from "./slot-dialog";
import { BookingDialog } from "./booking-dialog";
import type { FormEventHandler } from "react";

const EMPTY_USER_ID = "";

export function WeekDayCalendar() {
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [currentUserId, setCurrentUserId] = useState(EMPTY_USER_ID);
  const [view, setView] = useState<CalendarView>("week");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slotDraft, setSlotDraft] = useState<CalendarEvent | null>(null);
  const [bookingEvent, setBookingEvent] = useState<CalendarEvent | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isBooking, setIsBooking] = useState(false);

  async function refreshSlots() {
    const result = await getCalendarSlots();
    setCurrentUserId(result.currentUserId);
    setEvents(result.events);
    return result.events;
  }

  function handleEventSelect(event: CalendarEvent) {
    setError(null);
    if (event.user.id === currentUserId) {
      setSlotDraft({ ...event });
      return;
    }

    setBookingEvent(event);
  }

  async function handleBookingAction(join: boolean) {
    if (!bookingEvent) return;

    setIsBooking(true);
    setError(null);
    try {
      if (join) {
        await joinCalendarSlot(bookingEvent.id);
      } else {
        await leaveCalendarSlot(bookingEvent.id);
      }

      const refreshedEvents = await refreshSlots();
      const updatedBooking = refreshedEvents.find(
        (event) => event.id === bookingEvent.id,
      );
      if (updatedBooking) setBookingEvent(updatedBooking);
    } catch (bookingError) {
      setError(
        bookingError instanceof Error
          ? bookingError.message
          : "Could not update slot booking",
      );
    } finally {
      setIsBooking(false);
    }
  }

  useEffect(() => {
    let active = true;
    getCalendarSlots()
      .then((result) => {
        if (!active) return;
        setCurrentUserId(result.currentUserId);
        setEvents(result.events);
      })
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not load slots");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const weekStart = startOfWeek(selectedDate);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const periodLabel = `${format(days[0], "MMM d")} – ${format(days[6], "MMM d, yyyy")}`;
  const attendeeCount = (event: CalendarEvent) => countAttendees(event);

  function openNewSlot() {
    const today = new Date();
    let start = defaultStartTime(today);
    let date = today;
    if (!start || start > "22:30") {
      date = addDays(today, 1);
      start = defaultStartTime(date) ?? "10:00";
    }

    const [hour, minute] = start.split(":").map(Number);
    const end = `${pad(hour + 1)}:${pad(minute)}`;
    setSlotDraft({
      id: "",
      title: "",
      date: dateKey(date),
      start,
      end,
      location: null,
      category: "Social",
      capacity: 1,
      joinedCount: 0,
      user: { id: currentUserId, name: "demo-user" },
    });
  }

  const handleSave: FormEventHandler<HTMLFormElement> = async (formEvent) => {
    formEvent.preventDefault();
    if (!slotDraft) return;

    setIsSaving(true);
    setError(null);
    try {
      await saveCalendarSlot(slotDraft, currentUserId, Boolean(slotDraft.id));
      await refreshSlots();
      setSlotDraft(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Could not save slot");
    } finally {
      setIsSaving(false);
    }
  };

  async function handleDelete() {
    if (!slotDraft?.id) return;

    setIsSaving(true);
    setError(null);
    try {
      await deleteCalendarSlot(slotDraft.id);
      await refreshSlots();
      setSlotDraft(null);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Could not delete slot");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      {error && <p role="alert" className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {isLoading && <p role="status" className="mb-3 text-xs text-[#767d8d]">Loading slots...</p>}
      <CalendarHeader
        selectedDate={selectedDate}
        periodLabel={periodLabel}
        view={view}
        onToday={() => setSelectedDate(new Date())}
        onShift={(amount) => setSelectedDate((current) => addWeeks(current, amount))}
        onViewChange={setView}
        onCreateSlot={openNewSlot}
      />
      {view === "week" ? (
        <WeekCalendarView
          days={days}
          events={events}
          currentUserId={currentUserId}
          getAttendeeCount={attendeeCount}
          onEventSelect={handleEventSelect}
        />
      ) : (
        <AgendaCalendarView
          days={days}
          events={events}
          currentUserId={currentUserId}
          getAttendeeCount={attendeeCount}
          onEventSelect={handleEventSelect}
        />
      )}
      {bookingEvent && (
        <BookingDialog
          event={bookingEvent}
          attendeeCount={attendeeCount(bookingEvent)}
          isBooked={bookingEvent.isJoined ?? false}
          isSaving={isBooking}
          error={error}
          onClose={() => setBookingEvent(null)}
          onJoin={() => handleBookingAction(true)}
          onLeave={() => handleBookingAction(false)}
        />
      )}
      {slotDraft && (
        <SlotDialog
          draft={slotDraft}
          isEditing={Boolean(slotDraft.id)}
          isSaving={isSaving}
          onDraftChange={setSlotDraft}
          onClose={() => setSlotDraft(null)}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </>
  );
}