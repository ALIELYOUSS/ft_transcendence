
"use client";

import { useEffect, useState } from "react";
import type { FormEventHandler } from "react";
import { Trash2, X } from "lucide-react";
import { dateKey, HALF_HOUR_MINUTES, meetingCategories } from "./calendar-utils";
import type { CalendarEvent, Place } from "./calendar-utils";
import { useT } from "@/lib/i18n/client";
import { translateOr } from "@/lib/i18n/config";

type SlotDialogProps = {
  draft: CalendarEvent;
  isEditing: boolean;
  onDraftChange: (draft: CalendarEvent) => void;
  onClose: () => void;
  onSave: FormEventHandler<HTMLFormElement>;
  onDelete: () => void;
  isSaving: boolean;
  error?: string | null;
};

export function SlotDialog({ draft, isEditing, onDraftChange, onClose, onSave, onDelete, isSaving, error }: SlotDialogProps) {
  const t = useT();
  const [query, setQuery] = useState(draft.location?.name ?? "");
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [selectedLocationName, setSelectedLocationName] = useState(draft.location?.name ?? "");
  const isQueryTooShort = query.trim().length < 2;
  const visibleSuggestions = isQueryTooShort ? [] : suggestions;

  useEffect(() => {
    if (isQueryTooShort || query.trim() === selectedLocationName) {
      setSuggestions([]);
      return;
    }

    const controller = new AbortController();

    const timeout = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, limit: "6" });

        const response = await fetch(
          `https://photon.komoot.io/api/?${params}`,
          { signal: controller.signal }
        );

        if (!response.ok) throw new Error(t("slot.dialog.placeFailed"));

        const data: { features: Array<{ geometry: { coordinates: [number, number] }; properties: { name?: string; city?: string; country?: string } }> } = await response.json();

        setSuggestions(
          data.features.map((feature) => {
            const [x, y] = feature.geometry.coordinates;
            const properties = feature.properties;

            return {
              name: [properties.name, properties.city, properties.country]
                .filter((value): value is string => Boolean(value))
                .filter((value: string, index: number, array: string[]) =>
                  array.indexOf(value) === index
                )
                .join(", "),
              x,
              y,
            };
          })
        );
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setSuggestions([]);
        }
      }
    }, 300);

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [query, isQueryTooShort, selectedLocationName]);

  useEffect(() => {
    const locationName = draft.location?.name ?? "";
    setQuery(locationName);
    setSelectedLocationName(locationName);
  }, [draft.location]);

  return (
    <div className="fixed inset-0 z-[1200] grid place-items-center bg-black/35 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <form role="dialog" aria-modal="true" aria-labelledby="slot-dialog-title" onSubmit={onSave} className="w-full max-w-sm rounded-lg bg-white p-5 shadow-xl">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h2 id="slot-dialog-title" className="text-base font-semibold">{isEditing ? t("slot.booking.edit") : t("slot.dialog.new")}</h2>
            <p className="text-xs text-[#767d8d]">{t("slot.dialog.subtitle")}</p>
          </div>
          <button type="button" aria-label={t("common.close")} onClick={onClose} className="text-[#767d8d]"><X size={17} /></button>
        </div>
        {error && (
          <p role="alert" className="mb-3 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </p>
        )}
        <div className="space-y-3">
          <label className="block text-xs font-semibold">{t("slot.dialog.title")}<input required maxLength={70} value={draft.title} onChange={(event) => onDraftChange({ ...draft, title: event.target.value })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal outline-none focus:border-[#efb92d]" /></label>

          {/* Location autocomplete */}
          <div className="relative">
            <label htmlFor="slot-location" className="block text-xs font-semibold">{t("slot.booking.location")}</label>
            <input
              id="slot-location"
              maxLength={80}
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setSelectedLocationName("");
                setSuggestions([]);
                onDraftChange({ ...draft, location: null });
              }}
              placeholder={t("slot.dialog.placePlaceholder")}
              autoComplete="off"
              className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal outline-none focus:border-[#efb92d]"
            />

            {visibleSuggestions.length > 0 && (
              <ul className="absolute left-0 top-full z-[100] mt-1 max-h-48 w-full overflow-y-auto rounded border border-[#dfe3ed] bg-white shadow-lg">
                {visibleSuggestions.map((place, index) => (
                  <li key={`${place.x}-${place.y}-${index}`}>
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(place.name);
                        setSelectedLocationName(place.name);
                        onDraftChange({ ...draft, location: place });
                        setSuggestions([]);
                      }}
                      className="w-full border-b border-[#f0f0f0] px-3 py-2 text-left text-xs last:border-0 hover:bg-[#f8f7f3]"
                    >
                      {place.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <label className="block text-xs font-semibold">{t("slot.dialog.purpose")}<select required value={draft.category} onChange={(event) => onDraftChange({ ...draft, category: event.target.value })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] bg-white px-2 text-sm font-normal">{meetingCategories.map((category) => <option key={category} value={category}>{translateOr(t, `slot.categories.${category}`, category)}</option>)}</select></label>
          <label className="block text-xs font-semibold">{t("slot.dialog.capacity")}<input required type="number" min="1" max="20" value={draft.capacity} onChange={(event) => onDraftChange({ ...draft, capacity: Math.min(20, Math.max(1, Number(event.target.value) || 1)) })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal outline-none focus:border-[#efb92d]" /></label>
          <label className="block text-xs font-semibold">{t("slot.booking.date")}<input required type="date" min={dateKey(new Date())} value={draft.date} onChange={(event) => onDraftChange({ ...draft, date: event.target.value })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal outline-none focus:border-[#efb92d]" /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-semibold">{t("slot.dialog.start")}<input required type="time" min="01:00" max="23:00" step={HALF_HOUR_MINUTES * 60} value={draft.start} onChange={(event) => onDraftChange({ ...draft, start: event.target.value })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal" /></label>
            <label className="block text-xs font-semibold">{t("slot.dialog.end")}<input required type="time" min={draft.start} max="23:00" step={HALF_HOUR_MINUTES * 60} value={draft.end} onChange={(event) => onDraftChange({ ...draft, end: event.target.value })} className="mt-1 block h-9 w-full rounded border border-[#dfe3ed] px-2 text-sm font-normal" /></label>
          </div>
        </div>
        <div className="mt-5 flex items-center justify-between">
          {isEditing ? <button type="button" onClick={onDelete} disabled={isSaving} className="flex items-center gap-1 text-xs font-semibold text-rose-600 disabled:opacity-50"><Trash2 size={14} /> {t("common.delete")}</button> : <span />}
          <div className="flex gap-2">
            <button type="button" onClick={onClose} disabled={isSaving} className="rounded border border-[#dfe3ed] px-3 py-2 text-xs disabled:opacity-50">{t("common.cancel")}</button>
            <button type="submit" disabled={isSaving || draft.end <= draft.start || (query.trim() !== "" && !draft.location)} className="rounded bg-[#efb92d] px-3 py-2 text-xs font-semibold disabled:opacity-50">{isSaving ? t("feed.saving") : isEditing ? t("common.save") : t("slot.dialog.create")}</button>
          </div>
        </div>
      </form>
    </div>
  );
}