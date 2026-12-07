"use client"

import { useState, useEffect } from "react"
import { ProfilePosts } from "./ProfilePosts"
import { ProfileBlogs } from "./ProfileBlogs"
import { currentUser, posts } from "@/lib/mock-data"
import { getMe, type User } from "@/lib/auth"
import { CircleAlert } from "lucide-react"

type ProfileTab = "posts" | "blogs"

export function ProfileContent() {
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts")
  const [user, setUser] = useState<User | null>(null)

  useEffect(() => {
    let active = true
    void getMe().then((result) => {
      if (active)
          setUser(result)
    })
    return () => {
      active = false
    }
  })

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
          }`}
        >
          Posts
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "blogs"}
          onClick={() => setActiveTab("blogs")}
          className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
            activeTab === "blogs" ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"
          }`}
        >
          Blogs
        </button>
      </div>

      {activeTab === "posts" ? (
      <ProfilePosts posts={posts} display="grid" author={{ username: currentUser.username, avatarUrl: currentUser.avatarUrl }}/>
      ) : user ? (
        <ProfileBlogs userId={user.id} isOwner={true} author={{ username: user.username, avatarUrl: user.avatarUrl }}/>
      ) : (
        <p role="alert"><CircleAlert className="size-4 shrink-0" aria-hidden/>Could not load your profile.</p>
      )}
    </section>
  )
}