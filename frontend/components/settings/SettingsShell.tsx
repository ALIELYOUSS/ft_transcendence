"use client"

import { ArrowUpRight, LogOut } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import type { ReactNode } from "react"
import { buttonStyles } from "@/components/ui/Button"
import { SETTINGS_SECTIONS } from "@/lib/settings"
import { logout } from "@/lib/auth"

export function SettingsShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const current = SETTINGS_SECTIONS.find((s) => pathname.startsWith(`/settings/${s.slug}`)) ?? SETTINGS_SECTIONS[0]
  const router = useRouter()
  async function signout() {
    await logout()
    router.replace("/auth/login")
  }

  return (
    <>
      <section className="flex items-center justify-between gap-5">
        <div>
          <h1 className="text-[28px] font-semibold">{current.label}</h1>
        </div>
        <Link href="/s_profile" className={buttonStyles("outline")}>
          <ArrowUpRight className="size-4" aria-hidden />
          <span className="hidden sm:inline">View profile</span>
        </Link>
      </section>

      <div className="grid items-start gap-7 lg:grid-cols-[216px_minmax(0,1fr)]">
        <aside className="flex flex-col gap-6">
          <nav aria-label="Settings">
            <p className="mb-1.5 text-[12px] font-semibold text-subtle">YOUR PREFERENCES</p>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-1">
              {SETTINGS_SECTIONS.map(({ slug, label, icon: Icon }) => {
                const active = slug === current.slug
                return (
                  <Link
                    key={slug}
                    href={`/settings/${slug}`}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-11 items-center gap-3 rounded-[10px] px-3 text-[14px] ${active ? "bg-active font-semibold text-ink" : "text-ink-muted hover:bg-[#fff3b0]/80"}`}
                  >
                    <Icon className={`size-4.5 ${active ? "text-gold" : ""}`} aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{label}</span>
                    {active && <span className="size-2 rounded-full bg-brand" />}
                  </Link>
                )
              })}
            </div>
          </nav>
          <button type="button" onClick={signout} className="hidden items-center gap-2.5 px-3 text-[13px] text-danger lg:flex">
            <LogOut className="size-4.5" aria-hidden /> Log Out
          </button>
        </aside>
        <div className="min-w-0">{children}</div>
      </div>
    </>
  )
}
