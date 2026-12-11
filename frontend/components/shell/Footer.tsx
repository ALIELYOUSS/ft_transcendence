import Link from "next/link"

// The subject requires the Privacy Policy and Terms of Service to be easy to reach
// from anywhere in the app: this footer is on every page of the shell.
const legalLinks = [
  { href: "/privacy", label: "Privacy Policy" },
  { href: "/terms", label: "Terms of Service" },
]

export function Footer() {
  return (
    <footer className="flex min-h-12 flex-col items-center justify-between gap-3 px-6 py-4 font-medium text-sm text-ink-muted sm:flex-row sm:px-12">
      <p>© {new Date().getFullYear()} WeMeet. Built for meaningful connection.</p>
      <nav aria-label="Legal" className="flex items-center gap-4">
        {legalLinks.map((link, index) => (
          <span key={link.href} className="contents">
            {index > 0 && <span aria-hidden className="text-[#d5c4ac]">·</span>}
            <Link href={link.href} className="hover:text-ink hover:underline">
              {link.label}
            </Link>
          </span>
        ))}
      </nav>
    </footer>
  )
}
