"use client";

import { useT } from "@/lib/i18n/client";

type OnlineIndicatorProps = {
  username: string;
  isOnline: boolean;
  size?: "small" | "large";
};

export function OnlineIndicator({
  username,
  isOnline,
  size = "small",
}: OnlineIndicatorProps) {
  const t = useT();
  return (
    <span
      role="img"
      aria-label={t(isOnline ? "profile.isOnline" : "profile.isOffline", { name: username })}
      className={`pointer-events-none absolute bottom-0 right-0 rounded-full border-2 border-white ${
        size === "large" ? "size-4" : "size-3"
      } ${isOnline ? "bg-green-500" : "bg-gray-400"}`}
    />
  );
}
