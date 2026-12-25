"use client"

import { MapPin, SlidersHorizontal, UserMinus, UserPlus, MessageCircle} from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { buttonStyles } from "@/components/ui/Button"
import { useEffect, useState } from "react"
import { CircleAlert } from "lucide-react"
import { apiFetch } from "@/lib/auth"
import { useToast } from "@/components/ui/Toast"
import { getMyProfile, type ProfileData, type ProfileFriendStatus, type PublicProfileData } from "@/lib/profile"
import { useOnlineUsers } from "@/lib/useOnlineUsers"
import { OnlineIndicator } from "@/components/ui/OnlineIndicator"
import { useT } from "@/lib/i18n/client"
import { translateOr } from "@/lib/i18n/config"

type Props = {
  profile?: PublicProfileData
  onFriendshipChanged?: () => Promise<void>
}

type IncomingFriendRequest = {
  id: string
  user: { id: string }
}

function isIncomingFriendRequestList(value: unknown): value is IncomingFriendRequest[] {
  return Array.isArray(value) && value.every((request) =>
    typeof request === "object" &&
    request !== null &&
    "id" in request &&
    typeof request.id === "string" &&
    "user" in request &&
    typeof request.user === "object" &&
    request.user !== null &&
    "id" in request.user &&
    typeof request.user.id === "string"
  )
}

async function ensureResponseOk(response: Response, fallback: string): Promise<unknown> {
  const body: unknown = await response.json().catch(() => null)
  if (response.ok)
    return body

  const message =
    typeof body === "object" && body !== null && "message" in body
      ? body.message
      : undefined
  const errorMessage = Array.isArray(message)
    ? message.filter((item) => typeof item === "string").join(", ")
    : typeof message === "string"
      ? message
      : ""

  throw new Error(errorMessage || fallback)
}

