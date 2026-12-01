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
  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [showExtraFilters, setShowExtraFilters] = useState(false);

  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadData() {
      try {
        setLoading(true);
        setError("");

        const [me, response] = await Promise.all([
          getMe(),
          apiFetch("/users/discover"),
        ]);

        if (!response.ok) {
          throw new Error(`Failed to load Discover People (${response.status})`);
        }

        const data: DiscoverUser[] = await response.json();

        if (!active)
            return;
        const list = Array.isArray(data) ? data : [];
        setUsers(list);
        setSentRequests(
          list
            .filter(
              (u) =>
                u.friendStatus === "PENDING_SENT" || u.friendStatus === "ACCEPTED"
            )
            .map((u) => u.id)
        );

        setUsers(Array.isArray(data) ? data : []);

        if (me?.interests) {
          setUserInterests(me.interests.map((item) => item.name));
        }

        const firstSameCity = data.find((u) => u.locationPriority === 0);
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

    loadData();
    return () => {
      active = false;
    };
  }, []);

  const interestChips = useMemo(() => {
    const counts = new Map<string, number>();

    users.forEach((person) => {
      person.interests.forEach((interest) => {
        counts.set(interest, (counts.get(interest) ?? 0) + 1);
      });
    });

    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name]) => name);
  }, [users]);

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();

    return users.filter((person) => {
      const matchesSearch =
        !term ||
        person.username.toLowerCase().includes(term) ||
        (person.bio ?? "").toLowerCase().includes(term) ||
        person.location.toLowerCase().includes(term) ||
        person.interests.some((i) => i.toLowerCase().includes(term));

      if (!matchesSearch) return false;

      if (activeFilter === "all") return true;
      if (activeFilter === "nearby") return person.locationPriority <= 1;

      return person.interests.some(
        (i) => i.toLowerCase() === activeFilter.toLowerCase()
      );
    });
  }, [users, search, activeFilter]);

async function handleAddFriend(userId: string) {
  if (sendingUserId || sentRequests.includes(userId)) return;

  setSendingUserId(userId);
  setError("");

  try {
    const response = await apiFetch(`/friends/requests/${userId}`, {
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

      throw new Error(message || `Could not send request (${response.status})`);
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
      const response = await apiFetch(`/friends/requests/sent/${userId}`, {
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
          user.id === userId
            ? { ...user, friendStatus: "NONE" }
            : user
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

  function handleOpenChat(person: DiscoverUser) {
    router.push(`/chat?user=${encodeURIComponent(person.username)}`);
  }

  const nearbyCount = useMemo(
    () => users.filter((u) => u.locationPriority <= 1).length,
    [users]
  );

  return (
    <main className="min-h-screen bg-[#FAF9F6] px-4 py-8 text-gray-900 sm:px-6">
      <div className="mx-auto w-full max-w-4xl">
        {/* Hero Header */}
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

        {/* Search Bar + Filter Chips */}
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
        </section>

        {/* Section Heading */}
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-1.5 text-base font-bold text-gray-900">
              <span>People who match your interests</span>
              <Sparkles className="h-4 w-4 text-amber-500" />
            </h2>
            <p className="text-xs text-gray-500">
              {userInterests.length > 0
                ? `Based on your shared interests in ${userInterests.slice(0, 3).join(", ")}`
                : "Discover community members near you"}
            </p>
          </div>

          {!loading && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              • Showing{" "}
              {nearbyCount > 0
                ? `${nearbyCount} nearby`
                : `${filteredUsers.length} matches`}
            </span>
          )}
        </div>

        {/* Error Alert */}
        {error && (
          <div
            role="alert"
            className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {/* People List */}
        <DiscoverPeopleGrid
          loading={loading}
          users={filteredUsers}
          sentRequests={sentRequests}
          sendingUserId={sendingUserId}
          onAddFriend={handleAddFriend}
          onCancelFriend={handleCancelFriend}
          onOpenChat={handleOpenChat}
        />
      </div>
    </main>
  );
}