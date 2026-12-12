"use client";

import { Suspense } from "react";
import { WeekDayCalendar } from "@/components/slot/week-day-calendar";
import { XoPanel } from "@/components/slot/xo-panel";
import { useT } from "@/lib/i18n/client";

export default function Home() {
  const t = useT();
  return (
    <div className="min-w-0 flex-1">
      <div className="rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
        <div className="rounded-[20px] border border-[#ece5dc] bg-white p-3">
          <Suspense fallback={<p className="p-4 text-sm text-gray-500">{t("slot.calendar.loadingCalendar")}</p>}>
            <WeekDayCalendar />
          </Suspense>
        </div>
        <Suspense fallback={null}>
          <XoPanel />
        </Suspense>
      </div>
    </div>
  );
}
