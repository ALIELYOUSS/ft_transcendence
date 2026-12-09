"use client";

import { Compass, LoaderCircle } from "lucide-react";
import { DiscoverPersonCard, type DiscoverUser } from "./DiscoverPersonCard";

interface DiscoverPeopleGridProps {
  loading: boolean;
  users: DiscoverUser[];
  sentRequests: string[];
  sendingUserId: string | null;
  onAddFriend: (userId: string) => void;
  onCancelFriend: (userId: string) => void;
  onAcceptFriend: (userId: string) => void;
  onUnfriend: (userId: string) => void;
  onOpenChat: (person: DiscoverUser) => void;
}

export function DiscoverPeopleGrid({
  loading,
  users,
  sentRequests,
  sendingUserId,
  onAddFriend,
  onCancelFriend,
  onAcceptFriend,
  onUnfriend,
  onOpenChat,
}: DiscoverPeopleGridProps) {
  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <LoaderCircle className="h-8 w-8 animate-spin text-amber-500" />
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white px-6 py-12 text-center shadow-2xs">
        <Compass className="mx-auto mb-3 h-9 w-9 text-gray-300" />
        <h3 className="text-sm font-bold text-gray-900">No people found</h3>
        <p className="mt-1 text-xs text-gray-500">
          Try adjusting your filters or make sure your location (&quot;City, Country&quot;) and interests are set in your profile.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3.5">
      {users.map((person, index) => (
        <DiscoverPersonCard
          key={person.id}
          person={person}
          isFeatured={index === 0}
          isSent={sentRequests.includes(person.id)}
          isSending={sendingUserId === person.id}
          onAddFriend={onAddFriend}
          onCancelFriend={onCancelFriend}
          onAcceptFriend={onAcceptFriend}
          onUnfriend={onUnfriend}
          onOpenChat={onOpenChat}
        />
      ))}
    </div>
  );
}