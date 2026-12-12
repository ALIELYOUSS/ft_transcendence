"use client"

import { Suspense, useEffect, useState } from "react"
import { CircleAlert } from "lucide-react"
import { ProfileContent } from "./ProfileContent"
import { ProfileHeader } from "./ProfileHeader"
import { getPublicProfile, type PublicProfileData } from "@/lib/profile"
import { useT } from "@/lib/i18n/client"

export function PublicProfile({ userId }: { userId: string }) {
  const t = useT()
  const [profile, setProfile] = useState<PublicProfileData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true

    async function load() {
      try {
        const data = await getPublicProfile(userId)
        if (active)
          setProfile(data)
      } catch (error) {
        if (active) {
          setError(error instanceof Error ? error.message : "Could not load profile")
        }
      } finally {
        if (active)
          setLoading(false)
      }
    }
  load()
  return () => {
    active = false
  }
  },[userId])

  async function refreshPublicProfile() {
    const updatedProfile = await getPublicProfile(userId)
    setProfile(updatedProfile)
  }

  if (loading) {
    return <p className="text-sm text-ink-muted">{t("profile.loading")}</p>
  }

  if (error || !profile) {
    return (
      <p role="alert" className="flex items-center gap-1.5 text-sm text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden />  {error || "Could not load profile"}</p>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <ProfileHeader
        profile={profile}
        onFriendshipChanged={refreshPublicProfile}
      />
      <Suspense fallback={<p className="text-sm text-ink-muted">{t("profile.loadingContent")}</p>}>
        <ProfileContent profile={profile} />
      </Suspense>
    </div>
  )
}
