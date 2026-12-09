"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PostCard } from "@/components/feed/post_card";
import { DiscoverPeopleGrid } from "@/components/discover/DiscoverPeopleGrid";
import type { DiscoverUser } from "@/components/discover/DiscoverPersonCard";
import { apiFetch, getMe } from "@/lib/auth";

interface BackendPost {
  id: string;
  content: string | null;
  imageUrl: string | null;
  images?: { fileUrl: string }[];
  createdAt: string;
  user: { id: string; username: string; avatarUrl: string | null };
  _count: { likes: number; comments: number };
}

type Tab = "posts" | "people";
type PostSort = "createdAt" | "likes" | "comments";

export function SearchResults() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim().slice(0, 100);

  const [tab, setTab] = useState<Tab>("posts");
  const [sort, setSort] = useState<PostSort>("createdAt");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [users, setUsers] = useState<DiscoverUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [sendingUserId, setSendingUserId] = useState<string | null>(null);

  useEffect(() => {
    getMe()
      .then((user) => setCurrentUserId(user?.id ?? null))
      .catch(() => {});
  }, []);

  // back to page 1 when the query, the tab or the sort changes
  useEffect(() => {
    setPage(1);
  }, [q, tab, sort]);

  useEffect(() => {
    if (!q) {
      setPosts([]);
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
          limit: tab === "posts" ? "10" : "12",
        });

        let path = "/users/discover?" + params.toString();
        if (tab === "posts") {
          params.set("sort", sort);
          path = "/posts?" + params.toString();
        }

        const response = await apiFetch(path);

        if (!response.ok) {
          throw new Error("Search failed (" + response.status + ")");
        }

        const result = await response.json();
        const list = Array.isArray(result) ? result : (result.data ?? []);

        if (!active) return;

        if (tab === "posts") {
          setPosts(list);
        } else {
          setUsers(list);
          setSentRequests(
            list
              .filter(
                (u: DiscoverUser) => u.friendStatus === "PENDING_SENT"
              )
              .map((u: DiscoverUser) => u.id)
          );
        }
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
  }, [q, tab, sort, page]);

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
          err instanceof Error ? err.message : "Could not remove friend."
        );
      } finally {
        setSendingUserId(null);
      }
    }

  function handleOpenChat(person: DiscoverUser) {
    router.push("/chat?user=" + encodeURIComponent(person.username));
  }

  function handleDeletePost(postId: string) {
    setPosts((prev) => prev.filter((item) => item.id !== postId));
  }

  const tabClass = (name: Tab) =>
    "rounded-full px-4 py-1.5 text-xs font-bold transition " +
    (tab === name
      ? "bg-amber-400 text-gray-950"
      : "border border-gray-200 bg-white text-gray-600 hover:border-amber-300");

  return (
    <main className="min-h-screen bg-[#F8F9FA] px-4 pb-16 pt-6 text-gray-900 sm:px-6">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-5">
        <header>
          <h1 className="text-2xl font-extrabold tracking-tight">Search</h1>
          <p className="mt-1 text-sm text-gray-500">
            {q
              ? total + " results for \u201C" + q + "\u201D"
              : "Type something in the search bar to find posts and people."}
          </p>
        </header>

        {q && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                className={tabClass("posts")}
                onClick={() => setTab("posts")}
              >
                Posts
              </button>
              <button
                type="button"
                className={tabClass("people")}
                onClick={() => setTab("people")}
              >
                People
              </button>
            </div>

            {tab === "posts" && (
              <div className="flex items-center gap-2 text-xs text-gray-500">
                <label htmlFor="search-sort">Sort by</label>
                <select
                  id="search-sort"
                  value={sort}
                  onChange={(e) => setSort(e.target.value as PostSort)}
                  className="rounded-lg border border-gray-200 bg-white px-2 py-1 text-xs text-gray-700 outline-none focus:border-amber-400"
                >
                  <option value="createdAt">Newest</option>
                  <option value="likes">Most liked</option>
                  <option value="comments">Most commented</option>
                </select>
              </div>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700"
          >
            {error}
          </div>
        )}

        {q && tab === "posts" && (
          <>
            {loading && (
              <p className="text-center text-gray-500">Searching...</p>
            )}
            {!loading && !error && posts.length === 0 && (
              <p className="text-center text-gray-500">No posts found.</p>
            )}
            {!loading &&
              posts.map((post) => (
                <PostCard
                  key={post.id}
                  postId={post.id}
                  userId={post.user.id}
                  avatarUrl={post.user.avatarUrl}
                  caption={post.content ?? ""}
                  imageUrl={post.imageUrl}
                  images={post.images?.map((image) => image.fileUrl) ?? []}
                  tags={[]}
                  username={post.user.username}
                  createdAt={post.createdAt}
                  initialLikes={post._count?.likes ?? 0}
                  initialComments={post._count?.comments ?? 0}
                  isOwner={post.user.id === currentUserId}
                  onDelete={handleDeletePost}
                  onTagClick={() => {}}
                />
              ))}
          </>
        )}

        {q && tab === "people" && (
          <>
            {!loading && !error && users.length === 0 && (
              <p className="text-center text-gray-500">No people found.</p>
            )}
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
          </>
        )}

        {q && !loading && totalPages > 1 && (
          <nav
            aria-label="Pagination"
            className="mt-2 flex items-center justify-center gap-3 text-sm"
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
              Page {page} of {totalPages}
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
