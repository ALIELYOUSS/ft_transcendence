"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { DiscoverPeopleGrid } from "@/components/discover/DiscoverPeopleGrid";
import type { DiscoverUser } from "@/components/discover/DiscoverPersonCard";
import { apiFetch} from "@/lib/auth";
import { useT } from "@/lib/i18n/client";


export function SearchResults() {
  const t = useT();
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().slice(0, 100);

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [users, setUsers] = useState<DiscoverUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);



  // back to page 1 when the query changes
  useEffect(() => {
    setPage(1);
  }, [q]);

  useEffect(() => {
    if (!q) {
      setUsers([]);
      setTotal(0);
      setTotalPages(1);
      setLoading(false);
      return;
    }

    let active = true;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          q,
          page: String(page),
          limit : "12",
          scope: "all",
        });

        const response = await apiFetch("/users/discover?" + params.toString());

        if (!response.ok) {
          throw new Error(t("search.failed"));
        }

        const result = await response.json();
        const list: DiscoverUser[] = Array.isArray(result)? result: (result.data ?? []);

        if (!active) return;

          setUsers(list);
          setSentRequests(
             list
            .filter((u) => u.friendStatus === "PENDING_SENT")
            .map((u) => u.id)
        );
        setTotal(result.meta?.total ?? list.length);
        setTotalPages(result.meta?.totalPages ?? 1);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Search failed.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
    };
  }, [q, page]);

  async function handleAddFriend(userId: string) {
    if (sendingUserId || sentRequests.includes(userId)) return;
    setSendingUserId(userId);
    try {
      const response = await apiFetch("/friends/requests/" + userId, {
        method: "POST",
      });
      if (response.ok || response.status === 409) {
        setSentRequests((prev) =>
          prev.includes(userId) ? prev : [...prev, userId]
        );
        setUsers((prev) =>
        prev.map((u) =>
            u.id === userId ? { ...u, friendStatus: "PENDING_SENT" } : u
          )
        );
      }
    } finally {
      setSendingUserId(null);
    }
  }

  async function handleCancelFriend(userId: string) {
    if (sendingUserId) return;
    setSendingUserId(userId);
    try {
      const response = await apiFetch("/friends/requests/sent/" + userId, {
        method: "DELETE",
      });
      if (response.ok) {
        setSentRequests((prev) => prev.filter((id) => id !== userId));

        setUsers((prev) =>
          prev.map((user) =>
            user.id === userId
              ? { ...user, friendStatus: "NONE" }
              : user
          )
  );
      }
    } finally {
      setSendingUserId(null);
    }
  }

  async function handleAcceptFriend(userId: string) {
    if (sendingUserId) return;

    setSendingUserId(userId);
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
        { method: "PATCH" }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message[0]
            : data.message || t("people.acceptFailed")
        );
      }

      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId
            ? { ...user, friendStatus: "ACCEPTED" }
            : user
        )
      );

      setSentRequests((prev) => prev.filter((id) => id !== userId));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t("people.acceptFailed")
      );
    } finally {
      setSendingUserId(null);
    }
  }

  async function handleUnfriend(userId: string) {
    if (sendingUserId) return;

      setSendingUserId(userId);
      setError("");

      try {
        const response = await apiFetch(`/friends/${userId}`, {
          method: "DELETE",
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            Array.isArray(data.message)
              ? data.message[0]
              : data.message || t("people.removeFailed")
          );
        }

        setUsers((prev) =>
          prev.map((user) =>
            user.id === userId
              ? { ...user, friendStatus: "NONE" }
              : user
          )
        );

        setSentRequests((prev) => prev.filter((id) => id !== userId));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : t("people.removeFailed")
        );
      } finally {
        setSendingUserId(null);
      }
    }

  function handleOpenChat(person: DiscoverUser) {
    router.push("/chat?userId=" + encodeURIComponent(person.id));
  }
  

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 pb-16 pt-6 text-gray-900 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        <header>
          <h1 className="text-2xl font-extrabold tracking-tight">{t("common.search")}</h1>
          <p className="mt-1 text-sm text-gray-500">
            {q
              ? t(total === 1 ? "search.result" : "search.results", { count: total, query: q })
              : t("search.hint")}
          </p>
        </header>

        {q && (
          <DiscoverPeopleGrid
            loading={loading}
            users={users}
            sentRequests={sentRequests}
            sendingUserId={sendingUserId}
            onAddFriend={handleAddFriend}
            onCancelFriend={handleCancelFriend}
            onAcceptFriend={handleAcceptFriend}
            onUnfriend={handleUnfriend}
            onOpenChat={handleOpenChat}
          />
        )}

        {q && !loading && totalPages > 1 && (
          <nav
            aria-label={t("discover.pagination")}
            className="mt-2 flex items-center justify-center gap-3 text-sm"
          >
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-xl border border-gray-200 bg-white px-4 py-1.5 font-semibold text-gray-700 transition hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("discover.previous")}
            </button>
            <span className="text-xs text-gray-500">
              {t("discover.page", { page, totalPages })}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="rounded-xl border border-gray-200 bg-white px-4 py-1.5 font-semibold text-gray-700 transition hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {t("discover.next")}
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
