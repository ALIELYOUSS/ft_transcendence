"use client"

import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { LogOut } from "lucide-react"
import { logout } from "@/lib/auth"
import { type ProfileData, getMyProfile} from "@/lib/profile"
import { useT } from "@/lib/i18n/client"

export function AccountMenu() {
  const router = useRouter()
  const t = useT()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const [userLoading, setUserLoading] = useState(true)
  const [user, setUser] = useState<ProfileData | null>(null)
  const [loadError, setLoadError] = useState("")

  useEffect(() => {
    let active = true

    async function loadUser() {
      try {
        const profile = await getMyProfile()
        if (active) setUser(profile)
      } catch (error) {
        if (active) {
          setLoadError(error instanceof Error ? error.message : t("shell.profileLoadFailed"))}
      } finally {
        if (active)
          setUserLoading(false)
      }
    }

    function closeOnOutsideClick(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener("mousedown", closeOnOutsideClick)

    void loadUser()

    return () => {
      active = false
      document.removeEventListener("mousedown", closeOnOutsideClick)
    }
  }, [])

  const name = user ? user.username : ""
  const initials = name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()
  const closeMenu = () => setOpen(false)

  return (
    <div ref={menuRef} className="relative">
      <button type="button" aria-label={t("shell.accountMenu")} aria-expanded={open} onClick={() => setOpen((value) => !value)} className="flex size-10 items-center justify-center overflow-hidden rounded-full bg-active" >
        {user?.avatarUrl ? (
          <Image src={user.avatarUrl} alt={name} unoptimized width={40} height={40} className="size-full object-cover" />
        ) : (
          <span className="text-sm font-semibold flex" aria-hidden>{initials}</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-2000 mt-3 w-72 overflow-hidden rounded-2xl border border-line bg-white shadow-xl">
          <div className="border-b border-line p-5">
            <div className="flex items-center gap-3">
              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active ">
                {user?.avatarUrl ? (
                  <Image src={user.avatarUrl} alt={name} unoptimized width={48} height={48} className="size-full object-cover" />
                ) : (
                  <span className="flex size-full items-center justify-center text-sm font-semibold" aria-hidden>{initials}</span>
                )}
              </div>
              <div className="min-w-0">
                <p className="truncate font-semibold text-ink">{name}</p>
                <p className="truncate text-xs text-ink-muted"> {user?.email ?? ""} </p>
              </div>
            </div>
            {user && (
              <p className="mt-3 text-ink-muted font-semibold"> @{user.username}</p>)}
          </div>
          {loadError && (
            <p role="alert" className="border-b border-line px-5 py-3 text-sm text-danger"> {loadError}</p>)}

          <nav className="grid gap-1 p-2">
            <Link href="/profile" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm hover:bg-[#fff3b0]">
              {t("nav.profile")}
            </Link>
            <Link href="/slot" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm hover:bg-[#fff3b0]">
              {t("nav.slots")}
            </Link>
            <Link href="/chat" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm hover:bg-[#fff3b0]">
              {t("nav.messages")}
            </Link>
            <Link href="/settings/profile" onClick={closeMenu} className="rounded-xl px-3 py-3 text-sm hover:bg-[#fff3b0]">
              {t("nav.settings")}
            </Link>
          </nav>
          <div className="border-t border-line p-2">
            <button type="button" onClick={async () => {
                closeMenu()
                await logout()
                router.replace("/auth/login")
              }}
              className="flex w-full items-center gap-2 rounded-xl px-3 py-3 text-sm text-danger hover:bg-red-50">

            <LogOut className="size-4" />
              {t("shell.logout")}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
