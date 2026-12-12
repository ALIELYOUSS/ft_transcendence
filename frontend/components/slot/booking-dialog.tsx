"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { X } from "lucide-react";
import {
  getCalendarSlots,
  joinCalendarSlot,
  leaveCalendarSlot,
} from "./calendar-api";
import { displayTime, hasSlotEnded, isPastSlot } from "./calendar-utils";
import type { CalendarEvent } from "./calendar-utils";
import { useDateLocale, useT } from "@/lib/i18n/client";
import { translateOr, tNow } from "@/lib/i18n/config";

type BookingDialogProps = {
  slotId: string;
  onClose: () => void;
  onBookingChange?: () => Promise<void>;
  presentation?: "dialog" | "card";
  onEdit?: (event: CalendarEvent) => void;
};

async function loadBookingEvent(slotId: string) {
  const { events, currentUserId } = await getCalendarSlots();
  const event = events.find((slot) => slot.id === slotId);

  if (!event) {
    throw new Error(tNow("slot.errors.selectedNotFound"));
  }

  return { event, currentUserId };
}

export function BookingDialog({
  slotId,
  onClose,
  onBookingChange,
  presentation = "dialog",
  onEdit,
}: BookingDialogProps) {
  const t = useT();
  const dateLocale = useDateLocale();
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;

    setEvent(null);
    setError(null);
    setIsLoading(true);

    loadBookingEvent(slotId)
      .then(({ event: loadedEvent, currentUserId: userId }) => {
        if (active) {
          setEvent(loadedEvent);
          setCurrentUserId(userId);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : t("slot.errors.detailsFailed")
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slotId]);

  async function handleBookingAction(join: boolean) {
    if (!event) return;

    setIsSaving(true);
    setError(null);

    try {
      const updatedEvent = join
        ? await joinCalendarSlot(slotId)
        : await leaveCalendarSlot(slotId);
      setEvent(updatedEvent);

      try {
        await onBookingChange?.();
      } catch {
        setError(t("slot.errors.refreshFailed"));
      }
    } catch (bookingError) {
      setError(
        bookingError instanceof Error
          ? bookingError.message
          : t("slot.errors.bookingFailed")
      );
    } finally {
      setIsSaving(false);
    }
  }

  const isFull = event ? event.joinedCount >= event.capacity : false;
  const isPast = event ? isPastSlot(event.date, event.start) : false;
  const hasEnded = event ? hasSlotEnded(event, new Date(now)) : false;
  const isClosed = event?.status === "CLOSED";
  const isBooked = event?.isJoined ?? false;
  const isMine = event?.user.id === currentUserId;
  const title = event?.title ?? (isLoading ? t("slot.booking.loading") : t("slot.booking.details"));
  const displayTitle =
    title.length > 30 ? `${title.trim().split(/\s+/)[0]}…` : title;

  const content = (
    <>
        <div className="mb-4 flex min-w-0 items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-[0.5625rem] font-bold uppercase tracking-wide text-[#a87300]">
              {isMine ? t("slot.booking.yours") : t("slot.booking.joinFriend")}
            </p>
            <h2
              id="join-slot-title"
              title={title}
              className="break-all text-base font-semibold"
            >
              {displayTitle}
            </h2>
          </div>
          <button
            type="button"
            aria-label={t("slot.booking.close")}
            onClick={onClose}
            disabled={isSaving}
            className="grid size-7 shrink-0 place-items-center rounded text-[#767d8d] hover:bg-[#f3f4f6] disabled:opacity-50"
          >
            <X size={16} />
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
          >
            {error}
          </p>
        )}

        {event && (
          <>
            {hasEnded ? (
              <p
                role="status"
                className="mb-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
              >
                {t("slot.booking.ended")}
              </p>
            ) : isPast ? (
              <p
                role="status"
                className="mb-3 rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800"
              >
                {t("slot.booking.started")}
              </p>
            ) : null}
            <dl className="grid min-w-0 grid-cols-[minmax(0,5rem)_minmax(0,1fr)] gap-x-3 gap-y-2 rounded-md bg-[#f8f8f6] p-3 text-xs">
              <dt className="text-[#767d8d]">{t("slot.booking.host")}</dt>
              <dd className="min-w-0 break-words font-medium">{event.user.name ?? t("slot.booking.friend")}</dd>
              <dt className="text-[#767d8d]">{t("slot.booking.purpose")}</dt>
              <dd className="min-w-0 break-words font-medium">{translateOr(t, `slot.categories.${event.category}`, event.category)}</dd>
              <dt className="text-[#767d8d]">{t("slot.booking.date")}</dt>
              <dd className="min-w-0 break-words font-medium">
                {format(new Date(`${event.date}T00:00:00`), "EEE, MMM d, yyyy", { locale: dateLocale })}
              </dd>
              <dt className="text-[#767d8d]">{t("slot.booking.time")}</dt>
              <dd className="min-w-0 break-words font-medium">
                {displayTime(event.start)} – {displayTime(event.end)}
              </dd>
              <dt className="text-[#767d8d]">{t("slot.booking.location")}</dt>
              <dd className="min-w-0 break-words font-medium">
                {event.location?.name || t("slot.booking.notSpecified")}
              </dd>
            </dl>

            <div className="mt-4 flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-md border border-[#ece5dc] px-3 py-2.5">
              <div className="min-w-0">
                <p className="text-xs font-semibold">{t("slot.booking.attendees")}</p>
                <p className="mt-0.5 break-words text-[0.625rem] text-[#767d8d]">
                  {t("slot.booking.capacityInfo")}
                </p>
              </div>
              <p className="shrink-0 text-sm font-bold">
                {event.joinedCount} / {event.capacity}
              </p>
            </div>
          </>
        )}

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-md border border-[#dfe3ed] px-3 py-2 text-xs font-medium hover:bg-[#f6f7fb] disabled:opacity-50"
          >
            {t("common.cancel")}
          </button>
          {event &&
            (isMine ? (
              presentation === "card" && !hasEnded ? (
              <button
                type="button"
                onClick={() => onEdit?.(event)}
                disabled={!onEdit || isSaving}
                className="rounded-md bg-[#efb92d] px-3 py-2 text-xs font-semibold text-[#282313] hover:bg-[#e7ad1d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("slot.booking.edit")}
              </button>
              ) : null
            ) : hasEnded ? null : isBooked ? (
              <button
                type="button"
                onClick={() => handleBookingAction(false)}
                disabled={isSaving}
                className="rounded-md border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                {isSaving ? t("slot.booking.updating") : t("slot.booking.leave")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleBookingAction(true)}
                disabled={isPast || isFull || isClosed || isSaving}
                className="rounded-md bg-[#efb92d] px-3 py-2 text-xs font-semibold text-[#282313] hover:bg-[#e7ad1d] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSaving
                  ? t("slot.booking.updating")
                  : isClosed
                    ? t("slot.booking.closed")
                    : isPast
                      ? t("slot.booking.alreadyStarted")
                    : isFull
                      ? t("slot.booking.full")
                      : t("slot.booking.join")}
              </button>
            ))}
        </div>
    </>
  );

  if (presentation === "card") {
    return (
      <section
        aria-labelledby="join-slot-title"
        className="w-full min-w-0 rounded-lg border border-[#ece5dc] bg-white p-4 text-[#252a37] shadow-sm sm:p-6"
      >
        {content}
      </section>
    );
  }

  return (
    <div
      className="fixed inset-0 z-[1300] grid place-items-center bg-black/35 p-4"
      onMouseDown={(mouseEvent) => {
        if (!isSaving && mouseEvent.target === mouseEvent.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-slot-title"
        className="w-full min-w-0 max-w-lg rounded-lg border border-[#ece5dc] bg-white p-6 text-[#252a37] shadow-xl"
      >
        {content}
      </section>
    </div>
  );
}
