
"use client"

import { ChevronLeft, ChevronRight, Ellipsis, Heart, MessageCircle, Pencil, Trash2, X, Sparkles, Loader2 } from "lucide-react"
import Image from "next/image"
import { useEffect, useRef, useState, type FormEvent } from "react"
import { createPortal } from "react-dom"
import { useToast } from "@/components/ui/Toast"
import { getPostImage, getPostLikes, setPostLike, getPostComments, createComment, updatePost, deletePost, type ApiPost, type PostComment, type PostLikes } from "@/lib/posts"
import { apiFetch, recognizeImage } from "@/lib/auth"
import { Button } from "@/components/ui/Button"
import { Comment } from "@/components/feed/comment"
import { useT } from "@/lib/i18n/client"

export type ViewerAuthor = { username: string; avatarUrl?: string | null }

type Props = {
  posts: ApiPost[]
  index: number
  author: ViewerAuthor
  isOwner: boolean
  onClose: () => void
  onNavigate: (index: number) => void
  onDelete: (postId: string) => void
  onUpdate: (postId: string, content: string | null) => void
}

function Avatar({ name, src, className }: { name: string; src?: string | null; className: string }) {
  const initials = name.trim().split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?"
  return (
    <span className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-active font-semibold ${className}`}>
      {src ? <Image src={src} alt="" fill sizes="40px" unoptimized className="object-cover" /> : initials}
    </span>
  )
}

const roundButton =
  "absolute z-20 flex size-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"

export function PostViewer({ posts, index, author, isOwner, onClose, onNavigate, onDelete, onUpdate }: Props) {
  const t = useT()
  const notify = useToast()
  const rootRef = useRef<HTMLDivElement>(null)
  const stackedMenuRef = useRef<HTMLDivElement>(null)
  const panelMenuRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const [shown, setShown] = useState(false) // for the small fade-in
  const [menuOpen, setMenuOpen] = useState(false)
  const [draft, setDraft] = useState("")
  const [loadedImage, setLoadedImage] = useState<{ src: string | null; ratio: number }>({ src: null, ratio: 1 })
  const [viewport, setViewport] = useState({ width: 0, height: 0 })
  const post = posts[index]
  const imageUrl = getPostImage(post)
  const [likes, setLikes] = useState<PostLikes>({ count: post._count.likes, isLiked: false })
  const [likesLoading, setLikesLoading] = useState(true)
  const [likesReady, setLikesReady] = useState(false)
  const [comments, setComments] = useState<PostComment[]>([])
  const [commentsLoading, setCommentsLoading] = useState(true)
  const [commentsError, setCommentsError] = useState("")
  const [commentsPage, setCommentsPage] = useState(0)
  const [totalCommentsPages, setTotalCommentsPages] = useState(0)
  const [commentSubmitting, setCommentSubmitting] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editedContent, setEditedContent] = useState("")
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const confirmRef = useRef<HTMLDivElement>(null)
  const busy = saving || deleting || commentSubmitting || (likesLoading && likesReady)
  const date = new Date(post.createdAt)
  const imageRatio = loadedImage.src === imageUrl ? loadedImage.ratio : 1

  const [imageDescriptions, setImageDescriptions] = useState<Record<string, string>>({})
  const [visibleDescriptions, setVisibleDescriptions] = useState<Record<string, boolean>>({})
  const [analyzingImage, setAnalyzingImage] = useState<string | null>(null)
  const [recognitionError, setRecognitionError] = useState<Record<string, string>>({})

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const result = await getPostLikes(post.id)
        if (active) { setLikes(result); setLikesReady(true) }
      } catch {
        if (active) setLikesReady(false)
      } finally {
        if (active) setLikesLoading(false)
      }
    }
    async function loadComments() {
      try {
        const result = await getPostComments(post.id)
        if (active) {
          setComments(result.data)
          setCommentsPage(result.meta.page)
          setTotalCommentsPages(result.meta.totalPages)
        }
      } catch (error) {
        if (active) setCommentsError(error instanceof Error ? error.message : "Could not load comments")
      } finally {
        if (active) setCommentsLoading(false)
      }
    }
    void load()
    void loadComments()
    return () => { active = false }
  }, [post.id])

  useEffect(() => {
    if (confirmDelete) confirmRef.current?.focus()
  }, [confirmDelete])

  const splitLayout = viewport.width >= 1024
  const panelWidth = Math.min(480, Math.max(288, viewport.width * 0.3))
  const availableImageWidth = Math.max(0, viewport.width - 160 - panelWidth)
  const splitHeight = Math.min(
    viewport.height * 0.9,
    900,
    imageUrl ? Math.max(360, availableImageWidth / imageRatio) : 600,
  )

  function close() {
    if (!busy && !confirmDelete) onClose()
  }

  function go(next: number) {
    if (busy || editing || confirmDelete) return
    setDraft("")
    setMenuOpen(false)
    onNavigate(next)
  }

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    const updateViewport = () =>
      setViewport({ width: window.innerWidth, height: window.innerHeight })

    document.body.style.overflow = "hidden"
    rootRef.current?.focus()
    updateViewport()
    window.addEventListener("resize", updateViewport)
    const frame = requestAnimationFrame(() => setShown(true))
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", updateViewport)
      document.body.style.overflow = previousOverflow
      opener?.focus()
    }
  }, [])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault()
        if (busy) return
        if (confirmDelete) { setConfirmDelete(false); rootRef.current?.focus() }
        else if (menuOpen) setMenuOpen(false)
        else if (editing) setEditing(false)
        else close()
        return
      }
      const typing = e.target instanceof HTMLElement && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")
      if (!typing && e.key === "ArrowLeft" && index > 0) go(index - 1)
      if (!typing && e.key === "ArrowRight" && index < posts.length - 1) go(index + 1)

      if (e.key === "Tab" && rootRef.current) {
        const scope = confirmDelete ? confirmRef.current : rootRef.current
        const items = Array.from(scope?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), textarea:not([disabled])') ?? []).filter((item) => item.getClientRects().length > 0)
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        const active = document.activeElement
        if (e.shiftKey && (active === first || active === scope)) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && (active === last || !scope?.contains(active))) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener("keydown", onKey)
    return () => document.removeEventListener("keydown", onKey)
  })

  // Close the "..." menu when clicking anywhere outside it.
  useEffect(() => {
    if (!menuOpen) return
    function onPointerDown(e: PointerEvent) {
      const target = e.target as Node
      if (
        !stackedMenuRef.current?.contains(target) &&
        !panelMenuRef.current?.contains(target)
      ) {
        setMenuOpen(false)
      }
    }
    document.addEventListener("pointerdown", onPointerDown)
    return () => document.removeEventListener("pointerdown", onPointerDown)
  }, [menuOpen])

  const handleRecognizeImage = async (imageUrl: string) => {
    if (analyzingImage) return
    if (imageDescriptions[imageUrl]) {
      setVisibleDescriptions(previous => ({
        ...previous,
        [imageUrl]: true,
      }))
      return
    }

    setAnalyzingImage(imageUrl)

    setRecognitionError(previous => {
      const updated = { ...previous }
      delete updated[imageUrl]
      return updated
    })

    try {
      const imageResponse = await apiFetch(imageUrl)

      if (!imageResponse.ok) {
        throw new Error(t("feed.imageLoadFailed"))
      }

      const blob = await imageResponse.blob()

      const file = new File(
        [blob],
        imageUrl.split("/").pop() || "post-image.jpg",
        { type: blob.type || "image/jpeg" }
      )

      const description = await recognizeImage(file)

      setImageDescriptions(previous => ({
        ...previous,
        [imageUrl]: description,
      }))

      setVisibleDescriptions(previous => ({
        ...previous,
        [imageUrl]: true,
      }))
    } catch (error) {
      console.error("Image recognition error:", error)

      setRecognitionError(previous => ({
        ...previous,
        [imageUrl]:
          error instanceof Error
            ? error.message
            : t("feed.recognizeRetry"),
      }))
    } finally {
      setAnalyzingImage(null)
    }
  }

  function handleHideDescription(imageUrl: string) {
    setVisibleDescriptions(previous => ({
      ...previous,
      [imageUrl]: false,
    }))
  }

  function handleRemoveDescription(imageUrl: string) {
    setImageDescriptions(previous => {
      const updated = { ...previous }
      delete updated[imageUrl]
      return updated
    })

    setVisibleDescriptions(previous => {
      const updated = { ...previous }
      delete updated[imageUrl]
      return updated
    })

    setRecognitionError(previous => {
      const updated = { ...previous }
      delete updated[imageUrl]
      return updated
    })
  }

  function renderHeader(placement: "stacked" | "panel") {
    const menuRef = placement === "stacked" ? stackedMenuRef : panelMenuRef
    const visibility = placement === "stacked" ? "flex lg:hidden" : "hidden lg:flex"

    return (
      <header className={`sticky top-0 z-10 shrink-0 items-center gap-3 border-b border-line bg-[#fffdf9] px-4 py-3 ${visibility}`}>
        <Avatar name={author.username} src={author.avatarUrl} className="size-8 text-[0.6875rem]" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{author.username}</p>
        {isOwner && <div ref={menuRef} className="relative">
          <button type="button" aria-label={t("feed.moreOptions")} aria-haspopup="menu" aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)} className="flex size-8 items-center justify-center rounded-full hover:bg-tint focus-visible:outline-2 focus-visible:outline-brand">
            <Ellipsis className="size-5" aria-hidden />
          </button>
          {menuOpen && (
            <div role="menu" className="absolute top-full right-0 z-10 mt-1 w-44 rounded-xl border border-line bg-white py-1 shadow-lg">
              <button type="button" role="menuitem" onClick={() => { setEditedContent(post.content ?? ""); setEditing(true); setMenuOpen(false) }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[0.8125rem] hover:bg-[#fff3b0] focus-visible:bg-tint focus-visible:outline-none">
                <Pencil className="size-4" aria-hidden /> Edit post
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setConfirmDelete(true) }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-[0.8125rem] text-danger hover:bg-red-50 focus-visible:bg-red-50 focus-visible:outline-none">
                <Trash2 className="size-4" aria-hidden /> Delete post
              </button>
            </div>
          )}
        </div>}
      </header>
    )
  }

  async function toggleLike() {
    if (likesLoading || deleting) return
    setLikesLoading(true)
    try {
      const result = likesReady ? await setPostLike(post.id, !likes.isLiked) : await getPostLikes(post.id)
      setLikes(result)
      setLikesReady(true)
    } catch (error) {
      setLikesReady(false)
      notify(error instanceof Error ? error.message : "Could not update like")
    } finally { setLikesLoading(false) }
  }

  async function loadMoreComments() {
    if (commentsLoading || commentSubmitting) return
    setCommentsLoading(true)
    setCommentsError("")
    try {
      const result = await getPostComments(post.id, commentsPage + 1)
      setComments(current => [...current, ...result.data.filter(c => !current.some(item => item.id === c.id))])
      setCommentsPage(result.meta.page)
      setTotalCommentsPages(result.meta.totalPages)
    } catch (error) {
      setCommentsError(error instanceof Error ? error.message : "Could not load comments")
    } finally { setCommentsLoading(false) }
  }

  async function addComment(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const content = draft.trim()
    if (!content || commentSubmitting || deleting || commentsLoading) return
    setCommentSubmitting(true)
    try {
      const comment = await createComment(post.id, content)
      setComments(current => [...current, comment])
      setDraft("")
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not add comment")
    } finally { setCommentSubmitting(false) }
  }

  async function handleUpdate() {
    if (saving || deleting) return
    const content = editedContent.trim()
    if (!content && !imageUrl) { notify(t("profile.postEmpty")); return }
    if (content === (post.content ?? "")) { setEditing(false); return }
    setSaving(true)
    try {
      const result = await updatePost(post.id, content)
      onUpdate(post.id, result)
      setEditing(false)
      notify(t("profile.postUpdated"))
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not update post")
    } finally { setSaving(false) }
  }

  async function handleDelete() {
    if (busy) return
    setDeleting(true)
    try {
      await deletePost(post.id)
      notify(t("profile.postDeleted"))
      onDelete(post.id)
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not delete post")
    } finally { setDeleting(false) }
  }

  const formattedDate = Number.isNaN(date.getTime())
  ? ""
  : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(date);

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={t("profile.postViewer")}
      className={`fixed inset-0 z-40 outline-none transition-opacity duration-150 motion-reduce:transition-none ${shown ? "opacity-100" : "opacity-0"}`}
    >
      {/*blur*/}
      <div className="absolute inset-0 bg-black/35 backdrop-blur-[2px]" onClick={close} aria-hidden />

      <button type="button" aria-label={t("common.close")} disabled={busy || confirmDelete} onClick={close} className={`${roundButton} top-4 right-4 bg-black/40 text-white hover:bg-black/60`}>
        <X className="size-5" aria-hidden />
      </button>
      {index > 0 && (
        <button type="button" disabled={busy || editing || confirmDelete} aria-label={t("profile.previousPost")} onClick={() => go(index - 1)} className={`${roundButton} top-1/2 left-3 -translate-y-1/2 bg-white text-ink shadow-md hover:bg-canvas sm:left-6`}>
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {index < posts.length - 1 && (
        <button type="button" disabled={busy || editing || confirmDelete} aria-label={t("profile.nextPost")} onClick={() => go(index + 1)} className={`${roundButton} top-1/2 right-3 -translate-y-1/2 bg-white text-ink shadow-md hover:bg-canvas sm:right-6`}>
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}

      <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-14 py-4 sm:px-20">
        <article
          style={splitLayout ? { height: `${splitHeight}px` } : undefined}
          className="pointer-events-auto flex max-h-full w-full max-w-105 flex-col overflow-y-auto rounded-xl bg-white shadow-2xl lg:w-auto lg:max-w-none lg:flex-row lg:overflow-hidden"
        >
          {renderHeader("stacked")}

          {imageUrl && (
            <div
              style={
                splitLayout
                  ? { width: Math.min(availableImageWidth, splitHeight * imageRatio) }
                  : { aspectRatio: imageRatio }
              }
              className="relative w-full shrink-0 bg-gray-100 lg:h-full"
            >
              <Image
                src={imageUrl}
                alt={t("profile.postImage")}
                fill
                sizes="(min-width: 1024px) 65vw, 100vw"
                priority
                unoptimized
                onLoad={(event) => {
                  const image = event.currentTarget
                  if (image.naturalWidth > 0 && image.naturalHeight > 0)
                    setLoadedImage({
                      src: imageUrl,
                      ratio: image.naturalWidth / image.naturalHeight,
                    })
                }}
                className="object-contain"
              />

              {/* AI image recognition */}
              <div className="absolute bottom-3 left-3 right-3 z-10">
                <div className="flex flex-col items-start gap-2">
                  <button
                    type="button"
                    onClick={() => handleRecognizeImage(imageUrl)}
                    disabled={analyzingImage !== null}
                    className="flex items-center gap-2 rounded-lg bg-white/95 px-3 py-2 text-xs font-semibold text-amber-800 shadow-md transition hover:bg-amber-50 disabled:opacity-50"
                  >
                    {analyzingImage === imageUrl ? (
                      <>
                        <Loader2 className="size-4 animate-spin" />
                        {t("feed.analyzing")}
                      </>
                    ) : (
                      <>
                        <Sparkles className="size-4" />
                        {imageDescriptions[imageUrl]
                          ? visibleDescriptions[imageUrl]
                            ? t("feed.recognized")
                            : t("feed.showDescription")
                          : t("feed.aiRecognition")}
                      </>
                    )}
                  </button>

                  {recognitionError[imageUrl] && (
                    <p className="rounded-lg bg-white/95 p-2 text-xs text-red-500 shadow">
                      {recognitionError[imageUrl]}
                    </p>
                  )}

                  {imageDescriptions[imageUrl] &&
                    visibleDescriptions[imageUrl] && (
                      <div className="w-full rounded-xl border border-amber-200 bg-white/95 p-3 shadow-lg">
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <Sparkles className="size-4 text-amber-700" />
                            <p className="text-xs font-bold text-amber-800">
                              AI Description
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => handleHideDescription(imageUrl)}
                              className="text-xs text-gray-500 hover:text-gray-800"
                            >
                              {t("auth.hide")}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRemoveDescription(imageUrl)}
                              aria-label={t("feed.removeAiDescription")}
                              title={t("feed.removeDescription")}
                              className="text-gray-400 transition hover:text-red-500"
                            >
                              <X className="size-4" />
                            </button>
                          </div>
                        </div>

                        <p className="text-sm leading-relaxed text-gray-700">
                          {imageDescriptions[imageUrl]}
                        </p>
                      </div>
                    )}
                </div>
              </div>
            </div>
          )}

          <div
            style={splitLayout ? { width: `${panelWidth}px` } : undefined}
            className="flex min-h-0 w-full shrink-0 flex-col bg-[#fffdf9] lg:w-[clamp(18rem,30vw,30rem)]"
          >
            {renderHeader("panel")}

            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 lg:min-h-30">
              {editing ? (
                <div className="flex flex-col gap-3">
                  <textarea value={editedContent} onChange={e => setEditedContent(e.target.value)} maxLength={2000} disabled={saving} aria-label={t("profile.editContent")} className="min-h-28 w-full rounded-lg border border-line bg-white p-3 text-sm outline-none focus:border-brand" />
                  <div className="flex justify-end gap-3">
                    <button type="button" disabled={saving} onClick={() => setEditing(false)} className="text-xs text-ink-muted">{t("common.cancel")}</button>
                    <button type="button" disabled={saving} onClick={handleUpdate} className="text-xs font-semibold text-gold disabled:opacity-40">{saving ? "Saving..." : "Save"}</button>
                  </div>
                </div>
              ) : post.content && <p className="whitespace-pre-wrap wrap-break-word text-sm leading-5 text-gray-800">{post.content}</p>}
              <p className="mt-1 text-xs text-subtle">{formattedDate}</p>

              <div className="mt-4 border-t border-line pt-4 flex flex-col gap-3">
                {comments.map((c) => (
                  <Comment
                    key={c.id}
                    username={c.user.username}
                    text={c.content}
                    userId={c.user.id}
                    avatarUrl={c.user.avatarUrl}
                    createdAt={c.createdAt}
                  />
                ))}
              </div>
              {commentsLoading && <p className="mt-4 text-center text-xs text-ink-muted">{t("feed.loadingComments")}</p>}
              {commentsError && <p role="alert" className="mt-4 text-xs text-danger">{commentsError}</p>}
              {!commentsLoading && !commentsError && comments.length === 0 && <p className="mt-6 text-center text-xs text-ink-muted">{t("profile.noComments")}</p>}
              {(commentsError || commentsPage < totalCommentsPages) && <button type="button" disabled={commentsLoading || commentSubmitting} onClick={loadMoreComments} className="mt-4 w-full text-center text-xs font-semibold text-gold disabled:opacity-40">{commentsError ? "Retry" : "Load more comments"}</button>}
            </div>

            <footer className="sticky bottom-0 z-10 shrink-0 border-t border-line bg-[#fffdf9]">
              <div className="flex items-center gap-3 px-4 pt-3">
                <button type="button" aria-label={!likesReady ? t("profile.refreshLike") : likes.isLiked ? t("profile.unlike") : t("profile.like")} aria-pressed={likes.isLiked} disabled={likesLoading || deleting} onClick={toggleLike} className="rounded focus-visible:outline-2 focus-visible:outline-brand">
                  <Heart className={`size-6 ${likes.isLiked ? "fill-amber-400 text-amber-500" : ""}`} aria-hidden />
                </button>
                <button type="button" aria-label={t("profile.writeComment")} onClick={() => inputRef.current?.focus()} className="rounded focus-visible:outline-2 focus-visible:outline-brand">
                  <MessageCircle className="size-6" aria-hidden />
                </button>
              </div>
              <p className="px-4 pt-2 text-[0.8125rem] font-semibold">{t(likes.count === 1 ? "feed.likeCount" : "feed.likesCount", { count: likes.count.toLocaleString(t("meta.locale")) })}</p>
              <form onSubmit={addComment} className="flex items-center gap-2 border-t border-line px-4 py-2">
                <input ref={inputRef} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={1000} disabled={commentSubmitting || deleting || commentsLoading} aria-label="Add a comment" placeholder="Add a comment..." className="min-w-0 flex-1 bg-transparent py-2 text-[0.8125rem] outline-none placeholder:text-subtle" />
                <Button type="submit" variant="primary" disabled={!draft.trim() || commentSubmitting || deleting || commentsLoading}>
                  {commentSubmitting ? t("feed.posting") : t("feed.post")}
                </Button>
              </form>
            </footer>
          </div>
        </article>
      </div>
      {confirmDelete && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/40 p-4">
          <div ref={confirmRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label={t("feed.deleteTitle")} className="w-full max-w-sm rounded-xl bg-white p-5 shadow-xl outline-none">
            <h3 className="font-semibold text-ink">{t("feed.deleteTitle")}</h3>
            <p className="mt-2 text-sm text-ink-muted">{t("profile.postDeleteText")}</p>
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" disabled={deleting} onClick={() => { setConfirmDelete(false); rootRef.current?.focus() }} className="rounded-lg border border-line px-4 py-2 text-sm">{t("common.cancel")}</button>
              <button type="button" disabled={busy} onClick={handleDelete} className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white disabled:opacity-40">{deleting ? "Deleting..." : "Delete"}</button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body,
  )
}

