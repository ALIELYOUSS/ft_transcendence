import { PlusCircle, SlidersHorizontal } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { buttonStyles } from "@/components/ui/Button"
import { currentUser, profileStats } from "@/lib/mock-data"

export function ProfileHeader() {
  const { firstname, lastname, username, bio, avatarUrl, interests, online } = currentUser
  const stats = [
    { value: profileStats.posts, label: "Posts", gold: false },
    { value: profileStats.followers, label: "Friends", gold: false },
    { value: profileStats.hosted, label: "Meetups Hosted", gold: false },
  ]
  const name = `${firstname} ${lastname}`.trim()
  const initials = name.split(" ").map((w) => w[0]).join("")

  return (
    <section className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_2px_8px_rgba(0,0,0,0.05)] sm:p-8">
      {}
      <div aria-hidden className="pointer-events-none absolute " />

      <div className="relative flex flex-wrap items-start gap-6 sm:gap-8">
        <div className="relative shrink-0">
          <div className="size-24 rounded-full bg-brand p-0.75">
            <div className="relative size-full overflow-hidden rounded-full bg-active">
              {avatarUrl ? (
                <Image src={avatarUrl} alt={name} fill sizes="96px" className="object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-2xl font-semibold">{initials}</span>
              )}
            </div>
          </div>
          {online && <span className="absolute right-1 bottom-1 size-3.5 rounded-full bg-green-500 ring-2 ring-white" title="Online" />}
        </div>

        <div className="min-w-64 flex-1">
          <h1 className="flex items-center gap-1.5 text-[28px] leading-tight font-semibold">
            {name}
          </h1>
          <p className="text-[20px] text-ink-muted font-bold">@{username}</p>

          <ul className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            {stats.map(({ value, label, gold }) => (
              <li key={label} className="flex items-baseline gap-1.5">
                <strong className={`text-lg font-semibold ${gold ? "text-gold" : ""}`}>{value.toLocaleString("en-US")}</strong>
                <span className="text-xs text-ink-muted">{label}</span>
              </li>
            ))}
          </ul>

          <p className="mt-3 max-w-md text-sm leading-6 text-ink-muted">{bio}</p>

          <div className="mt-5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold">Interests &amp; passions</p>
            <div className="flex flex-wrap gap-2">
              {interests.map((interest) => (
                <span key={interest} className="rounded-full border border-brand/40 bg-[#fff8df] px-3 py-1.5 text-xs font-medium text-[#6f5100]">
                  {interest}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:ml-auto">
          <Link href="/settings/profile" className={buttonStyles("outline")}>
            <SlidersHorizontal className="size-4" aria-hidden /> Edit Profile
          </Link>
          <Link href="/slots/new" className={buttonStyles("primary")}>
            <PlusCircle className="size-4" aria-hidden /> Publish a Meet Slot
          </Link>
        </div>
      </div>

    </section>
  )
}
