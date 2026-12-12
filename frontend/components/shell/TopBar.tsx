"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { Bell, Plus, Search, Users, CalendarDays, UserRound, Info, X } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { buttonStyles } from "@/components/ui/Button"
import { useToast } from "@/components/ui/Toast"
import {
  useNotifications,
  type AppNotification,
} from "@/components/notifications/NotificationContext"
import { getMyXoGames } from "@/components/slot/xo-api"
import { AccountMenu } from "./AccMenu"

function formatNotificationDate(date: string) {
  const createdAt = new Date(date)
  const now = new Date()
  const difference = Math.floor((now.getTime() - createdAt.getTime()) / 1000)

  if (Number.isNaN(difference) || difference < 0) return ""

  if (difference < 60) return "Just now"
  if (difference < 3600) return `${Math.floor(difference / 60)}m ago`
  if (difference < 86400) return `${Math.floor(difference / 3600)}h ago`
  if (difference < 604800) return `${Math.floor(difference / 86400)}d ago`

  return createdAt.toLocaleDateString()
}

function NotificationIcon({ type }: { type: string }) {
  if (type.includes("FRIEND")) return <UserRound className="size-5" />
  if (type.includes("SLOT")) return <CalendarDays className="size-5" />
  if (type.includes("GROUP")) return <Users className="size-5" />
  return <Info className="size-5" />
}

function personalizeNotificationText(text: string, username?: string) {
  return username ? text.replace(/\bSomeone\b/g, username) : text
}

