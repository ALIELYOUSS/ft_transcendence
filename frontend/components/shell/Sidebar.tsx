"use client"

import { CalendarClock, CircleUser, Compass, Layers, MessagesSquare, Settings } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"

// One entry per page. Change a link here and both the desktop sidebar
// and the mobile bottom bar follow.
const items = [
  { href: "/feed", label: "Feed", icon: Layers },
  { href: "/map", label: "Explore", icon: Compass },
  { href: "/slot", label: "Calendar", icon: CalendarClock },
  { href: "/chat", label: "Messages", icon: MessagesSquare, unread: true },
  { href: "/s_profile", label: "Profile", icon: CircleUser },
  { href: "/settings", label: "Settings", icon: Settings },
]

// The logo takes you home: the feed.
const HOME = "/feed"

function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`)
}

export function AppSidebar() {
  const pathname = usePathname()

  const links = items.map(({ href, label, icon: Icon, unread }) => {
    const active = isActive(pathname, href)
    return (
      <Link
        key={href}
        href={href}
        aria-label={label}
        title={label}
        aria-current={active ? "page" : undefined}
        className={`relative flex size-11 items-center justify-center rounded-xl transition-colors ${
          active ? "bg-brand/20 text-brand" : "text-white/60 hover:bg-white/5 hover:text-white"
        }`}
      >
        <Icon className="size-5" aria-hidden />
        {unread && <span className="absolute top-2 right-2 size-2 rounded-full bg-brand" />}
      </Link>
    )
  })

  return (
    <>
      {/* Desktop: a column that stays on screen while the page scrolls (sticky + screen height),
          so the icons are centred in the window, not in the whole page. */}
      <aside className="sticky top-2 hidden h-[calc(100dvh-1rem)] w-19 shrink-0 flex-col items-center justify-between py-4 md:flex">
        <Link
          href={HOME}
          aria-label="WeMeet home"
          className="flex size-11 items-center justify-center rounded-xl border border-white/10 bg-[#171b21]"
        >
          <Image src="/logo.png" alt="" width={28} height={28} />
        </Link>
        <nav aria-label="Main navigation" className="flex flex-col items-center gap-4">
          {links}
        </nav>
        {/* Same size as the logo, so the icons stay exactly in the middle. */}
        <div className="size-11" aria-hidden />
      </aside>

      {/* Phone: the same links as a bar at the bottom of the screen. */}
      <nav
        aria-label="Main navigation"
        className="fixed inset-x-2 bottom-2 z-40 flex h-16 items-center justify-around rounded-2xl bg-night px-2 md:hidden"
      >
        {links}
      </nav>
    </>
  )
}
