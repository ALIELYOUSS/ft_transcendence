"use client"

import { Bell, Plus, Search } from "lucide-react"
import Image from "next/image"
import Link from "next/link"
import { buttonStyles } from "@/components/ui/Button"
import { useToast } from "@/components/ui/Toast"
import { AccountMenu } from "./AccMenu"

export function TopBar() {
  const notify = useToast()

  return (
    // Fixed height + items-center: everything in the bar sits on the same middle line.
    <header className="flex h-18 shrink-0 items-center gap-3 border-b border-line px-4 sm:gap-5 sm:px-6">
      {/* On phones the sidebar is hidden, so the logo lives here. */}
      <Link href="/feed" aria-label="WeMeet home" className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-night md:hidden">
        <Image src="/logo.png" alt="" width={24} height={24} />
      </Link>

      <form
        role="search"
        className="flex h-11 min-w-0 flex-1 items-center gap-3 rounded-xl border border-[#e8e4d8] bg-[#f8f7f4] px-3.5 focus-within:ring-2 focus-within:ring-brand/30 md:max-w-170"
        onSubmit={(e) => {
          e.preventDefault()
          const q = String(new FormData(e.currentTarget).get("query") ?? "").trim()
          notify(q ? `Searching for “${q}”` : "Type something to search")
        }}
      >
        <Search className="size-4.5 shrink-0 text-[#837560]" aria-hidden />
        <input name="query" aria-label="Search" placeholder="Search people, circles, topics..." className="min-w-0 flex-1 bg-transparent text-sm text-[#504533] outline-none placeholder:text-[#837560]" />
      </form>

      <div className="ml-auto flex shrink-0 items-center gap-3 sm:gap-4">
        <button type="button" aria-label="Notifications" className="relative flex size-10 items-center justify-center rounded-xl hover:bg-tint" onClick={() => notify("One new notification")}>
          <Bell className="size-5" aria-hidden />
          <span className="absolute top-2 right-2 size-2 rounded-full bg-brand" />
        </button>
        {/* Proposing a slot happens on the calendar page. */}
        <Link href="/slot" className={buttonStyles("primary")}>
          <Plus className="size-4" aria-hidden />
          <span className="hidden sm:inline">Propose Slot</span>
        </Link>
        <AccountMenu />
      </div>
    </header>
  )
}
