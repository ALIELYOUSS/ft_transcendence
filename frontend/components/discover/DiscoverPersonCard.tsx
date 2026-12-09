"use client";

import { useState } from "react";
import {MapPin, MessageCircle, UserPlus, Users, X,Check,UserMinus,} from "lucide-react";
import Link from "next/link";

export interface DiscoverUser {
  id: string;
  username: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string;
  interests: string[];
  sharedInterests: string[];
  sharedInterestsCount: number;
  locationPriority: number;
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
    ? "Friends"
    : isReceived
      ? "Accept"
      : isSent
        ? "Cancel"
        : "Add friend";

  const cancelStyle = isSent && !isReceived && !isFriend;

  const mainContent = isSending ? (
    "Processing..."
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
            aria-label={`View ${person.username}'s profile`}
            className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-amber-200 bg-amber-50"
          >
            {person.avatarUrl ? (
              <img
                src={person.avatarUrl}
                alt={`${person.username}'s avatar`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-sm font-bold text-amber-800">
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
              {person.locationPriority === 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                  Same city
                </span>
              )}
            </div>

            <p className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
              <MapPin className="h-3 w-3 shrink-0" />
              <span className="truncate">{person.location}</span>
            </p>

            {person.sharedInterests.length > 0 && (
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1 text-[11px] font-medium text-amber-900">
                <Users className="h-3 w-3 text-amber-600" />
                <span>
                  Shared interest:{" "}
                  <strong>
                    {person.sharedInterests.slice(0, 2).join(", ")}
                  </strong>
                  {person.sharedInterestsCount > 2
                    ? ` +${person.sharedInterestsCount - 2} more`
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
                  Unfriend
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => onOpenChat(person)}
              aria-label={`Chat with ${person.username}`}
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
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  isShared
                    ? "bg-amber-100/80 text-amber-900"
                    : "bg-gray-100 text-gray-600"
                }`}
              >
                {interest}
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
                Unfriend
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => onOpenChat(person)}
            aria-label={`Chat with ${person.username}`}
            className="rounded-xl border border-gray-200 bg-white p-2.5 text-gray-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-700"
          >
            <MessageCircle className="h-4 w-4" />
          </button>
        </div>
      )}
    </article>
  );
}
