"use client"

import Image from "next/image"
import { useEffect, useState } from "react"
import { PostViewer, type ViewerAuthor} from "./PostViewer"
import { getPostImage, type ApiPost} from '@/lib/posts'
import { useT } from "@/lib/i18n/client"


type Props = {
  posts: ApiPost[]
  display: "grid" | "list"
  author: ViewerAuthor
  isOwner: boolean
}

export function ProfilePosts({ posts, display, author, isOwner }: Props) {
  const t = useT()
  const [openIndex, setOpenIndex] = useState<number | null>(null)
  const [visiblePosts, setVisiblePosts] = useState(posts)

  useEffect(() => { setVisiblePosts(posts)}, [posts])

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("post")
    if (!id) return
    const found = posts.findIndex((post) => post.id === id)
    if (found >= 0)
        setOpenIndex(found)
  }, [posts])

  function close() {
    setOpenIndex(null)
     const url = new URL(window.location.href)
     if (url.searchParams.has("post")){
      url.searchParams.delete("post")
      window.history.replaceState(window.history.state, "", url)
     }
  }

  function handleDelete(postId: string) {
    setVisiblePosts((current) =>current.filter((post) => post.id !== postId))
    close()
  }

  function handleUpdate(postId: string, content: string | null) {
    setVisiblePosts((current) => current.map((post) => post.id === postId ? { ...post, content } : post))
  }

  if (visiblePosts.length === 0) 
      return <p className="py-12 text-center text-sm text-ink-muted">{t("profile.noPosts")}</p>

  return (
    <>
      <ul className={`grid gap-3.5 ${display === "grid" ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-1"}`}>
        {visiblePosts.map((post, index) => {
          const imageUrl = getPostImage(post)
          const description = post.content || t("profile.post")
          return (
            <li key={post.id}>
            <button
              type="button"
              aria-label={t("profile.openPost", { number: index + 1, alt: description })}
              onClick={() => setOpenIndex(index)}
              className={`relative block w-full overflow-hidden rounded-2xl bg-gray-100 
                ${display === "grid" ? "aspect-square" : "aspect-video"} 
                transition hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
            >
              {imageUrl ? ( 
                <Image src={imageUrl} alt="" fill sizes={display === "grid" ? "(min-width: 640px) 33vw, 50vw" : "100vw"} 
                unoptimized className="object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center p-5">
                  <p className="line-clamp-6 whitespace-pre-wrap wrap-break-word text-sm text-ink">
                     {description}</p>
                </div>)}
            </button>
          </li>
          )
        })}
      </ul>

      {openIndex !== null && visiblePosts[openIndex] && (
        <PostViewer
          key={visiblePosts[openIndex].id}
          posts={visiblePosts}
          index={openIndex}
          author={author}
          isOwner={isOwner}
          onClose={close}
          onNavigate={setOpenIndex}
          onDelete={handleDelete}
          onUpdate={handleUpdate}
        />
      )}
    </>
  )
}
