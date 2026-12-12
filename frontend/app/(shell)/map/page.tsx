"use client";

import { useState } from "react";
import type { FormEventHandler } from "react";
import Map from "@/components/map/Map";
import type { MapSlot } from "@/components/map/Map";
import { BookingDialog } from "@/components/slot/booking-dialog";
import { SlotDialog } from "@/components/slot/slot-dialog";
import {
  deleteCalendarSlot,
  saveCalendarSlot,
} from "@/components/slot/calendar-api";
import type { CalendarEvent } from "@/components/slot/calendar-utils";
import { useT } from "@/lib/i18n/client";

export default function MapPage() {
  const t = useT();
  const [selectedSlot, setSelectedSlot] = useState<MapSlot | null>(null);
  const [slotDraft, setSlotDraft] = useState<CalendarEvent | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const handleSave: FormEventHandler<HTMLFormElement> = async (formEvent) => {
    formEvent.preventDefault();
    if (!slotDraft) return;

    setIsSaving(true);
    setEditError(null);
    try {
      await saveCalendarSlot(slotDraft, slotDraft.user.id, true);
      setSlotDraft(null);
      setSelectedSlot(null);
    } catch (saveError) {
      setEditError(
        saveError instanceof Error ? saveError.message : t("slot.errors.saveFailed")
      );
    } finally {
      setIsSaving(false);
    }
  };

  async function handleDelete() {
    if (!slotDraft) return;

    setIsSaving(true);
    setEditError(null);
    try {
      await deleteCalendarSlot(slotDraft.id);
      setSlotDraft(null);
      setSelectedSlot(null);
    } catch (deleteError) {
      setEditError(
        deleteError instanceof Error
          ? deleteError.message
          : t("slot.errors.deleteFailed")
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col gap-4 lg:flex-row">
        <aside className="relative z-[1100] rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner lg:w-1/4">
          <div className="min-h-32 rounded-[20px] border border-[#ece5dc] bg-white p-2">
            {selectedSlot && (
              <BookingDialog
                slotId={selectedSlot.id}
                onClose={() => setSelectedSlot(null)}
                presentation="card"
                onEdit={(event) => {
                  setEditError(null);
                  setSlotDraft(event);
                }}
              />
            )}
          </div>
        </aside>
        <section className="relative z-0 flex min-w-0 flex-1 flex-col rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
          <div className="flex flex-1 flex-col rounded-[20px] border border-[#ece5dc] bg-white p-2">
            <Map onSlotSelect={setSelectedSlot} />
          </div>
        </section>
      </div>
      {slotDraft && (
        <SlotDialog
          draft={slotDraft}
          isEditing={true}
          isSaving={isSaving}
          onDraftChange={setSlotDraft}
          error={editError}
          onClose={() => {
            setSlotDraft(null);
            setEditError(null);
          }}
          onSave={handleSave}
          onDelete={handleDelete}
        />
      )}
    </div>
  );
}
