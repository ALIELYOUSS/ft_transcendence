"use client"

import { useState, useEffect } from "react"
import { ProfilePosts } from "./ProfilePosts"
import { ProfileBlogs } from "./ProfileBlogs"
import { getMe } from "@/lib/auth"
import { getUserPosts, type ApiPost } from "@/lib/posts"
import { CircleAlert } from "lucide-react"
import type { PublicProfileData } from "@/lib/profile"

type ProfileTab = "posts" | "blogs"
type ProfileUser = {
  id: string
  username: string
  avatarUrl: string | null
}

export function ProfileContent({ profile }: { profile?: PublicProfileData } = {}) {
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts")
  const [user, setUser] = useState<ProfileUser | null>(null)

  const [profilePosts, setProfilePosts] = useState<ApiPost[]>([])
  const [postsLoading, setPostsLoading] = useState(true)
  const [postsError, setPostsError] = useState("")
  const privateProfile =
    profile?.profileVisibility === "PRIVATE" && !profile.isSelf ? profile : null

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
          throw new Error("Could not load your profile")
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

  if (profile && !profile.canViewContent && !privateProfile) {
    return (
      <p className="rounded-xl border border-line bg-white px-5 py-4 text-sm text-ink-muted">
        Send a friend request and wait for it to be accepted to see this profile&apos;s posts and blogs.
      </p>
    )
  }

  return (
    <section aria-label="Profile content">
      <div className="mb-4 flex items-center rounded-xl border border-line bg-white p-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "posts"}
          onClick={() => setActiveTab("posts")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            activeTab === "posts" ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"
          }`}>Posts</button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "blogs"}
          onClick={() => setActiveTab("blogs")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            activeTab === "blogs" ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"
          }`}
        >Blogs</button>
      </div>

      {privateProfile ? (
        activeTab === "posts" ? (
          <ProfilePosts
            posts={[]}
            display="grid"
            author={{ username: privateProfile.username, avatarUrl: privateProfile.avatarUrl }}
            isOwner={false}
          />
        ) : (
          <p className="py-10 text-center text-sm text-ink-muted">No blogs yet.</p>
        )
      ) : activeTab === "posts" ? (
      postsLoading ? (<p className="text-sm text-ink-muted">loading posts...</p>) : postsError ? (<p role="alert" className="flex items text-sm items-center gap-1.5 text-danger">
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
          <p className="text-sm text-ink-muted">loading profile...</p>
      ) : (
        <p role="alert" className="flex items-center text-sm gap-1.5 text-danger">
          <CircleAlert className="size-4 shrink-0" aria-hidden/>Could not load your profile</p>
      )}
    </section>
  )
}