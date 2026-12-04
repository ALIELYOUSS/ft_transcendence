"use client"

import { useState } from "react"
import { blogPosts, currentUser } from "@/lib/mock-data"
import { ProfileBlogViewer } from "./ProfileBlogViewer"

export function ProfileBlogs() {
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <>
      <ul className="grid gap-3.5 md:grid-cols-2" aria-label="Blog posts">
        {blogPosts.map((post, index) => (
          <li key={post.id}>
            <button
              type="button"
              onClick={() => setOpenIndex(index)}
              aria-label={`Open blog post: ${post.title}`}
              className="flex h-full min-h-64 w-full flex-col rounded-2xl border border-line bg-white p-5 text-left shadow-[0_2px_8px_rgba(0,0,0,0.05)] transition hover:border-brand/50 hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand sm:p-6"
            >
              <div className="mb-5 flex items-start justify-between gap-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">{post.category}</p>
                <time className="shrink-0 text-xs text-subtle">{post.date}</time>
              </div>

              <h2 className="text-xl leading-snug font-semibold text-ink sm:text-[22px]">{post.title}</h2>
              <p className="mt-4 text-sm leading-6 text-ink-muted">{post.body}</p>
            </button>
          </li>
        ))}
      </ul>

      {openIndex !== null && (
        <ProfileBlogViewer
          posts={blogPosts}
          index={openIndex}
          author={{ username: currentUser.username, avatarUrl: currentUser.avatarUrl }}
          onClose={() => setOpenIndex(null)}
          onNavigate={setOpenIndex}
        />
      )}
    </>
  )
}
