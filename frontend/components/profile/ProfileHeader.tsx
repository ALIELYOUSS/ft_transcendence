"use client"

import { Check, MapPin, SlidersHorizontal, UserPlus } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { buttonStyles } from "@/components/ui/Button"
import { useEffect, useState } from "react"
import { CircleAlert } from "lucide-react"
import { apiFetch } from "@/lib/auth"
import { useToast } from "@/components/ui/Toast"
import { getMyProfile, type ProfileData, type ProfileFriendStatus, type PublicProfileData } from "@/lib/profile"

type Props = { profile?: PublicProfileData }

export function ProfileHeader({ profile: publicProfile }: Props = {}) {
  const notify = useToast()
  const [ownProfile, setOwnProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [friendStatus, setFriendStatus] = useState<ProfileFriendStatus>(
    publicProfile?.friendStatus ?? "NONE",
  )
  const [sendingRequest, setSendingRequest] = useState(false)

  useEffect(() => {
    if (publicProfile) {
      return
    }

    let active = true

    async function loadProfile() {
      try {
        const data = await getMyProfile()
        if (active)
            setOwnProfile(data)
      }catch(error){
        if (active)
          setError(error instanceof Error ? error.message : "Could not load profile")
      }finally{
        if (active)
            setLoading(false)
      }
  }

    void loadProfile()
    return () => { 
      active = false
    }
  }, [publicProfile])

  const profile = publicProfile ?? ownProfile

  if (!publicProfile && loading) {
    return <p className="text-sm text-ink-muted">loading profile...</p>}

  if ((!publicProfile && error) || !profile) {
    return (
      <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {error || "Could not load profile"}
      </p>
    )
  }

  const detailedProfile =
    "email" in profile
      ? profile
      : profile.canViewContent || profile.profileVisibility === "PRIVATE" ? profile : null
  const name = detailedProfile
    ? [detailedProfile.firstname, detailedProfile.lastname].filter(Boolean).join(" ") || profile.username : profile.username
  
  const initials = name.split(" ").map((w) => w[0]).join("")
  const interests = detailedProfile ? "email" in detailedProfile
      ? detailedProfile.interests.map((interest) => interest.name)
      : detailedProfile.interests
    : []
  const stats = detailedProfile
    ? [
        { value: detailedProfile._count.posts, label: "Posts" },
        {
          value: detailedProfile._count.friends + detailedProfile._count.friendOf,
          label: "Friends",
        },
        { value: detailedProfile._count.hostedSlots, label: "Meetups Hosted" },
      ]
    : []

  async function sendFriendRequest() {
    if ( !publicProfile || publicProfile.isSelf || friendStatus !== "NONE" || sendingRequest)
        return

    setSendingRequest(true)
    try {
      const response = await apiFetch(`/friends/requests/${publicProfile.id}`, {
        method: "POST",
      })
      const body: unknown = await response.json().catch(() => null)
      const message =
        typeof body === "object" && body !== null && "message" in body
          ? body.message
          : undefined

      if (!response.ok) {
        const errorMessage = Array.isArray(message)
          ? message.filter((item) => typeof item === "string").join(", ")
          : typeof message === "string"
            ? message
            : ""
        throw new Error(errorMessage || "Could not send friend request")
      }

      setFriendStatus("PENDING_SENT")
      notify("Friend request sent")
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not send friend request")
    } finally {
      setSendingRequest(false)
    }
  }

  const friendStatusLabels: Record<ProfileFriendStatus, string> = {
    NONE: "Add Friend",
    PENDING_SENT: "Request Sent",
    PENDING_RECEIVED: "Request Received",
    ACCEPTED: "Friends",
  }

  return (
    <section className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_2px_8px_rgba(0,0,0,0.05)] sm:p-8">
      {}
      <div aria-hidden className="pointer-events-none absolute " />

      <div className="relative flex flex-wrap items-start gap-6 sm:gap-8">
        <div className="relative shrink-0">
          <div className="size-24 rounded-full bg-brand p-0.75">
            <div className="relative size-full overflow-hidden rounded-full bg-active">
              {profile.avatarUrl ? (
                <Image src={profile.avatarUrl} alt={name} unoptimized fill sizes="96px" className="object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-2xl font-semibold">{initials}</span>
              )}
            </div>
          </div>
        </div>

        <div className="min-w-64 flex-1">
          <h1 className="flex items-center gap-1.5 text-[28px] leading-tight font-semibold">{name}</h1>
          <p className="text-[20px] text-ink-muted font-bold">@{profile.username}</p>

          {detailedProfile && (
            <ul className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {stats.map(({ value, label }) => (
                <li key={label} className="flex items-baseline gap-1.5">
                  <strong className="text-lg font-semibold">{value.toLocaleString("en-US")}</strong>
                  <span className="text-xs text-ink-muted">{label}</span>
                </li>
              ))}
            </ul>
          )}

          {detailedProfile?.bio && (
            <p className="mt-4 text-base leading-7 font-medium text-ink-muted">
              {detailedProfile.bio}</p>
          )}

          {detailedProfile && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-muted">
              {detailedProfile.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="size-4 shrink-0" aria-hidden />
                  {detailedProfile.location}
                </span>
              )}
              {detailedProfile.website && (
                <a
                  href={detailedProfile.website}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all underline underline-offset-2 hover:text-ink"
                >
                  {detailedProfile.website}
                </a>
              )}
            </div>
          )}

          {detailedProfile && (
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
          )}
        </div>

        <div className="flex flex-col gap-3 sm:ml-auto">
          {publicProfile && !publicProfile.isSelf ? (
            <button
              type="button"
              onClick={sendFriendRequest}
              disabled={friendStatus !== "NONE" || sendingRequest}
              className={`${buttonStyles("primary")} disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {friendStatus === "NONE" ? (
                <UserPlus className="size-4" aria-hidden />
              ) : (
                <Check className="size-4" aria-hidden />
              )}
              {sendingRequest ? "Sending..." : friendStatusLabels[friendStatus]}
            </button>
          ) : (
            <Link href="/settings/profile" className={buttonStyles("primary")}>
              <SlidersHorizontal className="size-4" aria-hidden /> Edit Profile
            </Link>
          )}
        </div>
      </div>

    </section>
  )
}
