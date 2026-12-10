"use client"

import { ChevronLeft, ChevronRight, Ellipsis, Heart, MessageCircle, Trash2, X } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { useToast } from "@/components/ui/Toast"
import { Button } from "@/components/ui/Button"
import {
  createBlogComment,
  deleteBlog,
  getBlogComments,
  getBlogLikes,
  setBlogLike,
  type BlogComment,
  type BlogLikes,
  type BlogPost,
} from "@/lib/blogs"

const COMMENTS_PAGE_SIZE = 20

export type BlogViewerAuthor = { username: string; avatarUrl?: string | null }

type Props = {
  posts: BlogPost[]
  index: number
  author: BlogViewerAuthor
  isOwner: boolean
  onClose: () => void
  onNavigate: (index: number) => void
  onDelete: (blogId: string) => void
}

function Avatar({ name, src, className }: { name: string; src?: string | null; className: string }) {
  const initials = name.trim().split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase() || "?"
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-active font-semibold ${className}`}>
      {src ? <Image src={src} alt="" fill sizes="40px" unoptimized className="object-cover" /> : initials}
    </span>
  )
}

export function ProfileBlogViewer({ posts, index, author, isOwner, onClose, onNavigate, onDelete }: Props) {
  const post = posts[index]
  const createdAt = new Date(post.createdAt)
  const notify = useToast()
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [likes, setLikes] = useState<BlogLikes | null>(null)
  const [likesLoading, setLikesLoading] = useState(true)
  const [likesError, setLikesError] = useState("")
  const [likesRetry, setLikesRetry] = useState(0)
  const [likeBusy, setLikeBusy] = useState(false)
  const [comments, setComments] = useState<BlogComment[]>([])
  const [commentsPage, setCommentsPage] = useState(1)
  const [commentsTotal, setCommentsTotal] = useState(0)
  const [commentsTotalPages, setCommentsTotalPages] = useState(0)
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [commentsLoadingMore, setCommentsLoadingMore] = useState(false)
  const [commentsError, setCommentsError] = useState("")
  const [commentsRetry, setCommentsRetry] = useState(0)
  const [commentDraft, setCommentDraft] = useState("")
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let active = true
    setLikesLoading(true)
    setLikesError("")

    async function loadLikes() {
      try {
        const result = await getBlogLikes(post.id)
        if (active)
          setLikes(result)
      } catch (error) {
        if (active)
          setLikesError(error instanceof Error ? error.message : "Could not load likes")
      } finally {
        if (active)
          setLikesLoading(false)
      }
    }

    void loadLikes()
    return () => { active = false }
  }, [post.id, likesRetry])

  useEffect(() => {
    let active = true
    setCommentsLoading(true)
    setCommentsError("")
    setCommentsPage(1)
    setComments([])

    async function loadComments() {
      try {
        const result = await getBlogComments(post.id, 1, COMMENTS_PAGE_SIZE)
        if (active) {
          setComments(result.data)
          setCommentsTotal(result.meta.total)
          setCommentsTotalPages(result.meta.totalPages)
        }
      } catch (error) {
        if (active)
          setCommentsError(error instanceof Error ? error.message : "Could not load comments")
      } finally {
        if (active)
          setCommentsLoading(false)
      }
    }

    void loadComments()
    return () => { active = false }
  }, [post.id, commentsRetry])

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    rootRef.current?.focus()

    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (deleting)
          return
        if (confirmDelete)
          setConfirmDelete(false)
        else if (menuOpen)
          setMenuOpen(false)
        else
          onClose()
      }
      if (confirmDelete || deleting)
        return
      if (event.key === "ArrowLeft" && index > 0) onNavigate(index - 1)
      if (event.key === "ArrowRight" && index < posts.length - 1) onNavigate(index + 1)
    }

    document.addEventListener("keydown", onKey)
    return () => {
      document.body.style.overflow = previousOverflow
      document.removeEventListener("keydown", onKey)
      opener?.focus()
    }
  }, [confirmDelete, deleting, index, menuOpen, onClose, onNavigate, posts.length])

  useEffect(() => {
    if (!menuOpen) return

    function closeMenu(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setMenuOpen(false)
    }

    document.addEventListener("pointerdown", closeMenu)
    return () => document.removeEventListener("pointerdown", closeMenu)
  }, [menuOpen])

  async function toggleLike() {
    if (!likes || likeBusy)
      return
    setLikeBusy(true)
    try {
      setLikes(await setBlogLike(post.id, !likes.isLiked))
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update like")
    } finally {
      setLikeBusy(false)
    }
  }

  async function loadMoreComments() {
    if (commentsLoadingMore || commentsPage >= commentsTotalPages)
      return
    const nextPage = commentsPage + 1
    setCommentsLoadingMore(true)
    setCommentsError("")
    try {
      const result = await getBlogComments(post.id, nextPage, COMMENTS_PAGE_SIZE)
      setComments((current) => {
        const existingIds = new Set(current.map((comment) => comment.id))
        return [...current, ...result.data.filter((comment) => !existingIds.has(comment.id))]
      })
      setCommentsPage(result.meta.page)
      setCommentsTotal(result.meta.total)
      setCommentsTotalPages(result.meta.totalPages)
    } catch (error) {
      setCommentsError(error instanceof Error ? error.message : "Could not load comments")
    } finally {
      setCommentsLoadingMore(false)
    }
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content = commentDraft.trim()
    if (!content || commentSubmitting)
      return

    setCommentSubmitting(true)
    try {
      const comment = await createBlogComment(post.id, content)
      setComments((current) => [...current, comment])
      const nextTotal = commentsTotal + 1
      setCommentsTotal(nextTotal)
      setCommentsTotalPages(Math.ceil(nextTotal / COMMENTS_PAGE_SIZE))
      setCommentDraft("")
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not post comment")
    } finally {
      setCommentSubmitting(false)
    }
  }

  async function confirmAndDelete() {
    if (deleting)
      return
    setDeleting(true)
    try {
      await deleteBlog(post.id)
      notify("Blog deleted")
      onDelete(post.id)
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not delete blog")
      setDeleting(false)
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
        if (event.target === event.currentTarget && !confirmDelete && !deleting) onClose()
      }}
    >
      <button type="button" aria-label="Close" disabled={confirmDelete || deleting} onClick={onClose} className="absolute top-4 right-4 z-20 flex size-10 items-center justify-center rounded-full bg-black/40 text-white hover:bg-black/60 disabled:opacity-50">
        <X className="size-5" aria-hidden />
      </button>
      {[
        { visible: index > 0, label: "Previous blog post", next: index - 1, Icon: ChevronLeft, position: "left-3 sm:left-6" },
        { visible: index < posts.length - 1, label: "Next blog post", next: index + 1, Icon: ChevronRight, position: "right-3 sm:right-6" },
      ].map(({ visible, label, next, Icon, position }) => visible && (
        <button key={label} type="button" aria-label={label} disabled={confirmDelete || deleting} onClick={() => onNavigate(next)} 
        className={`absolute top-1/2 z-20 flex size-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-ink shadow-md hover:bg-canvas disabled:opacity-50 ${position}`}>
          <Icon className="size-5" aria-hidden />
        </button>
      ))}

      <article className="flex max-h-full w-full max-w-280 flex-col overflow-y-auto rounded-xl bg-[#fffdf9] shadow-2xl md:grid md:h-[min(88vh,760px)] md:min-h-105 md:grid-cols-[55%_45%] md:grid-rows-[auto_minmax(0,1fr)] md:overflow-hidden">
        <header className="sticky top-0 z-10 flex shrink-0 items-center justify-between gap-3 border-b border-line bg-[#fffdf9] px-4 py-3 md:static md:col-start-2 md:row-start-1 md:border-l">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <Avatar name={author.username} src={author.avatarUrl} className="size-8 text-[11px]" />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{author.username}</p>
              <time dateTime={post.createdAt} className="mt-1 block text-xs text-subtle">
                {createdAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
              </time>
            </div>
          </div>
          {isOwner && <div ref={menuRef} className="relative">
            <button type="button" aria-label="More options" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} className="flex size-8 items-center justify-center rounded-full hover:bg-tint">
              <Ellipsis className="size-5" aria-hidden />
            </button>
            {menuOpen && (
              <div className="absolute top-full right-0 z-10 mt-1 w-44 rounded-xl border border-line bg-white py-1 shadow-lg">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => { setMenuOpen(false); setConfirmDelete(true) }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] text-danger hover:bg-red-50"
                >
                  <Trash2 className="size-4" aria-hidden /> Delete blog
                </button>
              </div>
            )}
          </div>}
        </header>

        <section className="flex min-h-80 flex-col bg-white p-6 sm:p-8 md:col-start-1 md:row-start-1 md:row-span-2 md:min-h-0 md:overflow-y-auto">
          <div className="mb-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-gold">{post.category}</p>
          </div>
          <h2 className="max-w-xl text-3xl leading-tight font-semibold text-ink sm:text-[38px]">{post.title}</h2>
          <p className="mt-5 max-w-xl text-base leading-7 text-ink-muted whitespace-pre-wrap wrap-break-word">{post.body}</p>
        </section>

        <section className="flex min-h-105 flex-col border-t border-line bg-[#fffdf9] md:col-start-2 md:row-start-2 md:min-h-0 md:border-t-0 md:border-l">
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 md:min-h-30">

            <ul className="mt-4 flex flex-col">
              {comments.map((comment) => (
                <li key={comment.id} className="flex gap-3">
                  <Avatar name={comment.user.username} src={comment.user.avatarUrl} className="size-8 text-[11px]" />
                  <div className="min-w-0 text-[13px] leading-5">
                    <p className="whitespace-pre-wrap wrap-break-word">
                      <span className="font-semibold">{comment.user.username}</span> {comment.content}
                    </p>
                    <time dateTime={comment.createdAt} className="mt-1 block text-[11px] text-subtle">
                      {new Date(comment.createdAt).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}
                    </time>
                  </div>
                </li>
              ))}
            </ul>

            {commentsLoading && <p className="mt-4 text-center text-xs text-ink-muted">Loading comments...</p>}
            {commentsError && <p role="alert" className="mt-4 text-xs text-danger">{commentsError}</p>}
            {!commentsLoading && !commentsError && comments.length === 0 && (
              <p className="mt-6 text-center text-xs text-ink-muted">No comments yet. Start the conversation.</p>
            )}
            {(commentsError || commentsPage < commentsTotalPages) && (
              <button
                type="button"
                disabled={commentsLoading || commentsLoadingMore || commentSubmitting}
                onClick={() => {
                  if (commentsError)
                    setCommentsRetry((retry) => retry + 1)
                  else
                    void loadMoreComments()
                }}
                className="mt-4 w-full text-center text-xs font-semibold text-gold disabled:opacity-40"
              >
                {commentsError ? "Retry" : commentsLoadingMore ? "Loading..." : "Load more comments"}
              </button>
            )}
          </div>

          <footer className="sticky bottom-0 z-10 shrink-0 border-t border-line bg-[#fffdf9]">
            {likesError ? (
              <div className="px-4 pt-3">
                <p role="alert" className="text-sm text-danger">{likesError}</p>
                <button type="button" onClick={() => setLikesRetry((retry) => retry + 1)} className="mt-2 text-sm font-semibold text-gold underline underline-offset-2">
                  Retry
                </button>
              </div>
            ) : likesLoading ? (
              <p className="px-4 pt-3 text-sm text-ink-muted">Loading likes...</p>
            ) : (
              <div className="flex items-center gap-3 px-4 pt-3">
                <button
                  type="button"
                  aria-label={likes?.isLiked ? "Unlike blog" : "Like blog"}
                  aria-pressed={likes?.isLiked ?? false}
                  disabled={likeBusy || !likes}
                  onClick={() => void toggleLike()}
                  className="rounded focus-visible:outline-2 focus-visible:outline-brand disabled:opacity-50"
                >
                  <Heart className={`size-6 ${likes?.isLiked ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Write a comment"
                  onClick={() => inputRef.current?.focus()}
                  className="rounded focus-visible:outline-2 focus-visible:outline-brand"
                >
                  <MessageCircle className="size-6" aria-hidden />
                </button>
              </div>
            )}
            {!likesError && !likesLoading && (
              <p className="px-4 pt-2 text-[13px] font-semibold text-ink">
                {(likes?.count ?? 0).toLocaleString("en-US")} {(likes?.count ?? 0) === 1 ? "like" : "likes"}
              </p>
            )}
            <form onSubmit={submitComment} className="flex items-center gap-2 border-t border-line px-4 py-2">
              <input
                ref={inputRef}
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                maxLength={1000}
                aria-label="Add a comment"
                placeholder="Add a comment..."
                disabled={commentsLoading || commentSubmitting || deleting}
                className="min-w-0 flex-1 bg-transparent py-2 text-[13px] outline-none placeholder:text-subtle"
              />
              <Button type="submit" variant="primary" disabled={!commentDraft.trim() || commentsLoading || commentSubmitting || deleting}>
                {commentSubmitting ? "Posting..." : "Post"}
              </Button>
            </form>
          </footer>
        </section>
      </article>
      {confirmDelete && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4" role="alertdialog" aria-modal="true" aria-labelledby="delete-blog-title">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl">
            <h2 id="delete-blog-title" className="text-lg font-semibold text-ink">Delete this blog?</h2>
            <p className="mt-2 text-sm text-ink-muted">This action cannot be undone.</p>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)} className="rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-50">
                Cancel
              </button>
              <button type="button" disabled={deleting} onClick={() => void confirmAndDelete()} className="rounded-lg bg-danger px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}
