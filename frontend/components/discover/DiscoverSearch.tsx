"use client";

import { Search, X } from "lucide-react";
import { useT } from "@/lib/i18n/client";

interface DiscoverSearchProps {
  search: string;
  onSearchChange: (value: string) => void;
}

export function DiscoverSearch({
  search,
  onSearchChange,
}: DiscoverSearchProps) {
  const t = useT();
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 shadow-xs focus-within:border-amber-400">
        <Search className="h-4 w-4 shrink-0 text-gray-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t("discover.searchByName")}
          className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            aria-label={t("discover.clearSearch")}
            className="text-gray-400 hover:text-gray-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <p className="text-center text-xs text-gray-500">
         By default, results are ranked by the number of shared interests.
      </p>
    </div>
  );
}