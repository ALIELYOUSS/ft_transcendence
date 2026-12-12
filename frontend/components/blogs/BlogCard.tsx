
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, MessageCircle, MoreHorizontal, Trash2, X, Loader2} from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { getBlogLikes, setBlogLike, getBlogComments, createBlogComment, deleteBlog, type BlogFeedPost, type BlogComment } from "@/lib/blogs";
import { Comment } from "@/components/feed/comment";
import { useT } from "@/lib/i18n/client";

const COMMENTS_PAGE_SIZE = 10;

interface BlogCardProps {
  post: BlogFeedPost;
  isOwner: boolean;
  onDelete?: (blogId: string) => void;
}

export const BlogCard: React.FC<BlogCardProps> = ({ post, isOwner, onDelete}) => {
  const t = useT();
  const notify = useToast();

  const [likes, setLikes] = useState({
    isLiked: false,
    count: post._count.likes,
  });
  const [likesLoading, setLikesLoading] = useState(true)

  const [showComments, setShowComments] = useState(false)
  const [comments, setComments] = useState<BlogComment[]>([])
  const [commentCount, setCommentCount] = useState(post._count.comments)
  const [commentsPage, setCommentsPage] = useState(1)
  const [commentsTotalPages, setCommentsTotalPages] = useState(1)
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [loadingMoreComments, setLoadingMoreComments] = useState(false)
  const [commentsError, setCommentsError] = useState("")

  const [newComment, setNewComment] = useState("")
  const [commentSubmitting, setCommentSubmitting] = useState(false)

  const [showMenu, setShowMenu] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  const postDate = new Date(post.createdAt)
  const formattedDate = Number.isNaN(postDate.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short"}).format(postDate)

  useEffect(() => {
    let active = true;

    getBlogLikes(post.id)
      .then((result) => {
        if (active) {
          setLikes({ isLiked: result.isLiked, count: result.count,});
        }
      })
      .catch((error) => {
        if (active) {
          console.error("Error fetching blog likes:", error);
        }
      }).finally(() => {
        if (active) 
          setLikesLoading(false)
        })

    return () => {
      active = false;
    };
  }, [post.id])

  const fetchComments = async (page = 1, loadMore = false) => {
    if (loadMore) {
      setLoadingMoreComments(true);
    } else {
      setCommentsLoading(true);
    }

    setCommentsError("");

    try {
      const result = await getBlogComments(
        post.id,
        page,
        COMMENTS_PAGE_SIZE
      );

      if (loadMore) {
        setComments((previous) => {
          const existingIds = new Set(
            previous.map((comment) => comment.id)
          );

          return [
            ...previous,
            ...result.data.filter(
              (comment) => !existingIds.has(comment.id)
            ),
          ];
        })
      } else {
        setComments(result.data);
      }

      setCommentCount(result.meta.total)
      setCommentsPage(result.meta.page)
      setCommentsTotalPages(result.meta.totalPages)
    } catch (error) {
      console.error("Error fetching blog comments:", error)
      setCommentsError(t("blog.commentsLoadFailed"))
    } finally {
      setCommentsLoading(false)
      setLoadingMoreComments(false)
    }
  }

  const handleToggleComments = () => {
    if (commentsLoading) return

    const willOpen = !showComments
    setShowComments(willOpen)

    if (willOpen && comments.length === 0) {
      void fetchComments(1)
    }
  }

  const handleLoadMoreComments = () => {
    if (
      commentsPage < commentsTotalPages &&
      !loadingMoreComments
    ) {
      void fetchComments(commentsPage + 1, true);
    }
  }

  const handleLike = async () => {
    if (likesLoading) return

    setLikesLoading(true)

    try {
      const result = await setBlogLike(post.id, !likes.isLiked)

      setLikes({
        isLiked: result.isLiked,
        count: result.count,
      });
    } catch (error) {
      console.error("Error updating blog like:", error)
      notify(
        error instanceof Error
          ? error.message
          : t("feed.likeFailed")
      );
    } finally {
      setLikesLoading(false)
    }
  }

  const handleAddComment = async () => {
    const content = newComment.trim()

    if (!content || commentSubmitting) return

    setCommentSubmitting(true)
    setCommentsError("")

    try {
      const comment = await createBlogComment(post.id, content)

      setComments((previous) => [...previous, comment])
      setCommentCount((previous) => previous + 1)
      setNewComment("")
    } catch (error) {
      console.error("Error creating blog comment:", error)
      setCommentsError(error instanceof Error ? error.message : t("blog.commentFailed"))
    } finally {
      setCommentSubmitting(false)
    }
  };

  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);

    try {
      await deleteBlog(post.id)

      notify(t("blog.deleted"))
      onDelete?.(post.id)
      setShowDeleteConfirm(false)
    } catch (error) {
      console.error("Error deleting blog:", error)

      notify(error instanceof Error ? error.message : t("blog.deleteFailed"))
      setDeleting(false);
    }
  }

  return (
    <article className="w-full overflow-hidden rounded-2xl border border-gray-100 bg-white text-gray-900 shadow-sm">

      <div className="flex items-center justify-between border-b border-gray-50 p-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link
            href={`/profile/${post.user.id}`}
            aria-label={t("people.viewProfile", { name: post.user.username })}
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active"
          >
            {post.user.avatarUrl ? (
              <img src={post.user.avatarUrl} alt={`${post.user.username}'s avatar`} className="h-full w-full object-cover"/>
            ) : (
              <span className="text-sm font-semibold">
                {post.user.username
                  .split(" ")
                  .map((word) => word[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </Link>

          <div className="min-w-0">
            <Link href={`/profile/${post.user.id}`} className="text-sm font-bold hover:underline">
              {post.user.username}
            </Link>

            {formattedDate && (<p className="mt-0.5 text-xs text-gray-500">{formattedDate}</p>)}
          </div>
        </div>

        {isOwner && (
          <div className="relative">
            <button type="button" onClick={() => setShowMenu((previous) => !previous)} aria-label={t("feed.moreOptions")} aria-expanded={showMenu} className="rounded-full p-2 hover:bg-gray-100">
              <MoreHorizontal className="size-5" />
            </button>

            {showMenu && (
              <div className="absolute right-0 top-10 z-20 w-48 rounded-xl border border-gray-100 bg-white py-2 shadow-lg">
                <button
                  type="button"
                  onClick={() => { setShowMenu(false); setShowDeleteConfirm(true); }}
                  className="flex w-full items-center gap-3 px-4 py-2 text-sm text-red-500 hover:bg-red-50"
                >
                  <Trash2 className="size-4" />{t("blog.delete")}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="px-4 pb-4 pt-5">
        <div className="mb-4 flex items-center gap-2">
          <span className="text-sm font-bold uppercase tracking-[0.12em] text-amber-700">{post.category}</span>
        </div>
        <h2 className="text-2xl font-semibold leading-tight text-gray-900 break-words">{post.title}</h2>
        <p className="mt-4 whitespace-pre-wrap break-words text-[0.9375rem] leading-7 text-gray-700">{post.body}</p>
      </div>

      <div className="flex items-center gap-5 px-4 pt-2">
        <button type="button" onClick={handleLike} disabled={likesLoading} aria-label={likes.isLiked ? t("blog.unlike") : t("blog.like")} aria-pressed={likes.isLiked}
          className={`transition-colors ${
            likes.isLiked ? "text-amber-500" : "text-gray-700 hover:text-amber-500" } disabled:opacity-50`} >
          <Heart className="size-6" fill={likes.isLiked ? "currentColor" : "none"} />
        </button>

        <button type="button" onClick={handleToggleComments} aria-label={t("feed.showComments")} aria-expanded={showComments} className="text-gray-700 hover:text-blue-600">
          <MessageCircle className="size-6" />
        </button>
      </div>

      <div className="px-4 pt-2">
        <p className="text-xs font-bold text-gray-900"> {t(likes.count === 1 ? "feed.likeCount" : "feed.likesCount", { count: likes.count.toLocaleString(t("meta.locale")) })} </p>
      </div>

      <div className="px-4 pb-4 pt-3">
        <button type="button" onClick={handleToggleComments} className="text-xs text-gray-500 hover:text-gray-800" >
          {showComments ? t("feed.hideComments") : t(commentCount === 1 ? "feed.viewComment" : "feed.viewComments", { count: commentCount })}
        </button>

        {showComments && (
          <div className="mt-3 space-y-3">
            {commentsLoading && (
              <p className="text-sm text-gray-500">{t("feed.loadingComments")}</p>
            )}

            {commentsError && (
              <p role="alert" className="text-sm text-red-500">{commentsError}</p>
            )}

            {!commentsLoading &&
              comments.length === 0 &&
              !commentsError && (
                <p className="text-sm text-gray-500">{t("profile.noComments")}</p>
              )}

            {comments.map((comment) => (
                <Comment
                  key={comment.id}
                  username={comment.user.username}
                  text={comment.content}
                  userId={comment.user.id}
                  avatarUrl={comment.user.avatarUrl}
                  createdAt={comment.createdAt}
                />
            ))}

            {commentsError && (
              <button type="button" onClick={() => void fetchComments(1)} className="text-xs font-semibold text-amber-700 hover:underline">{t("common.retry")}</button>)}

            {!commentsLoading &&
              !commentsError &&
              commentsPage < commentsTotalPages && (
                <button type="button" onClick={handleLoadMoreComments} disabled={loadingMoreComments}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 py-2.5 text-sm font-semibold text-gray-900 transition-colors hover:bg-amber-100 disabled:opacity-50">
                  {loadingMoreComments ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      {t("common.loading")}
                    </>
                  ) : (
                    t("feed.loadMore")
                  )}
                </button>
              )}

            <form onSubmit={(event) => {   event.preventDefault();   void handleAddComment(); }} className="flex items-center gap-2 pt-2" >
              <input type="text" value={newComment} onChange={(event) => setNewComment(event.target.value)} placeholder={t("feed.commentPlaceholder")} maxLength={1000}
                className="min-w-0 flex-1 rounded-full border border-gray-200 px-4 py-2 text-sm outline-none focus:border-amber-400" />

              <button type="submit" disabled={!newComment.trim() || commentSubmitting}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-black transition hover:bg-amber-600 disabled:opacity-50">
                {commentSubmitting ? t("feed.posting") : t("feed.post")}
              </button>
            </form>
          </div>
        )}
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div role="alertdialog" aria-modal="true" aria-labelledby="delete-blog-title" className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl" >
            <div className="flex items-center justify-between">
              <h3 id="delete-blog-title" className="text-lg font-bold">{t("blog.deleteTitle")}</h3>

              <button type="button" onClick={() => setShowDeleteConfirm(false)} disabled={deleting} aria-label={t("common.close")} className="text-gray-500 hover:text-gray-900 disabled:opacity-50">
                <X className="size-5" />
              </button>
            </div>

            <p className="mt-2 text-sm text-gray-500">
              {t("blog.deleteConfirm")}
            </p>

            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setShowDeleteConfirm(false)} disabled={deleting}
                className="flex-1 rounded-xl bg-gray-100 p-3 text-sm font-semibold disabled:opacity-50" > {t("common.cancel")}
              </button>

              <button type="button" onClick={() => void handleDelete()} disabled={deleting}
                className="flex-1 rounded-xl bg-red-500 p-3 text-sm font-semibold text-white disabled:opacity-50">
                {deleting ? t("feed.deleting") : t("common.delete")}
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
};
