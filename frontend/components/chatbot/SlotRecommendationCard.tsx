
"use client";

import { useState } from "react";
import { joinCalendarSlot } from "../slot/calendar-api";
import { useT } from "@/lib/i18n/client";

export type RecommendedSlot = {
  id: string;
  title: string;
  location: string;
  host: string;
  spotsLeft?: number;
  joinable: boolean;
};

type Props = {
  slot: RecommendedSlot;
};

export default function SlotRecommendationCard({ slot }: Props) {
  const t = useT();
  const [isJoining, setIsJoining] = useState(false);
  const [isJoined, setIsJoined] = useState(false);
  const [spotsLeft, setSpotsLeft] = useState(slot.spotsLeft);
  const [error, setError] = useState("");

  const handleJoin = async () => {
    if (isJoining || isJoined || !slot.joinable) return;

    setIsJoining(true);
    setError("");

    try {
      // Use the same API as the normal slot booking flow.
      const updatedSlot = await joinCalendarSlot(slot.id);

      setIsJoined(true);

      // Use the updated participant count returned by the backend.
      setSpotsLeft(
        Math.max(0, updatedSlot.capacity - updatedSlot.joinedCount)
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("chatbot.joinFailed")
      );
    } finally {
      setIsJoining(false);
    }
  };

  return (
    <div className="w-full rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h4 className="break-words text-sm font-semibold text-gray-900">
            {slot.title}
          </h4>

          <p className="mt-2 flex items-center gap-2 text-xs text-gray-500">
            <span>📍</span>
            <span className="break-words">{slot.location}</span>
          </p>

          <p className="mt-1 text-xs text-gray-500">
            {t("chatbot.hostedBy", { host: slot.host })}
          </p>

          {typeof spotsLeft === "number" && (
            <p className="mt-2 text-xs font-medium text-gray-600">
              {t(spotsLeft === 1 ? "chatbot.spotLeft" : "chatbot.spotsLeft", { count: spotsLeft })}
            </p>
          )}
        </div>

        <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-700">
          {t("chatbot.meetup")}
        </span>
      </div>

      <div className="mt-4">
        <button
          type="button"
          onClick={handleJoin}
          disabled={isJoining || isJoined || !slot.joinable}
          className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition ${
            isJoined
              ? "cursor-default bg-green-100 text-green-700"
              : !slot.joinable
                ? "cursor-not-allowed bg-gray-100 text-gray-400"
                : "bg-[#f8b50e] text-[#0b0e12] hover:bg-[#e5a500] disabled:cursor-wait disabled:opacity-60"
          }`}
        >
          {isJoining
            ? t("chatbot.joining")
            : isJoined
              ? t("chatbot.joined")
              : slot.joinable
                ? t("chatbot.join")
                : t("chatbot.unavailable")}
        </button>

        {error && (
          <p className="mt-2 text-xs leading-relaxed text-red-600">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
