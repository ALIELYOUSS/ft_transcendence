"use client";

import { WeekDayCalendar } from "@/components/slot/week-day-calendar";

export default function Home() {
  return (
    <div className="min-w-0 flex-1">
          <div className="rounded-[24px] bg-[#f8f8f6] p-4 shadow-inner">
            <div className="rounded-[20px] border border-[#ece5dc] bg-white p-3">
              <div className="min-w-0 h-1/5">
                <WeekDayCalendar />
              </div>
            </div>
          </div>
    </div>
  );
}