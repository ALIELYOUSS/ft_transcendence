"use client";

import { format } from "date-fns";
import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { CalendarView } from "./calendar-utils";
import { useT } from "@/lib/i18n/client";

type CalendarHeaderProps = {
  selectedDate: Date;
  periodLabel: string;
  view: CalendarView;
  onToday: () => void;
  onShift: (amount: number) => void;
  onViewChange: (view: CalendarView) => void;
  onCreateSlot: () => void;
};

export function CalendarHeader({
  selectedDate,
  periodLabel,
  view,
  onToday,
  onShift,
  onViewChange,
  onCreateSlot,
}: CalendarHeaderProps) {
  const t = useT();
  return (
    <header className="mb-3 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#e5e8f0] bg-white px-4 py-3 shadow-[0_3px_14px_rgba(37,42,55,0.04)] sm:px-5">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#edf0ff] text-[#5364bd]"><CalendarDays size={18} /></span>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-sm font-bold text-[#252a37]">{t("slot.calendar.title")}</h1>
            <span className="rounded-md bg-[#f0f2f8] px-1.5 py-0.5 text-[0.5625rem] font-bold text-[#586071]">{t("slot.calendar.weekShort")}{format(selectedDate, "II")}</span>
          </div>
          <p className="mt-0.5 text-[0.625rem] font-medium text-[#767d8d]">{periodLabel}</p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1 rounded-lg border border-[#e1e4ed] bg-[#fafbfe] p-1">
          <button type="button" onClick={onToday} className="h-7 rounded-md px-2.5 text-[0.625rem] font-semibold text-[#59647a] transition hover:bg-white hover:text-[#252a37]">{t("slot.calendar.today")}</button>
          <button type="button" aria-label={t("slot.calendar.previous")} onClick={() => onShift(-1)} className="grid size-7 place-items-center rounded-md text-[#59647a] transition hover:bg-white hover:text-[#252a37]"><ChevronLeft size={15} /></button>
          <button type="button" aria-label={t("slot.calendar.next")} onClick={() => onShift(1)} className="grid size-7 place-items-center rounded-md text-[#59647a] transition hover:bg-white hover:text-[#252a37]"><ChevronRight size={15} /></button>
        </div>
        <div role="group" aria-label={t("slot.calendar.view")} className="flex rounded-lg bg-[#edf0f7] p-1">
          {(["week", "agenda"] as const).map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={view === option}
              onClick={() => onViewChange(option)}
              className={`rounded-md px-2.5 py-1.5 text-[0.625rem] font-semibold capitalize transition ${view === option ? "bg-white text-[#252a37] shadow-[0_1px_4px_rgba(37,42,55,0.12)]" : "text-[#767d8d] hover:text-[#252a37]"}`}
            >
              {t(`slot.calendar.views.${option}`)}
            </button>
          ))}
        </div>
        <button type="button" onClick={onCreateSlot} className="flex h-9 items-center gap-1.5 rounded-lg bg-[#efb92d] px-3 text-[0.6875rem] font-bold text-[#282313] shadow-[0_2px_6px_rgba(205,145,0,0.2)] transition hover:-translate-y-px hover:bg-[#e7ad1d] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b77d00]"><Plus size={14} /> {t("slot.dialog.new")}</button>
      </div>
    </header>
  );
}