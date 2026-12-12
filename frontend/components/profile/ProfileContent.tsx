"use client"

import { useState, useEffect } from "react"
import { useSearchParams } from "next/navigation"
import { ProfilePosts } from "./ProfilePosts"
import { ProfileBlogs } from "./ProfileBlogs"
import { getMe } from "@/lib/auth"
import { getUserPosts, type ApiPost } from "@/lib/posts"
import { CircleAlert } from "lucide-react"
import type { PublicProfileData } from "@/lib/profile"
import { useT } from "@/lib/i18n/client"

type ProfileTab = "posts" | "blogs"
type ProfileUser = {
  id: string
  username: string
  avatarUrl: string | null
}

export function ProfileContent({ profile }: { profile?: PublicProfileData } = {}) {
  const t = useT()
  const searchParams = useSearchParams()
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts")
  const [user, setUser] = useState<ProfileUser | null>(null)

  const [profilePosts, setProfilePosts] = useState<ApiPost[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState("")
  const restrictedProfile =
    profile && !profile.canViewContent && !profile.isSelf
      ? profile
      : null

  useEffect(() => {
    if (searchParams.has("blog")) {
      setActiveTab("blogs")
    }
  }, [searchParams])


  useEffect(() => {
    let active = true

    if (profile && !profile.canViewContent) {
      return () => {
        active = false
      }
    }

    async function loadProfilePosts() {
      setPostsLoading(true)
      setPostsError("")
      try {
        const current = profile ?? await getMe()
        if (!current) {
          throw new Error(t("profile.loadOwnFailed"))
        }
        if (!active) {
          return
        }
        setUser({ id: current.id, username: current.username, avatarUrl: current.avatarUrl})
        const result = await getUserPosts(current.id)
        if (active)
            setProfilePosts(result.data)
      } catch (error) {
        if (active) {
          setPostsError(error instanceof Error ? error.message : "Could not load posts")
        }
      } finally {
        if (active)
            setPostsLoading(false)
      }
    }

    void loadProfilePosts()
    return () => {
      active = false
    }
  }, [profile])

  const isOwner = profile?.isSelf ?? true

  return (
    <section aria-label={t("profile.content")}>
      <div className="mb-4 flex items-center rounded-xl border border-line bg-white p-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "posts"}
          onClick={() => setActiveTab("posts")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            activeTab === "posts" ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"
          }`}>{t("profile.posts")}</button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "blogs"}
          onClick={() => setActiveTab("blogs")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            activeTab === "blogs" ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"
          }`}
        >{t("profile.blogs")}</button>
      </div>

      {restrictedProfile ? (
        <p className="py-10 text-center text-sm text-ink-muted">
          {activeTab === "posts" ? t("profile.noPosts") : t("profile.noBlogs")}
        </p>
      ) : activeTab === "posts" ? (
      postsLoading ? (<p className="text-sm text-ink-muted">{t("profile.loadingPosts")}</p>) : postsError ? (<p role="alert" className="flex items text-sm items-center gap-1.5 text-danger">
        <CircleAlert className="size-4 shrink-0" aria-hidden/>{postsError}</p>)
        : user ? (
        <ProfilePosts
          posts={profilePosts}
          display="grid"
          author={{ username: user.username, avatarUrl: user.avatarUrl }}
          isOwner={isOwner}
        />
      ) : null
      ) : user ? (
        <ProfileBlogs
          userId={user.id}
          isOwner={isOwner}
          author={{ username: user.username, avatarUrl: user.avatarUrl }}
        />
      ) : postsLoading ? (
          <p className="text-sm text-ink-muted">{t("profile.loading")}</p>
      ) : (
        <p role="alert" className="flex items-center text-sm gap-1.5 text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden/>{t("profile.loadOwnFailed")}</p>
      )}
    </section>
  )
}