"use client";

import React, { useEffect, useState } from "react";
import { Check, Compass, LoaderCircle, UserPlus , X } from "lucide-react";
import Link from "next/link";
import { apiFetch } from "@/lib/auth";
import { useT } from "@/lib/i18n/client";


type FriendStatus =
  | "NONE"
  | "PENDING_SENT"
  | "PENDING_RECEIVED"
  | "ACCEPTED";

interface DiscoverApiUser {
  id: string;
  username: string;
  avatarUrl?: string | null;
  friendStatus: FriendStatus;
}

export const DiscoverPeople: React.FC = () => {
  const t = useT();
  const [users, setUsers] = useState<DiscoverApiUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [openFriendMenu, setOpenFriendMenu] = useState<string | null>(null);
 

  useEffect(() => {
    let active = true;

    async function loadPeople() {
      try {
        setLoading(true);
        setError("");
        const response = await apiFetch("/users/discover?limit=5");

        if (!response.ok) {
          throw new Error(`Failed to load people (${response.status})`);
        }

        const result = await response.json();
        const data: DiscoverApiUser[] = Array.isArray(result)
          ? result
          : (result.data ?? []);
        if (active) {
            setUsers(data.slice(0, 5));
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Could not load people."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadPeople();
    return () => {
      active = false;
    };
  }, []);

 async function handleAdd(userId: string) {
  const user = users.find((item) => item.id === userId);

  if (!user || sendingId || user.friendStatus !== "NONE") return;

  setSendingId(userId);
  setError("");

  try {
    const response = await apiFetch(`/friends/requests/${userId}`, {
      method: "POST",
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        Array.isArray(data.message)
          ? data.message[0]
          : data.message || t("people.requestFailed")
      );
    }

    setUsers((previousUsers) =>
      previousUsers.map((item) =>
        item.id === userId
          ? { ...item, friendStatus: "PENDING_SENT" }
          : item
      )
    );
  } catch (err) {
    setError(
      err instanceof Error ? err.message : t("people.requestFailed")
    );
  } finally {
    setSendingId(null);
  }


}

  async function handleCancel(userId: string) {
    if (sendingId) return;

    setSendingId(userId);
    setError("");

    try {
      const response = await apiFetch(
        `/friends/requests/sent/${userId}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || t("people.cancelFailed"));
      }

      setUsers((previousUsers) =>
        previousUsers.map((item) =>
          item.id === userId
            ? { ...item, friendStatus: "NONE" }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("people.cancelFailed")
      );
    } finally {
      setSendingId(null);
    }
  }

  async function handleAccept(userId: string) {
    if (sendingId) return;

    setSendingId(userId);
    setError("");

    try {
      const list = await apiFetch("/friends/requests/incoming");

      if (!list.ok) {
        throw new Error(t("people.requestsLoadFailed"));
      }

      const incoming: { id: string; user: { id: string } }[] =
        await list.json();

      const request = incoming.find((r) => r.user.id === userId);

      if (!request) {
        throw new Error(t("people.requestNotFound"));
      }

      const response = await apiFetch(
        `/friends/requests/${request.id}/accept`,
        {
          method: "PATCH",
        }
      );

      if (!response.ok) {
        throw new Error(t("people.acceptFailed"));
      }

      setUsers((previousUsers) =>
        previousUsers.map((item) =>
          item.id === userId
            ? { ...item, friendStatus: "ACCEPTED" }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("people.acceptFailed")
      );
    } finally {
      setSendingId(null);
    }
  }

  async function handleUnfriend(userId: string) {
    if (sendingId) return;

    setSendingId(userId);
    setError("");

    try {
      const response = await apiFetch(`/friends/${userId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || t("people.removeFailed"));
      }

      setUsers((previousUsers) =>
        previousUsers.map((item) =>
          item.id === userId
            ? { ...item, friendStatus: "NONE" }
            : item
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : t("people.removeFailed")
      );
    } finally {
      setSendingId(null);
    }
  }

  return (
    <div className="w-full rounded-2xl border border-[var(--color-role-border)] bg-[var(--color-role-cream-glow)] p-4">
      {/* header */}
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Compass className="h-[18px] w-[18px] text-[var(--color-role-amber)]" />
          <h2 className="text-sm font-bold text-gray-900">
            {t("people.title")}
          </h2>
        </div>

        <Link
          href="/discover"
          className="text-xs font-bold text-[var(--color-role-amber)] transition hover:brightness-125"
        >
          {t("people.seeAll")}
        </Link>
      </div>

      {error && (
        <p className="mb-3 rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-600">
          {error}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-6">
          <LoaderCircle className="h-5 w-5 animate-spin text-[var(--color-role-amber)]" />
        </div>
      ) : users.length === 0 ? (
        <p className="py-4 text-center text-xs text-gray-500">
          {t("people.emptyShort")}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-5">
          {users.map((user) => {
          const isSending = sendingId === user.id;
          const statusLabels: Record<FriendStatus, string> = {
            NONE: t("people.add"),
            PENDING_SENT: t("people.sent"),
            PENDING_RECEIVED: t("people.requestedYou"),
            ACCEPTED: t("people.friends"),
          };

          const canAdd = user.friendStatus === "NONE";
          const canCancel = user.friendStatus === "PENDING_SENT";
          const canAccept = user.friendStatus === "PENDING_RECEIVED";
            

            return (
              <div
                key={user.id}
                className="flex flex-col items-center rounded-2xl border border-[var(--color-role-border)] bg-white p-3 shadow-sm transition hover:bg-[var(--color-role-amber-soft)]"
              >
                <Link
                  href={`/profile/${user.id}`}
                  aria-label={t("people.viewProfile", { name: user.username })}
                  className="mb-2 flex size-10 items-center justify-center overflow-hidden rounded-full bg-active"
                >
                  {user.avatarUrl ? (
                    <img
                      src={user.avatarUrl}
                      alt={`${user.username}'s avatar`}
                      className="size-full object-cover"
                    />
                  ) : (
                    <span className="text-sm font-semibold" aria-hidden>
                      {user.username
                        .split(" ")
                        .map((w) => w[0])
                        .join("")
                        .slice(0, 2)
                        .toUpperCase()}
                    </span>
                  )}
                </Link>
                <Link
                  href={`/profile/${user.id}`}
                  className="mb-2 w-full truncate text-center text-[0.6875rem] font-bold text-gray-900 hover:underline"
                >
                  @{user.username}
                </Link>
              <button
                type="button"
                onClick={() => {
                  if (user.friendStatus === "ACCEPTED") {
                    setOpenFriendMenu((prev) =>
                      prev === user.id ? null : user.id
                    );
                  } else if (canAccept) {
                    handleAccept(user.id);
                  } else if (canCancel) {
                    handleCancel(user.id);
                  } else if (canAdd) {
                    handleAdd(user.id);
                  }
                }}
                disabled={isSending}
                className={`flex w-full items-center justify-center gap-1 rounded-xl border px-2.5 py-1 text-[0.6875rem] font-bold shadow-2xs transition disabled:cursor-not-allowed ${
                  canAdd
                    ? "border-[var(--color-role-border)] bg-white text-gray-800 hover:bg-[var(--color-role-amber-soft)] hover:text-amber-700"
                    : canAccept
                      ? "border-green-300 bg-green-50 text-green-800 hover:bg-green-100"
                      : "border-amber-300 bg-amber-50 text-amber-800"
                }`}
              >
                {isSending ? (
                  <LoaderCircle className="h-3 w-3 animate-spin" />
                ) : canCancel ? (
                  <X className="h-3 w-3" />
                ) : canAccept ? (
                  <Check className="h-3 w-3" />
                ) : user.friendStatus === "ACCEPTED" ? (
                  <Check className="h-3 w-3" />
                ) : (
                  <UserPlus className="h-3 w-3" />
                )}

                {isSending
                  ? t("people.processing")
                  : canCancel
                    ? t("common.cancel")
                    : canAccept
                      ? t("people.accept")
                      : statusLabels[user.friendStatus]}
              </button>
              {/* friend unfriend menu */}
              {user.friendStatus === "ACCEPTED" &&
                openFriendMenu === user.id && (
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => {
                      setOpenFriendMenu(null);
                      handleUnfriend(user.id);
                    }}
                    className="mt-1 flex w-full items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-[0.6875rem] font-bold text-red-700 hover:bg-red-100"
                  >
                    {t("people.unfriend")}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};