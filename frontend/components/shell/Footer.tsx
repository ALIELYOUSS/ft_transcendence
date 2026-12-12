"use client"

import Link from "next/link"
import { useT } from "@/lib/i18n/client"

// The subject requires the Privacy Policy and Terms of Service to be easy to reach
// from anywhere in the app: this footer is on every page of the shell.
const legalLinks = [
  { href: "/privacy", label: "auth.privacy" },
  { href: "/terms", label: "auth.terms" },
]

export function Footer() {
  const t = useT()
  return (
    <footer className="flex min-h-12 flex-col items-center justify-between gap-3 px-6 py-4 font-medium text-sm text-ink-muted sm:flex-row sm:px-12">
      <p>{t("footer.tagline", { year: new Date().getFullYear() })}</p>
      <nav aria-label={t("footer.legal")} className="flex items-center gap-4">
        {legalLinks.map((link, index) => (
          <span key={link.href} className="contents">
            {index > 0 && <span aria-hidden className="text-[#d5c4ac]">·</span>}
            <Link href={link.href} className="hover:text-ink hover:underline">
              {t(link.label)}
            </Link>
          </span>
        ))}
      </nav>
    </footer>
  )
}