export function ProfileHeader({ profile: publicProfile, onFriendshipChanged }: Props = {}) {
  const t = useT()
  const notify = useToast()
  const onlineUserIds = useOnlineUsers()
  const [ownProfile, setOwnProfile] = useState<ProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [friendStatus, setFriendStatus] = useState<ProfileFriendStatus>(
    publicProfile?.friendStatus ?? "NONE",
  )
  const [updatingFriendship, setUpdatingFriendship] = useState(false)

  useEffect(() => {
    setFriendStatus(publicProfile?.friendStatus ?? "NONE")
  }, [publicProfile?.id, publicProfile?.friendStatus])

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
          setError(error instanceof Error ? error.message : t("profile.loadFailed"))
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
  const isOwnProfile = !publicProfile || publicProfile.isSelf

  if (!publicProfile && loading) {
    return <p className="text-sm text-ink-muted">{t("profile.loading")}</p>}

  if ((!publicProfile && error) || !profile) {
    return (
      <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {error || t("profile.loadFailed")}
      </p>
    )
  }

  const detailedProfile =
    "email" in profile
      ? profile
      : profile.canViewContent ? profile : null
  const name = detailedProfile
    ? [detailedProfile.firstname, detailedProfile.lastname].filter(Boolean).join(" ") || profile.username : profile.username

  const initials = name.split(" ").map((w) => w[0]).join("")
  const interests = detailedProfile ? "email" in detailedProfile
      ? detailedProfile.interests.map((interest) => interest.name)
      : detailedProfile.interests
    : []
  const stats = detailedProfile
    ? [
        { key: "posts", value: detailedProfile._count.posts, label: t("profile.posts") },
        {
          key: "friends",
          value: detailedProfile._count.friends + detailedProfile._count.friendOf,
          label: t("people.friends"),
        },
        { key: "hosted", value: detailedProfile._count.hostedSlots, label: t("profile.hosted") },
      ]
    : []

  async function updateFriendship() {
    if (!publicProfile || publicProfile.isSelf || updatingFriendship)
        return

    setUpdatingFriendship(true)
    try {
      let nextStatus: ProfileFriendStatus
      let successMessage: string

      if (friendStatus === "NONE") {
        const response = await apiFetch(`/friends/requests/${publicProfile.id}`, {
          method: "POST",
        })
        await ensureResponseOk(response, t("discover.requestFailed"))
        nextStatus = "PENDING_SENT"
        successMessage = t("profile.requestSent")
      } else if (friendStatus === "PENDING_SENT") {
        const response = await apiFetch(`/friends/requests/sent/${publicProfile.id}`, {
          method: "DELETE",
        })
        await ensureResponseOk(response, t("discover.cancelFailed"))
        nextStatus = "NONE"
        successMessage = t("profile.requestCancelled")
      } else if (friendStatus === "PENDING_RECEIVED") {
        const listResponse = await apiFetch("/friends/requests/incoming")
        const incoming = await ensureResponseOk(
          listResponse,
          t("people.requestsLoadFailed"),
        )

        if (!isIncomingFriendRequestList(incoming)) {
          throw new Error("Invalid incoming friend requests response")
        }

        const request = incoming.find((item) => item.user.id === publicProfile.id)
        if (!request) {
          throw new Error(t("people.requestNotFound"))
        }

        const response = await apiFetch(`/friends/requests/${request.id}/accept`, {
          method: "PATCH",
        })
        await ensureResponseOk(response, t("people.acceptFailed"))
        nextStatus = "ACCEPTED"
        successMessage = t("profile.requestAccepted")
      } else {
        const response = await apiFetch(`/friends/${publicProfile.id}`, {
          method: "DELETE",
        })
        await ensureResponseOk(response, t("people.removeFailed"))
        nextStatus = "NONE"
        successMessage = t("profile.friendRemoved")
      }

      setFriendStatus(nextStatus)
      try {
        await onFriendshipChanged?.()
      } catch (error) {
        const refreshError = error instanceof Error ? ` ${error.message}` : ""
        notify(`${successMessage}, but the profile could not be refreshed.${refreshError} Reload the page.`)
        return
      }
      notify(successMessage)
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update friendship")
    } finally {
      setUpdatingFriendship(false)
    }
  }

  const friendStatusLabels: Record<ProfileFriendStatus, string> = {
    NONE: t("profile.addFriend"),
    PENDING_SENT: t("common.cancel"),
    PENDING_RECEIVED: t("people.accept"),
    ACCEPTED: t("people.unfriend"),
  }

  return (
    <section className="relative overflow-hidden rounded-2xl bg-white p-6 shadow-[0_2px_8px_rgba(0,0,0,0.05)] sm:p-8">
      {}
      <div aria-hidden className="pointer-events-none absolute " />

      <div className="relative flex flex-wrap items-start gap-6 sm:gap-8">
        <div className="relative shrink-0">
          <div className="relative size-24 rounded-full bg-brand p-0.75">
            <div className="relative size-full overflow-hidden rounded-full bg-active">
              {profile.avatarUrl ? (
                <Image src={profile.avatarUrl} alt={name} unoptimized fill sizes="96px" className="object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-2xl font-semibold">{initials}</span>
              )}
            </div>
            <OnlineIndicator
              username={profile.username}
              isOnline={onlineUserIds.has(profile.id)}
              size="large"
            />
          </div>
        </div>

        <div className="min-w-64 flex-1">
          <h1 className="flex items-center gap-1.5 text-[1.75rem] leading-tight font-semibold">{name}</h1>
          <p className="text-[1.25rem] text-ink-muted font-bold">@{profile.username}</p>

          {detailedProfile && (
            <ul className="mt-4 flex flex-wrap items-baseline gap-x-5 gap-y-1">
              {stats.map(({ key, value, label }) => {
                const content = (
                  <>
                    <strong className="text-lg font-semibold">{value.toLocaleString(t("meta.locale"))}</strong>
                    <span className="text-xs text-ink-muted">{label}</span>
                  </>
                )

                return (
                  <li key={key} className="flex items-baseline gap-1.5">
                    {key === "friends" && isOwnProfile ? (
                      <Link href="/profile/friends" aria-label={t("profile.openFriends")}
                        className="flex items-baseline gap-1.5 rounded-sm hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                        {content}
                      </Link>
                    ) : (
                      content
                    )}
                  </li>
                )
              })}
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
              <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.14em] text-gold">{t("profile.interests")}</p>
              <div className="flex flex-wrap gap-2">
                {interests.map((interest) => (
                  <span key={interest} className="rounded-full border border-brand/40 bg-[#fff8df] px-3 py-1.5 text-xs font-medium text-[#6f5100]">
                    {translateOr(t, `interests.items.${interest}`, interest)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 sm:ml-auto">
          {publicProfile && !publicProfile.isSelf ? (
            <>
              {friendStatus === "ACCEPTED" && (
                <Link
                  href={`/chat?userId=${encodeURIComponent(publicProfile.id)}`}
                  className={buttonStyles("outline")}
                >
                  <MessageCircle className="size-4" aria-hidden />
                  {t("profile.message")}
                </Link>
              )}
              <button
                type="button"
                onClick={updateFriendship}
                disabled={updatingFriendship}
                className={`${buttonStyles("primary")} disabled:cursor-not-allowed disabled:opacity-60`}
              >
                {friendStatus === "NONE" && <UserPlus className="size-4" aria-hidden />}
                {friendStatus === "ACCEPTED" && <UserMinus className="size-4" aria-hidden />}
                {updatingFriendship ? t("people.processing") : friendStatusLabels[friendStatus]}
              </button>
            </>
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