export function TopBar() {
  const notify = useToast()
  const router = useRouter()
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false)

  const {
    notifications,
    unreadNotificationCount,
    isLoadingNotifications,
    isLoadingMoreNotifications,
    hasMoreNotifications,
    loadMoreNotifications,
    markNotificationAsRead,
  } = useNotifications()

  const normalNotifications = notifications.filter(
    (notification) => notification.type !== "CHAT"
  )

  const handleNotificationClick = async (notification: AppNotification) => {
    if (!notification.isRead) {
      try {
        await markNotificationAsRead(notification.id)
      } catch (error) {
        console.error("Failed to mark notification as read:", error)
        if (
          notification.type !== "SLOT" ||
          notification.data?.kind !== "xo-invite"
        ) {
          notify("Could not mark notification as read")
        }
      }
    }

    let destination: string | null = null

    if (
      (notification.type === "LIKE" || notification.type === "COMMENT") &&
      notification.data?.postId
    ) {
      destination = `/feed?post=${encodeURIComponent(notification.data.postId)}`
    } else if (
      (notification.type === "LIKE" || notification.type === "COMMENT") &&
      notification.data?.blogId
    ) {
      destination = `/profile?blog=${encodeURIComponent(notification.data.blogId)}`
    } else if (
      notification.type === "FRIEND" &&
      notification.action === "CREATED"
    ) {
      const senderId = notification.actor?.id ?? notification.actorId
      if (senderId) destination = `/profile/${encodeURIComponent(senderId)}`
    } else if (
      notification.type === "SLOT" &&
      notification.data?.kind === "xo-invite" &&
      notification.data.gameId
    ) {
      try {
        const games = await getMyXoGames()
        const game = games.find((item) => item.id === notification.data?.gameId)

        if (!game) {
          notify("The XO game invitation was cancelled.")
          setIsNotificationsOpen(false)
          return
        }

        if (game.status === "CANCELLED") {
          notify("The XO game invitation was cancelled.")
          setIsNotificationsOpen(false)
          return
        }

        destination = `/slot?gameId=${encodeURIComponent(notification.data.gameId)}`
      } catch (error) {
        console.error("Failed to verify XO invitation:", error)
        notify("Could not check the XO invitation.")
        setIsNotificationsOpen(false)
        return
      }
    } else if (notification.type === "SLOT" && notification.data?.slotId) {
      destination = `/slot?slotId=${encodeURIComponent(notification.data.slotId)}`
    }

    if (destination) {
      setIsNotificationsOpen(false)
      router.push(destination)
    }
  }

  return (
    <header className="relative flex h-18 shrink-0 items-center gap-3 border-b border-line px-4 sm:gap-5 sm:px-6">
      <Link
        href="/feed"
        aria-label="WeMeet home"
        className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-night md:hidden"
      >
        <Image src="/logo.png" alt="" width={24} height={24} />
      </Link>

      <form
        role="search"
        className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl border border-[#e8e4d8] bg-[#f8f7f4] px-3.5 focus-within:ring-2 focus-within:ring-brand/30 md:max-w-170"
        onSubmit={(e) => {
          e.preventDefault()
          const q = String(new FormData(e.currentTarget).get("query") ?? "").trim()

          if (!q) {
            notify("Type something to search")
            return
          }

          router.push("/search?q=" + encodeURIComponent(q))
        }}
      >
        <Search className="size-4.5 shrink-0 text-[#837560]" aria-hidden />
        <input
          name="query"
          aria-label="Search"
          placeholder="Search posts and people..."
          className="min-w-0 flex-1 bg-transparent text-sm text-[#504533] outline-none placeholder:text-[#837560]"
        />
      </form>

      <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4">
        <div className="static sm:relative">
          <button
            type="button"
            aria-label={
              unreadNotificationCount > 0
                ? `${unreadNotificationCount} unread notifications`
                : "Notifications"
            }
            aria-expanded={isNotificationsOpen}
            onClick={() => setIsNotificationsOpen((previous) => !previous)}
            className={`relative flex size-10 items-center justify-center rounded-xl hover:bg-tint ${
              isNotificationsOpen ? "bg-tint" : ""
            }`}
          >
            <Bell className="size-5" aria-hidden />

            {unreadNotificationCount > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f8b50e] px-1 text-[10px] font-bold text-[#0b0e12]">
                {unreadNotificationCount > 99 ? "99+" : unreadNotificationCount}
              </span>
            )}
          </button>

          {isNotificationsOpen && (
            <>
              <button
                type="button"
                aria-label="Close notifications"
                className="fixed inset-0 z-40 cursor-default"
                onClick={() => setIsNotificationsOpen(false)}
              />

              <div className="absolute left-3 right-3 top-full z-[1500] mt-3 flex w-auto flex-col overflow-hidden rounded-2xl border border-[#e8e4d8] bg-white shadow-xl sm:left-auto sm:right-0 sm:w-[min(380px,calc(100vw-24px))]">
                <div className="flex items-center justify-between border-b border-[#eeeae0] px-4 py-4">
                  <div>
                    <h2 className="font-semibold text-[#29251e]">
                      Notifications
                    </h2>
                    <p className="mt-0.5 text-xs text-[#837560]">
                      {unreadNotificationCount > 0
                        ? `${unreadNotificationCount} unread notifications`
                        : "You're all caught up"}
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label="Close notifications"
                    onClick={() => setIsNotificationsOpen(false)}
                    className="rounded-lg p-2 text-[#837560] hover:bg-[#f5f3ee]"
                  >
                    <X className="size-4" />
                  </button>
                </div>

                <div className="max-h-[420px] overflow-y-auto">
                  {isLoadingNotifications ? (
                    <div className="px-4 py-10 text-center text-sm text-[#837560]">
                      Loading notifications...
                    </div>
                  ) : normalNotifications.length === 0 ? (
                    <div className="flex flex-col items-center px-4 py-12 text-center">
                      <div className="mb-3 flex size-12 items-center justify-center rounded-full bg-[#f8f7f4] text-[#837560]">
                        <Bell className="size-5" />
                      </div>
                      <p className="text-sm font-medium text-[#29251e]">
                        No notifications yet
                      </p>
                      <p className="mt-1 text-xs text-[#837560]">
                        We'll let you know when something happens.
                      </p>
                    </div>
                  ) : (
                    normalNotifications.map((notification) => (
                      <button
                        key={notification.id}
                        type="button"
                        onClick={() => handleNotificationClick(notification)}
                        className={`flex w-full items-start gap-3 border-b border-[#f0ede6] px-4 py-4 text-left transition hover:bg-[#f8f7f4] ${
                          notification.isRead ? "bg-white" : "bg-[#fff9e9]"
                        }`}
                      >
                        <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#f3efe4] text-[#8b7446]">
                          {notification.actor?.avatarUrl ? (
                            <Image
                              src={notification.actor.avatarUrl}
                              alt=""
                              fill
                              unoptimized
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : notification.actor?.username ? (
                            <span className="text-sm font-semibold">
                              {notification.actor.username
                                .slice(0, 1)
                                .toUpperCase()}
                            </span>
                          ) : (
                            <NotificationIcon type={notification.type} />
                          )}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-sm font-semibold text-[#29251e]">
                              {personalizeNotificationText(
                                notification.title,
                                notification.actor?.username
                              )}
                            </p>

                            {!notification.isRead && (
                              <span className="mt-1.5 size-2 shrink-0 rounded-full bg-[#f8b50e]" />
                            )}
                          </div>

                          <p className="mt-1 text-sm leading-relaxed text-[#6e6557]">
                            {personalizeNotificationText(
                              notification.message,
                              notification.actor?.username
                            )}
                          </p>

                          <p className="mt-2 text-xs text-[#a09685]">
                            {notification.actor?.username
                              ? `${notification.actor.username} · `
                              : ""}
                            {formatNotificationDate(notification.createdAt)}
                          </p>
                        </div>
                      </button>
                    ))
                  )}
                </div>

                {!isLoadingNotifications && (
                  <div className="border-t border-[#eeeae0] px-4 py-3">
                    {hasMoreNotifications ? (
                      <button
                        type="button"
                        onClick={loadMoreNotifications}
                        disabled={isLoadingMoreNotifications}
                        className="w-full rounded-lg py-2 text-center text-sm font-medium text-[#8b6a13] transition hover:bg-[#fff9e9] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {isLoadingMoreNotifications
                          ? "Loading older notifications..."
                          : "Load older notifications"}
                      </button>
                    ) : (
                      <p className="text-center text-xs text-[#a09685]">
                        You're viewing your latest notifications
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        <Link href="/slot" className={buttonStyles("primary")}>
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Propose Slot</span>
        </Link>

        <AccountMenu />
      </div>
    </header>
  )
}

