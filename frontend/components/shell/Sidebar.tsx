"use client"

import {
  CalendarClock,
  CircleUser,
  Compass,
  Layers,
  MessagesSquare,
  Settings,
} from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useNotifications } from "@/components/notifications/NotificationContext"
import { useT } from "@/lib/i18n/client"

const items = [
  { href: "/feed", label: "nav.feed", icon: Layers },
  { href: "/map", label: "nav.explore", icon: Compass },
  { href: "/slot", label: "nav.calendar", icon: CalendarClock },
  { href: "/chat", label: "nav.messages", icon: MessagesSquare },
  { href: "/profile", label: "nav.profile", icon: CircleUser },
  { href: "/settings", label: "nav.settings", icon: Settings },
]

const HOME = "/feed"

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppSidebar() {
  const pathname = usePathname()
  const { unreadChatCount } = useNotifications()
  const t = useT()

  const links = items.map(({ href, label: labelKey, icon: Icon }) => {
    const label = t(labelKey)
    const active = isActive(pathname, href)
    const hasUnreadMessages = href === "/chat" && unreadChatCount > 0

    return (
      <Link
        key={href}
        href={href}
        aria-label={
          hasUnreadMessages
            ? t("nav.unreadMessages", { label, count: unreadChatCount })
            : label
        }
        title={label}
        aria-current={active ? "page" : undefined}
        className={`relative flex size-11 items-center justify-center rounded-xl transition-colors ${
          active
            ? "bg-brand/20 text-brand"
            : "text-white/60 hover:bg-white/5 hover:text-white"
        }`}
      >
        <Icon className="size-5" aria-hidden />

        {hasUnreadMessages && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#f8b50e] px-1 text-[0.625rem] font-bold text-[#0b0e12]">
            {unreadChatCount > 99 ? "99+" : unreadChatCount}
          </span>
        )}
      </Link>
    )
  })

  return (
    <>
      <aside className="sticky top-2 hidden h-[calc(100dvh-1rem)] w-19 shrink-0 flex-col items-center justify-between py-4 md:flex">
        <Link
          href={HOME}
          aria-label={t("shell.home")}
          className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-[#171b21]"
        >
          <Image src="/logo.png" alt="" width={28} height={28} />
        </Link>

        <nav
          aria-label={t("nav.main")}
          className="flex flex-col items-center gap-4"
        >
          {links}
        </nav>

        <div className="size-11" aria-hidden />
      </aside>

      <nav
        aria-label={t("nav.main")}
        className="fixed inset-x-2 bottom-2 z-40 flex h-16 items-center justify-around rounded-2xl bg-night px-2 md:hidden"
      >
        {links}
      </nav>
    </>
  )
}