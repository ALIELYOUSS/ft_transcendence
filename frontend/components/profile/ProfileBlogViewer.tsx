"use client"

import { ChevronLeft, ChevronRight, Copy, Ellipsis, Heart, MessageCircle, Pencil, Share2, Trash2, X } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { useToast } from "@/components/ui/Toast"
import type { BlogPost } from "@/lib/mock-data"

export type BlogViewerAuthor = { username: string; avatarUrl?: string | null }

type Props = {
  posts: BlogPost[]
  index: number
  author: BlogViewerAuthor
  onClose: () => void
  onNavigate: (index: number) => void
}

function Avatar({ name, src, className }: { name: string; src?: string | null; className: string }) {
  const initials = name.trim().split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase() || "?"
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-active font-semibold ${className}`}>
      {src ? <Image src={src} alt="" fill sizes="40px" unoptimized className="object-cover" /> : initials}
    </span>
  )
}

export function ProfileBlogViewer({ posts, index, author, onClose, onNavigate }: Props) {
  const post = posts[index]
  const notify = useToast()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [liked, setLiked] = useState(false)
  const [draft, setDraft] = useState("")
  const [comments, setComments] = useState<{ id: number; text: string; ago: string }[]>([])
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    rootRef.current?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") onClose()
      if (event.key === "ArrowLeft" && index > 0) onNavigate(index - 1)
      if (event.key === "ArrowRight" && index < posts.length - 1) onNavigate(index + 1)
    }

    document.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", onKey)
      opener?.focus()
    }
  }, [index, onClose, onNavigate, posts.length])

  useEffect(() => {
    if (!menuOpen) return

    function closeMenu(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }

    document.addEventListener("pointerdown", closeMenu)
    return () => document.removeEventListener("pointerdown", closeMenu)
  }, [menuOpen])

  function submitComment(event: FormEvent) {
    event.preventDefault()
    const text = draft.trim()
    if (!text) return
    setComments((current) => [...current, { id: Date.now(), text, ago: "Just now" }])
    setDraft("")
  }

  async function copyLink() {
    setMenuOpen(false)
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?blog=${post.id}`)
      notify("Link copied")
    } catch {
      notify("Could not copy the link")
    }
  }

  async function sharePost() {
    setMenuOpen(false)
    const url = `${window.location.origin}${window.location.pathname}?blog=${post.id}`
    try {
      if (navigator.share) await navigator.share({ title: post.title, url })
      else await navigator.clipboard.writeText(url)
    } catch (error) {
      if ((error as Error).name !== "AbortError") notify("Could not share the blog post")
    }
  }

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={post.title}
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/35 px-3 py-4 outline-none backdrop-blur-[2px] sm:px-14"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <button type="button" aria-label="Close" onClick={onClose} className="absolute top-4 right-4 z-20 flex size-10 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60">
        <X className="size-5" aria-hidden />
      </button>
      {index > 0 && (
        <button type="button" aria-label="Previous blog post" onClick={() => onNavigate(index - 1)} className="absolute top-1/2 left-3 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-md hover:bg-canvas sm:left-6">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {index < posts.length - 1 && (
        <button type="button" aria-label="Next blog post" onClick={() => onNavigate(index + 1)} className="absolute top-1/2 right-3 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-md hover:bg-canvas sm:right-6">
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}

      <article className="flex max-h-full w-full max-w-280 flex-col overflow-y-auto rounded-xl bg-[#fffdf9] shadow-2xl md:h-[min(88vh,760px)] md:min-h-105 md:flex-row md:overflow-hidden">
        <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-line bg-[#fffdf9] px-4 py-3 md:hidden">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={author.username} src={author.avatarUrl} className="size-8 text-[11px]" />
            <p className="min-w-0 truncate text-sm font-semibold">{author.username}</p>
          </div>
          <div ref={menuRef} className="relative">
            <button type="button" aria-label="More options" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex size-8 items-center justify-center rounded-full hover:bg-tint">
              <Ellipsis className="size-5" aria-hidden />
            </button>
            {menuOpen && (
              <div className="absolute top-full right-0 z-10 mt-1 w-44 rounded-xl border border-line bg-white py-1 shadow-lg">
                <button type="button" role="menuitem" autoFocus onClick={copyLink} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                  <Copy className="size-4" aria-hidden /> Copy link
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); notify("Edit blog opened") }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                  <Pencil className="size-4" aria-hidden /> Edit post
                </button>
                <button type="button" role="menuitem" onClick={sharePost} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                  <Share2 className="size-4" aria-hidden /> Share post
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onClose(); notify("Delete blog opened") }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-danger hover:bg-red-50">
                  <Trash2 className="size-4" aria-hidden /> Delete post
                </button>
              </div>
            )}
          </div>
        </header>

        <section className="flex min-h-80 flex-col bg-white p-6 sm:p-8 md:w-[55%]">
          <div className="mb-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">{post.category}</p>
          </div>
          <h2 className="max-w-xl text-3xl leading-tight font-semibold text-ink sm:text-[38px]">{post.title}</h2>
          <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted">{post.body}</p>
          <time className="mt-auto pt-6 text-xs text-subtle">{post.date} &middot; {post.readTime}</time>
        </section>

        <section className="flex min-h-105 flex-col border-t border-line bg-[#fffdf9] md:w-[45%] md:border-t-0 md:border-l">
          <header className="hidden items-center justify-between gap-3 border-b border-line px-4 py-3 md:flex">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Avatar name={author.username} src={author.avatarUrl} className="size-8 text-[11px]" />
              <p className="min-w-0 truncate text-sm font-semibold">{author.username}</p>
            </div>
            <div ref={menuRef} className="relative">
              <button type="button" aria-label="More options" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex size-8 items-center justify-center rounded-full hover:bg-tint">
                <Ellipsis className="size-5" aria-hidden />
              </button>
              {menuOpen && (
                <div className="absolute top-full right-0 z-10 mt-1 w-44 rounded-xl border border-line bg-white py-1 shadow-lg">
                  <button type="button" role="menuitem" autoFocus onClick={copyLink} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                    <Copy className="size-4" aria-hidden /> Copy link
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); notify("Edit blog opened") }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                    <Pencil className="size-4" aria-hidden /> Edit post
                  </button>
                  <button type="button" role="menuitem" onClick={sharePost} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-[#fff3b0]">
                    <Share2 className="size-4" aria-hidden /> Share post
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onClose(); notify("Delete blog opened") }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-danger hover:bg-red-50">
                    <Trash2 className="size-4" aria-hidden /> Delete post
                  </button>
                </div>
              )}
            </div>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
            {comments.length === 0 ? (
              <p className="mt-8 text-center text-xs text-ink-muted">No comments yet. Start the conversation.</p>
            ) : (
              <ul className="flex flex-col gap-4">
                {comments.map((comment) => (
                  <li key={comment.id} className="text-[13px] leading-5">
                    <p className="wrap-break-word">{comment.text}</p>
                    <p className="mt-1 text-[11px] text-subtle">{comment.ago}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <footer className="border-t border-line">
            <div className="flex items-center gap-3 px-4 pt-3">
              <button type="button" aria-label={liked ? "Unlike" : "Like"} aria-pressed={liked} onClick={() => setLiked((value) => !value)} className="rounded focus-visible:outline-2 focus-visible:outline-brand">
                <Heart className={`size-6 ${liked ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden />
              </button>
              <button type="button" aria-label="Write a comment" onClick={() => inputRef.current?.focus()} className="rounded focus-visible:outline-2 focus-visible:outline-brand">
                <MessageCircle className="size-6" aria-hidden />
              </button>
            </div>
            <p className="px-4 pt-2 pb-3 text-[13px] font-semibold">{liked ? "1 like" : "0 likes"}</p>
            <form onSubmit={submitComment} className="flex items-center gap-2 border-t border-line px-4 py-2">
              <input ref={inputRef} value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={300} aria-label="Add a comment" placeholder="Add a comment..." className="min-w-0 flex-1 bg-transparent py-2 text-[13px] outline-none placeholder:text-subtle" />
              <button type="submit" disabled={!draft.trim()} className="text-[13px] font-semibold text-gold disabled:opacity-40">Post</button>
            </form>
          </footer>
        </section>
      </article>
    </div>,
    document.body,
  )
}
