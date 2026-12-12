"use client";

import { useT } from "@/lib/i18n/client";
import { translateOr } from "@/lib/i18n/config"


interface DiscoverFiltersProps {
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
  interestChips: string[];
}

export function DiscoverFilters({
  activeFilter,
  onSelectFilter,
  interestChips,
}: DiscoverFiltersProps) {
  const t = useT();
  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <button
        type="button"
        onClick={() => onSelectFilter("all")}
        className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
          activeFilter === "all"
            ? "bg-amber-400 text-gray-950 shadow-2xs"
            : "border border-gray-200 bg-white text-gray-600 hover:border-amber-300 hover:text-gray-900"
        }`}
      >
        {t("discover.all")}
      </button>
      {interestChips.map((chip) => (
        <button
          key={chip}
          type="button"
          onClick={() => onSelectFilter(chip)}
          className={`rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            activeFilter.toLowerCase() === chip.toLowerCase()
              ? "bg-amber-400 text-gray-950 shadow-2xs"
              : "border border-gray-200 bg-white text-gray-600 hover:border-amber-300 hover:text-gray-900"
          }`}
        >
          {translateOr(t, `interests.items.${chip}`, chip)}
        </button>
      ))}
    </div>
  );
}