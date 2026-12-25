"use client"

import { useEffect, useState } from "react"
import { ArrowLeft, CircleAlert, Search } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { OnlineIndicator } from "@/components/ui/OnlineIndicator"
import { inputClass } from "@/components/ui/Field"
import { useT } from "@/lib/i18n/client"
import { getFriends, type Friend } from "@/lib/friends"
import { useOnlineUsers } from "@/lib/useOnlineUsers"

function initials(username: string): string {
  return username.split(/[\s._-]+/).filter(Boolean).map((part) => part[0]).join("").slice(0, 2).toUpperCase()
}

export function ProfileFriends() {
  const t = useT()
  const onlineUserIds = useOnlineUsers()
  const [friends, setFriends] = useState<Friend[]>([])
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let active = true

    async function loadFriends() {
      setLoading(true)
      setError("")

      try {
        const result = await getFriends()
        if (active) setFriends(result)
      } catch (error) {
        if (active) {
          setError(error instanceof Error ? error.message : t("profile.friendsLoadFailed"))
        }
      } finally {
        if (active)
          setLoading(false)
      }
    }

    void loadFriends()
    return () => {
      active = false
    }
  }, [retryCount, t])

  const normalizedQuery = query.trim().toLocaleLowerCase()
  const filteredFriends = friends.filter((friend) =>
    friend.username.toLocaleLowerCase().includes(normalizedQuery),
  )

  return (
    <section className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <header className="flex flex-wrap items-center gap-4">
        <Link href="/profile" aria-label={t("profile.backToProfile")}
          className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-ink-muted transition hover:bg-tint hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
          <ArrowLeft className="size-4" aria-hidden />
        </Link>
        <div>
          <h1 className="text-2xl font-semibold text-ink">
            {t("profile.friendsTitle")}
          </h1>
          {!error && (
            <p className="text-sm text-ink-muted">
              {loading ? t("common.loading") : t("profile.friendsCount", { count: friends.length })}
            </p>
          )}
        </div>
      </header>

      <label className="relative block w-full max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-muted" aria-hidden />
        <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("profile.searchFriends")} aria-label={t("profile.searchFriends")} className={`${inputClass} h-10 pl-10`}/>
      </label>

      {loading ? (
        <p className="text-sm text-ink-muted" role="status"> {t("profile.loadingFriends")}</p>
      ) : error ? (
        <div className="flex flex-wrap items-center gap-3" role="alert">
          <p className="flex items-center gap-1.5 text-sm text-danger">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {error}
          </p>
          <button type="button" onClick={() => setRetryCount((count) => count + 1)} className="text-sm font-semibold text-ink underline underline-offset-2">
            {t("common.retry")}
          </button>
        </div>
      ) : friends.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-5 py-10 text-center text-sm text-ink-muted">
          {t("profile.noFriends")}
        </p>
      ) : filteredFriends.length === 0 ? (
        <p className="rounded-2xl border border-line bg-white px-5 py-10 text-center text-sm text-ink-muted">
          {t("profile.noFriendsMatch")}
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredFriends.map((friend) => {
            const isOnline = onlineUserIds.has(friend.id)

            return (
              <li key={friend.id}>
                <Link
                  href={`/profile/${encodeURIComponent(friend.id)}`}
                  className="flex min-w-0 items-center gap-3 rounded-2xl border border-line bg-white p-4 shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition hover:border-brand/50 hover:bg-tint focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                >
                  <div className="relative size-12 shrink-0 rounded-full bg-active">
                    {friend.avatarUrl ? (
                      <Image src={friend.avatarUrl} alt="" unoptimized fill sizes="48px" className="rounded-full object-cover"/>
                    ) : (
                      <span aria-hidden className="flex size-full items-center justify-center rounded-full text-sm font-semibold text-ink" >
                        {initials(friend.username)}
                      </span>
                    )}
                    <OnlineIndicator username={friend.username} isOnline={isOnline} />
                  </div>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold text-ink">@{friend.username}</span>
                    <span className="block text-xs text-ink-muted">
                      {isOnline ? t("profile.online") : t("profile.offline")}
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
