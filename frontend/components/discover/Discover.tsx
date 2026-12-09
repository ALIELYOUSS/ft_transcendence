"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Compass, Sparkles } from "lucide-react";
import { apiFetch, getMe } from "@/lib/auth";
import { DiscoverSearch } from "@/components/discover/DiscoverSearch";
import { DiscoverFilters } from "@/components/discover/DiscoverFilters";
import { DiscoverPeopleGrid } from "@/components/discover/DiscoverPeopleGrid";
import type { DiscoverUser } from "@/components/discover/DiscoverPersonCard";

export function Discover() {
  const router = useRouter();

  const [users, setUsers] = useState<DiscoverUser[]>([]);
  const [userInterests, setUserInterests] = useState<string[]>([]);
  const [userCity, setUserCity] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [showExtraFilters, setShowExtraFilters] = useState(false);
  const [sort, setSort] = useState<"relevance" | "username">("relevance");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);

  // wait 300ms after the user stops typing before calling the API
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // go back to page 1 when the filter or the sort changes
  useEffect(() => {
    setPage(1);
  }, [activeFilter, sort]);

  // current user's interests (used for the filter chips)
  useEffect(() => {
    let active = true;

    getMe()
      .then((me) => {
        if (active && me?.interests) {
          setUserInterests(me.interests.map((item) => item.name));
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  // load people from the backend (search, filter, sort, pagination)
  useEffect(() => {
    let active = true;

    async function loadUsers() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams({
          page: String(page),
          limit: "12",
          sort,
        });
        if (debouncedSearch) params.set("q", debouncedSearch);
        if (activeFilter !== "all" && activeFilter !== "nearby") {
          params.set("interests", activeFilter);
        }

        const response = await apiFetch("/users/discover?" + params.toString());

        if (!response.ok) {
          throw new Error(
            "Failed to load Discover People (" + response.status + ")"
          );
        }

        const result = await response.json();
        const list: DiscoverUser[] = Array.isArray(result)
          ? result
          : (result.data ?? []);

        if (!active) return;

        setUsers(list);
        setTotal(result.meta?.total ?? list.length);
        setTotalPages(result.meta?.totalPages ?? 1);
        setSentRequests(
          list
            .filter((u) => u.friendStatus === "PENDING_SENT")
            .map((u) => u.id)
        );

        const firstSameCity = list.find((u) => u.locationPriority === 0);
        if (firstSameCity?.location) {
          setUserCity(firstSameCity.location.split(",")[0].trim());
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Something went wrong."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadUsers();
    return () => {
      active = false;
    };
  }, [debouncedSearch, activeFilter, sort, page]);

  // the filter chips are the current user's own interests
  const interestChips = userInterests.slice(0, 5);

  // the backend already searched / filtered by interest,
  // only "nearby" is still filtered here
  const filteredUsers = useMemo(() => {
    if (activeFilter === "nearby") {
      return users.filter((person) => person.locationPriority <= 1);
    }
    return users;
  }, [users, activeFilter]);

  async function handleAddFriend(userId: string) {
    if (sendingUserId || sentRequests.includes(userId)) return;

    setSendingUserId(userId);
    setError("");

    try {
      const response = await apiFetch("/friends/requests/" + userId, {
        method: "POST",
      });

      const data = await response.json().catch(() => ({}));
      const message = Array.isArray(data.message)
        ? data.message[0]
        : data.message || "";

      if (!response.ok) {
        const normalized = message.toLowerCase();
        if (
          response.status === 409 &&
          (normalized.includes("already sent") ||
            normalized.includes("already friends") ||
            normalized.includes("already sent you a request"))
        ) {
          setSentRequests((prev) =>
            prev.includes(userId) ? prev : [...prev, userId]
          );
          return;
        }

        throw new Error(
          message || "Could not send request (" + response.status + ")"
        );
      }

      setSentRequests((prev) =>
        prev.includes(userId) ? prev : [...prev, userId]
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send friend request."
      );
    } finally {
      setSendingUserId(null);
    }
  }

  async function handleCancelFriend(userId: string) {
    if (sendingUserId) return;

    setSendingUserId(userId);
    setError("");

    try {
      const response = await apiFetch("/friends/requests/sent/" + userId, {
        method: "DELETE",
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          Array.isArray(data.message)
            ? data.message[0]
            : data.message || "Could not cancel friend request."
        );
      }

      setSentRequests((prev) => prev.filter((id) => id !== userId));
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId ? { ...user, friendStatus: "NONE" } : user
        )
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not cancel friend request."
      );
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
        throw new Error("Could not load incoming requests.");
      }

      const incoming: { id: string; user: { id: string } }[] =
        await list.json();

      const request = incoming.find((r) => r.user.id === userId);

      if (!request) {
        throw new Error("Friend request not found.");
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
            : data.message || "Could not accept friend request."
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
          : "Could not accept friend request."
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
            : data.message || "Could not remove friend."
        );
      }

      // Update the person's status in the Discover list
      setUsers((prev) =>
        prev.map((user) =>
          user.id === userId
            ? { ...user, friendStatus: "NONE" }
            : user
        )
      );

      // Make sure this user is not kept in sent requests
      setSentRequests((prev) => prev.filter((id) => id !== userId));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not remove friend."
      );
    } finally {
      setSendingUserId(null);
    }
  }

  function handleOpenChat(person: DiscoverUser) {
    router.push("/chat?user=" + encodeURIComponent(person.username));
  }

  const nearbyCount = useMemo(
    () => users.filter((u) => u.locationPriority <= 1).length,
    [users]
  );

  return (
    <main className="min-h-screen bg-[#FAF9F6] px-4 py-8 text-gray-900 sm:px-6">
      <div className="mx-auto w-full max-w-4xl">
        {/* Header */}
        <header className="mb-7 text-center">
          <div className="mb-2 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-amber-600">
            <Compass className="h-3.5 w-3.5" />
            <span>Community Radar</span>
          </div>

          <h1 className="text-3xl font-extrabold tracking-tight text-gray-900 sm:text-4xl">
            Discover People
          </h1>

          <p className="mx-auto mt-2 max-w-lg text-sm text-gray-500">
            Connect with local creators and community members who share your interests.
          </p>
        </header>

        {/* search bar + filters + sort */}
        <section className="mb-8 space-y-3">
          <DiscoverSearch
            search={search}
            onSearchChange={setSearch}
            showExtraFilters={showExtraFilters}
            onToggleExtraFilters={() => setShowExtraFilters((v) => !v)}
          />

          <DiscoverFilters
            activeFilter={activeFilter}
            onSelectFilter={setActiveFilter}
            userCity={userCity}
            interestChips={interestChips}
          />

          <div className="flex items-center justify-end gap-2 text-xs text-gray-500">
            <label htmlFor="discover-sort">Sort by</label>
            <select
              id="discover-sort"
              value={sort}
              onChange={(e) =>
                setSort(e.target.value as "relevance" | "username")
              }
              className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 outline-none focus:border-amber-400"
            >
              <option value="relevance">Relevance</option>
              <option value="username">Name (A-Z)</option>
            </select>
          </div>
        </section>

        {/* heading */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-bold text-gray-900">
              <span>People who match your interests</span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </h2>
            <p className="text-xs text-gray-500">
              {userInterests.length > 0
                ? "Based on your shared interests in " +
                  userInterests.slice(0, 3).join(", ")
                : "Discover community members near you"}
            </p>
          </div>

          {!loading && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              • Showing{" "}
              {nearbyCount > 0
                ? nearbyCount + " nearby"
                : filteredUsers.length + " matches"}
            </span>
          )}
        </div>

        {/* error alert */}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* people list */}
        <DiscoverPeopleGrid
          loading={loading}
          users={filteredUsers}
          sentRequests={sentRequests}
          sendingUserId={sendingUserId}
          onAddFriend={handleAddFriend}
          onCancelFriend={handleCancelFriend}
          onAcceptFriend={handleAcceptFriend}
          onUnfriend={handleUnfriend}
          onOpenChat={handleOpenChat}
        />

        {/* pagination */}
        {!loading && totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-6 flex items-center justify-center gap-3 text-sm"
          >
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="rounded-xl border border-gray-200 bg-white px-4 py-1.5 font-semibold text-gray-700 transition hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-xs text-gray-500">
              Page {page} of {totalPages} · {total} people
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="rounded-xl border border-gray-200 bg-white px-4 py-1.5 font-semibold text-gray-700 transition hover:border-amber-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </main>
  );
}
