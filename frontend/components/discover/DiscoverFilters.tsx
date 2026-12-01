"use client";

import { MapPin } from "lucide-react";

interface DiscoverFiltersProps {
  activeFilter: string;
  onSelectFilter: (filter: string) => void;
  userCity: string;
  interestChips: string[];
}

export function DiscoverFilters({
  activeFilter,
  onSelectFilter,
  userCity,
  interestChips,
}: DiscoverFiltersProps) {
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
        All
      </button>

      <button
        type="button"
        onClick={() => onSelectFilter("nearby")}
        className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
          activeFilter === "nearby"
            ? "bg-amber-400 text-gray-950 shadow-2xs"
            : "border border-gray-200 bg-white text-gray-600 hover:border-amber-300 hover:text-gray-900"
        }`}
      >
        <MapPin className="h-3.5 w-3.5 text-amber-600" />
        Near You{userCity ? ` (${userCity})` : ""}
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
          {chip}
        </button>
      ))}
    </div>
  );
}