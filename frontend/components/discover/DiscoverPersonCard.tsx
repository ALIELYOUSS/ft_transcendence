"use client";

import { useState } from "react";
import {MessageCircle, UserPlus, Users, X,Check,UserMinus,} from "lucide-react";
import Link from "next/link";
import { useT } from "@/lib/i18n/client";
import { translateOr } from "@/lib/i18n/config";

export interface DiscoverUser {
  id: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  interests: string[];
  sharedInterests: string[];
  sharedInterestsCount: number;
  friendStatus?: string;
}

interface DiscoverPersonCardProps {
  person: DiscoverUser;
  isFeatured: boolean;
  isSent: boolean;
  isSending: boolean;
  onAddFriend: (userId: string) => void;
  onCancelFriend: (userId: string) => void;
  onAcceptFriend: (userId: string) => void;
  onUnfriend: (userId: string) => void;
  onOpenChat: (person: DiscoverUser) => void;
}

export function DiscoverPersonCard({
  person,
  isFeatured,
  isSent,
  isSending,
  onAddFriend,
  onCancelFriend,
  onAcceptFriend,
  onUnfriend,
  onOpenChat,
}: DiscoverPersonCardProps) {
  const t = useT();
  const isReceived = person.friendStatus === "PENDING_RECEIVED";
  const isFriend = person.friendStatus === "ACCEPTED";
  const [showFriendMenu, setShowFriendMenu] = useState(false);

  const handleMainClick = () => {
  if (isSending) return;

  if (isFriend) {
    setShowFriendMenu((prev) => !prev);
    return;
  }

  if (isReceived) {
    return onAcceptFriend(person.id);
  }

  return isSent
    ? onCancelFriend(person.id)
    : onAddFriend(person.id);
};

  const mainLabel = isFriend
    ? t("people.friends")
    : isReceived
      ? t("people.accept")
      : isSent
        ? t("common.cancel")
        : t("discover.addFriend");

  const cancelStyle = isSent && !isReceived && !isFriend;

  const mainContent = isSending ? (
    t("people.processing")
  ) : (
    <>
      {isFriend || isReceived ? (
        <Check className="h-4 w-4" />
      ) : cancelStyle ? (
        <X className="h-4 w-4" />
      ) : (
        <UserPlus className="h-4 w-4" />
      )}
      {mainLabel}
    </>
  );

  return (
    <article className="rounded-2xl border border-gray-200/90 bg-white p-5 shadow-2xs transition hover:border-amber-300">
      <div className="flex items-start justify-between gap-4">
        {/* Left: Avatar + Info */}
        <div className="flex min-w-0 items-start gap-3.5">
          <Link
            href={`/profile/${person.id}`}
            aria-label={t("people.viewProfile", { name: person.username })}
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active"
          >
            {person.avatarUrl ? (
              <img
                src={person.avatarUrl}
                alt={`${person.username}'s avatar`}
                className="size-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold" aria-hidden>
                {person.username
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Link
                href={`/profile/${person.id}`}
                className="truncate text-sm font-bold text-gray-900 hover:text-amber-700 hover:underline"
              >
                @{person.username}
              </Link>
            </div>

            {person.sharedInterests.length > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[0.6875rem] font-medium text-amber-900">
                <Users className="h-3 w-3 text-amber-600" />
                <span>
                  {t("discover.sharedInterest")}{" "}
                  <strong>
                    {person.sharedInterests.slice(0, 2).map((name) => translateOr(t, `interests.items.${name}`, name)).join(", ")}
                  </strong>
                  {person.sharedInterestsCount > 2
                    ? ` ${t("discover.more", { count: person.sharedInterestsCount - 2 })}`
                    : ""}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* actions */}
        {!isFeatured && (
          <div className="relative flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={handleMainClick}
              disabled={isSending}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold transition disabled:opacity-50 ${
                cancelStyle
                  ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                  : "bg-amber-400 text-gray-950 hover:bg-amber-500"
              }`}
            >
              {mainContent}
            </button>

            {isFriend && showFriendMenu && (
              <div className="absolute right-12 top-full z-20 mt-2 w-40 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => {
                    setShowFriendMenu(false);
                    onUnfriend(person.id);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
                >
                  <UserMinus className="h-4 w-4" />
                  {t("people.unfriend")}
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenChat(person)}
              aria-label={t("discover.chatWith", { name: person.username })}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
            >
              <MessageCircle className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {/* bio */}
      {person.bio && (
        <p className="mt-3 text-xs leading-relaxed text-gray-600 sm:pl-15">
          {person.bio}
        </p>
      )}

      {/* interest */}
      {person.interests.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5 sm:pl-15">
          {person.interests.map((interest) => {
            const isShared = person.sharedInterests.includes(interest);
            return (
              <span
                key={interest}
                className={`rounded-full px-2.5 py-0.5 text-[0.6875rem] font-medium ${
                  isShared
                    ? "bg-amber-100/80 text-amber-900"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {translateOr(t, `interests.items.${interest}`, interest)}
              </span>
            );
          })}
        </div>
      )}

      {/* friend action + chat (featured card) */}
      {isFeatured && (
        <div className="relative mt-4 flex items-center gap-2 sm:pl-15">
          <button
            type="button"
            onClick={handleMainClick}
            disabled={isSending}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-bold transition disabled:opacity-50 ${
              cancelStyle
                ? "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100"
                : "bg-amber-400 text-gray-950 hover:bg-amber-500"
            }`}
          >
            {mainContent}
          </button>

          {isFriend && showFriendMenu && (
            <div className="absolute right-12 top-full z-20 mt-2 w-40 rounded-xl border border-gray-200 bg-white p-1.5 shadow-lg">
              <button
                type="button"
                onClick={() => {
                  setShowFriendMenu(false);
                  onUnfriend(person.id);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition hover:bg-red-50"
              >
                <UserMinus className="h-4 w-4" />
                {t("people.unfriend")}
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenChat(person)}
            aria-label={t("discover.chatWith", { name: person.username })}
            className="rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
          >
            <MessageCircle className="h-4 w-4" />
          </button>
        </div>
      )}
    </article>
  );
}
