"use client";

import { Search, SlidersHorizontal, X } from "lucide-react";

interface DiscoverSearchProps {
  search: string;
  onSearchChange: (value: string) => void;
  showExtraFilters: boolean;
  onToggleExtraFilters: () => void;
}

export function DiscoverSearch({
  search,
  onSearchChange,
  showExtraFilters,
  onToggleExtraFilters,
}: DiscoverSearchProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-xs focus-within:border-amber-400">
        <Search className="h-4 w-4 shrink-0 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by name, @username, or interests (e.g. #hiking, #film)..."
          className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label="Clear search"
            className="text-gray-400 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onToggleExtraFilters}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-semibold text-gray-700 transition hover:bg-amber-50 hover:text-amber-800"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Filters
        </button>
      </div>

      {showExtraFilters && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-center text-xs text-gray-600">
          Results are automatically ranked by same city first, nearby within 100 km second, and shared interests count.
        </div>
      )}
    </div>
  );
}