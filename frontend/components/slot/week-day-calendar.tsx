import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { addDays, addWeeks, format, startOfWeek } from "date-fns";
import { AgendaCalendarView } from "./agenda-calendar-view";
import { CalendarHeader } from "./calendar-header";
import { dateKey, defaultStartTime, getAttendeeCount as countAttendees, hasSlotEnded, pad } from "./calendar-utils";
import type { CalendarEvent, CalendarView } from "./calendar-utils";
import {
  deleteCalendarSlot,
  getCalendarSlots,
  saveCalendarSlot,
} from "./calendar-api";
import { WeekCalendarView } from "./week-calendar-view";
import { SlotDialog } from "./slot-dialog";
import { BookingDialog } from "./booking-dialog";
import type { FormEventHandler } from "react";
import { useDateLocale, useT } from "@/lib/i18n/client";

const EMPTY_USER_ID = "";

export function WeekDayCalendar() {
  const t = useT();
  const dateLocale = useDateLocale();
  const searchParams = useSearchParams();
  const requestedSlotId = searchParams.get("slotId");
  const [selectedDate, setSelectedDate] = useState(() => new Date());
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [currentUserId, setCurrentUserId] = useState(EMPTY_USER_ID);
  const [view, setView] = useState<CalendarView>("week");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [slotDraft, setSlotDraft] = useState<CalendarEvent | null>(null);
  const [bookingEvent, setBookingEvent] = useState<CalendarEvent | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [now, setNow] = useState(() => Date.now());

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

  useEffect(() => {
    let active = true;
  
    getCalendarSlots()
      .then((result) => {
        if (!active) return;
      
        setCurrentUserId(result.currentUserId);
        setEvents(result.events);
      
        if (requestedSlotId) {
          const requestedEvent = result.events.find(
            (event) => event.id === requestedSlotId
          );
        
          if (requestedEvent) {
            if (requestedEvent.user.id === result.currentUserId) {
              setSlotDraft({ ...requestedEvent });
            } else {
              setBookingEvent(requestedEvent);
            }
          } else {
            setError(t("slot.errors.requestedNotFound"));
          }
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : t("slot.errors.loadFailed")
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    
    return () => {
      active = false;
    };
  }, [requestedSlotId]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const weekStart = startOfWeek(selectedDate);
  const days = Array.from({ length: 7 }, (_, index) => addDays(weekStart, index));
  const periodLabel = `${format(days[0], "MMM d", { locale: dateLocale })} – ${format(days[6], "MMM d, yyyy", { locale: dateLocale })}`;
  const attendeeCount = (event: CalendarEvent) => countAttendees(event);
  const currentTime = new Date(now);
  const expiredEvents = events.filter((event) => hasSlotEnded(event, currentTime));
  const visibleEvents = events.filter((event) => !hasSlotEnded(event, currentTime));

  function openNewSlot() {
    setError(null);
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
      setError(saveError instanceof Error ? saveError.message : t("slot.errors.saveFailed"));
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
      setError(deleteError instanceof Error ? deleteError.message : t("slot.errors.deleteFailed"));
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      {error && !slotDraft && <p role="alert" className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      {isLoading && <p role="status" className="mb-3 text-xs text-[#767d8d]">{t("slot.calendar.loading")}</p>}
      <CalendarHeader
        selectedDate={selectedDate}
        periodLabel={periodLabel}
        view={view}
        onToday={() => setSelectedDate(new Date())}
        onShift={(amount) => setSelectedDate((current) => addWeeks(current, amount))}
        onViewChange={setView}
        onCreateSlot={openNewSlot}
      />
      {expiredEvents.length > 0 && (
        <p role="status" className="mb-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          The time has passed for {expiredEvents.length} slot
          {expiredEvents.length === 1 ? "" : "s"}. They are no longer available.
        </p>
      )}
      {view === "week" ? (
        <WeekCalendarView
          days={days}
          events={visibleEvents}
          currentUserId={currentUserId}
          getAttendeeCount={attendeeCount}
          onEventSelect={handleEventSelect}
        />
      ) : (
        <AgendaCalendarView
          days={days}
          events={visibleEvents}
          currentUserId={currentUserId}
          getAttendeeCount={attendeeCount}
          onEventSelect={handleEventSelect}
        />
      )}
      {bookingEvent && (
        <BookingDialog
          slotId={bookingEvent.id}
          onClose={() => setBookingEvent(null)}
          onBookingChange={async () => {
            await refreshSlots();
          }}
        />
      )}
      {slotDraft && (
        <SlotDialog
          draft={slotDraft}
          isEditing={Boolean(slotDraft.id)}
          isSaving={isSaving}
          onDraftChange={setSlotDraft}
          error={error}
          onClose={() => {
            setSlotDraft(null);
            setError(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </>
  );
}