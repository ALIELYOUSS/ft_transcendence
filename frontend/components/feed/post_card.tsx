"use client";

import React, { useEffect, useState } from "react";
import {Heart,MessageCircle,Send,MoreHorizontal,User,Pencil,Trash2,X,Copy,} from "lucide-react";
import { Comment } from "./comment";
import { apiFetch } from "@/lib/auth";

interface CommentData {
  id: string;
  username: string;
  text: string;
  replies: CommentData[];
  likesCount: number;
  isLiked: boolean;
}

interface BackendComment {
  id: string;
  content: string;
  parentId: string | null;
  user: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  replies?: BackendComment[];
}

interface LikesResponse {
  count: number;
  isLiked: boolean;
}

interface PostCardProps {
  postId: string;
  caption: string;
  imageUrl: string | null;
  images?: string[];
  username: string;
  initialLikes: number;
  initialComments: number;
  isOwner: boolean;
  onDelete: (postId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  postId,
  caption,
  imageUrl,
  images = [],
  username,
  initialLikes,
  initialComments,
  isOwner,
  onDelete,
}) => {
  const [likeState, setLikeState] = useState({
    liked: false,
    count: initialLikes,
  });
  const [likesLoading, setLikesLoading] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [commentCount, setCommentCount] = useState(initialComments);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState("");
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState("");
  const [replySubmitting, setReplySubmitting] = useState(false);
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const [likingCommentId, setLikingCommentId] = useState<string | null>(null);

  const [showShareModal, setShowShareModal] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState("");

  const [showMenu, setShowMenu] = useState(false);
  
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [currentCaption, setCurrentCaption] = useState(caption);
  const [editedCaption, setEditedCaption] = useState(caption);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState("");

  // the backend already returns a relative URL like /uploads/xxx.jpg
  const displayedImages =
    images.length > 0 ? images : imageUrl ? [imageUrl] : [];
  // get  likes count and the current user's like status.
  useEffect(() => {
    const fetchLikes = async () => {
      try {
        const response = await apiFetch(`/posts/${postId}/likes`);
        if (!response.ok) throw new Error("Failed to load likes");

        const data: LikesResponse = await response.json();
        setLikeState({ liked: data.isLiked, count: data.count });
      } catch (error) {
        console.error("Error fetching likes:", error);
      }
    };

    fetchLikes();
  }, [postId]);

  // get likes count  for a comment or reply.
  const fetchCommentLikes = async (
    commentId: string
  ): Promise<LikesResponse> => {
    try {
      const response = await apiFetch(`/comments/${commentId}/likes`);

      if (!response.ok) {
        throw new Error("Failed to load comment likes");
      }

      return await response.json();
    } catch (error) {
      console.error("Error fetching comment likes:", error);
      return { count: 0, isLiked: false };
    }
  };

  // get comments from the backend.
  const fetchComments = async () => {
    setCommentsLoading(true);
    setCommentsError("");

    try {
      const response = await apiFetch(`/posts/${postId}/comments`);

      if (!response.ok) {
        throw new Error("Failed to load comments");
      }

      const data: BackendComment[] = await response.json();

      const commentsWithLikes = await Promise.all(
        data.map(async (comment) => {
          const likes = await fetchCommentLikes(comment.id);

          const repliesWithLikes = await Promise.all(
            (comment.replies ?? []).map(async (reply) => {
              const replyLikes = await fetchCommentLikes(reply.id);

              return {
                id: reply.id,
                username: reply.user.username,
                text: reply.content,
                replies: [],
                likesCount: replyLikes.count,
                isLiked: replyLikes.isLiked,
              };
            })
          );

          return {
            id: comment.id,
            username: comment.user.username,
            text: comment.content,
            replies: repliesWithLikes,
            likesCount: likes.count,
            isLiked: likes.isLiked,
          };
        })
      );

      setComments(commentsWithLikes);

      setCommentCount(
        data.reduce(
          (count, comment) =>
            count + 1 + (comment.replies?.length ?? 0),
          0
        )
      );
    } catch (error) {
      console.error("Error fetching comments:", error);
      setCommentsError("Could not load comments.");
    } finally {
      setCommentsLoading(false);
    }
  };

  const handleToggleComments = () => {
    const willOpen = !showComments;
    setShowComments(willOpen);

    if (willOpen) {
      fetchComments();
    }
  };

  // create or remove a like in the database.
  const handleLike = async () => {
    if (likesLoading) return;

    setLikesLoading(true);

    try {
      const method = likeState.liked ? "DELETE" : "POST";

      const response = await apiFetch(`/posts/${postId}/likes`, {
        method,
      });

      if (!response.ok) {
        throw new Error("Failed to update like");
      }

      const likesResponse = await apiFetch(`/posts/${postId}/likes`);

      if (!likesResponse.ok) {
        throw new Error("Failed to refresh likes");
      }

      const data: LikesResponse = await likesResponse.json();

      setLikeState({
        liked: data.isLiked,
        count: data.count,
      });
    } catch (error) {
      console.error("Error updating like:", error);
    } finally {
      setLikesLoading(false);
    }
  };

  // Like or unlike a comment or a reply.
  const handleCommentLike = async (commentId: string) => {
    if (likingCommentId !== null) return;

    // find the comment or reply in the current comments state.
    const parentComment = comments.find(
      (comment) =>
        comment.id === commentId ||
        comment.replies.some((reply) => reply.id === commentId)
    );

    if (!parentComment) return;

    // determine whether the target is a root comment or a reply.
    const target =
      parentComment.id === commentId
        ? parentComment
        : parentComment.replies.find((reply) => reply.id === commentId);

    if (!target) return;

    setLikingCommentId(commentId);

    try {
      const response = await apiFetch(
        `/comments/${commentId}/likes`,
        {
          method: target.isLiked ? "DELETE" : "POST",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to update comment like");
      }

      const data: LikesResponse = await response.json();

      // update the correct comment or reply without replacing the whole list.
      setComments((previous) =>
        previous.map((comment) => {
          if (comment.id === commentId) {
            return {
              ...comment,
              likesCount: data.count,
              isLiked: data.isLiked,
            };
          }

          return {
            ...comment,
            replies: comment.replies.map((reply) =>
              reply.id === commentId
                ? {
                    ...reply,
                    likesCount: data.count,
                    isLiked: data.isLiked,
                  }
                : reply
            ),
          };
        })
      );
    } catch (error) {
      console.error("Error updating comment like:", error);
      setCommentsError("Could not update the like. Please try again.");
    } finally {
      setLikingCommentId(null);
    }
  };

  // create a comment in the database.
  const handleAddComment = async () => {
    const content = newComment.trim();

    if (!content || commentSubmitting) return;

    setCommentSubmitting(true);
    setCommentsError("");

    try {
      const response = await apiFetch(`/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });

      if (!response.ok) {
        throw new Error("Failed to create comment");
      }

      const data: BackendComment = await response.json();

      setComments((previous) => [
        ...previous,
        {
          id: data.id,
          username: data.user.username,
          text: data.content,
          replies: [],
          likesCount: 0,
          isLiked: false,
        },
      ]);

      setCommentCount((previous) => previous + 1);
      setNewComment("");
    } catch (error) {
      console.error("Error creating comment:", error);
      setCommentsError("Could not post your comment. Please try again.");
    } finally {
      setCommentSubmitting(false);
    }
  };

  // create a reply in the database.
  const handleAddReply = async () => {
    const content = replyContent.trim();

    if (!content || !replyingTo || replySubmitting) return;

    setReplySubmitting(true);
    setCommentsError("");

    try {
      const response = await apiFetch(`/posts/${postId}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          content,
          parentId: replyingTo,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to create reply");
      }

      const data: BackendComment = await response.json();

      const newReply: CommentData = {
        id: data.id,
        username: data.user.username,
        text: data.content,
        replies: [],
        likesCount: 0,
        isLiked: false,
      };

      setComments((previous) =>
        previous.map((comment) =>
          comment.id === replyingTo
            ? {
                ...comment,
                replies: [...comment.replies, newReply],
              }
            : comment
        )
      );

      setCommentCount((previous) => previous + 1);
      setReplyContent("");
      setReplyingTo(null);
    } catch (error) {
      console.error("Error creating reply:", error);
      setCommentsError("Could not post your reply. Please try again.");
    } finally {
      setReplySubmitting(false);
    }
  };


  const handleShare = () => {
    const url = `${window.location.origin}/feed?post=${encodeURIComponent(postId)}`;

    setShareUrl(url);
    setLinkCopied(false);
    setShowShareModal(true);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setLinkCopied(true);
    } catch (error) {
      console.error("Could not copy link:", error);
      alert("Could not copy the link. Please copy the URL manually.");
    }
  };

  const handleEdit = () => {
    setEditedCaption(currentCaption);
    setEditError("");
    setShowEditModal(true);
    setShowMenu(false);
  };

  const handleSaveEdit = async () => {
    if (editing) return;

    setEditing(true);
    setEditError("");

    try {
      const response = await apiFetch(`/posts/${postId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: editedCaption.trim() }),
      });

      if (!response.ok) {
        throw new Error("Failed to edit post");
      }

      setCurrentCaption(editedCaption.trim());
      setShowEditModal(false);
    } catch (error) {
      console.error("Error editing post:", error);
      setEditError("Could not save your changes. Please try again.");
    } finally {
      setEditing(false);
    }
  };

  // delete the post from the backend.
  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
      const response = await apiFetch(`/posts/${postId}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete post");
      }

      onDelete(postId);
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error("Error deleting post:", error);
      setDeleteError("Could not delete this post. Please try again.");
    } finally {
      setDeleting(false);
    }
  };



  return (
    <div className="w-full bg-white text-gray-900 rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      {/* header */}
      <div className="p-4 flex items-center justify-between border-b border-gray-50">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-amber-100 flex items-center justify-center">
            <User className="w-5 h-5 text-amber-700" />
          </div>

          <div>
            <p className="font-bold text-sm">{username}</p>
          </div>
        </div>
        {/* more options */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="p-2 rounded-full hover:bg-gray-100"
            aria-label="More options"
          >
            <MoreHorizontal className="w-5 h-5" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-10 z-20 w-48 bg-white rounded-xl shadow-lg border border-gray-100 py-2">

              <button
                onClick={() => {
                  handleShare();
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2 flex items-center gap-3 text-sm hover:bg-gray-50"
              >
                <Send className="w-4 h-4" />
                Share post
              </button>

              {isOwner && (
                <>
                  <div className="border-t border-gray-100 my-1" />

                  <button
                    onClick={handleEdit}
                    className="w-full px-4 py-2 flex items-center gap-3 text-sm hover:bg-gray-50"
                  >
                    <Pencil className="w-4 h-4" />
                    Edit post
                  </button>

                  <button
                    onClick={() => {
                      setDeleteError("");
                      setShowDeleteConfirm(true);
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2 flex items-center gap-3 text-sm text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete post
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* post image */}
      {displayedImages.length > 0 && (
        <div
          className={`grid gap-2 ${
            displayedImages.length === 1 ? "grid-cols-1" : "grid-cols-2"
          }`}
        >
          {displayedImages.map((image, index) => {
            const isLastOddImage =
              displayedImages.length > 1 &&
              displayedImages.length % 2 !== 0 &&
              index === displayedImages.length - 1;

            return (
              <div
                key={`${image}-${index}`}
                className={isLastOddImage ? "col-span-2" : ""}
              >
                <img
                  src={image}
                  alt={`Post image ${index + 1}`}
                  className="w-full h-80 object-cover"
                />
              </div>
            );
          })}
        </div>
      )}

      {/* caption when there is no image */}
      {displayedImages.length === 0 && currentCaption && (
        <div className="px-4 pt-4">
          <p className="text-sm text-gray-800 break-words [overflow-wrap:anywhere] whitespace-pre-wrap">
            <span className="font-bold mr-2">{username}</span>
            {currentCaption}
          </p>
        </div>
      )}

      {/* actions */}
      <div className="px-4 pt-4 flex items-center justify-between">
        <div className="flex items-center gap-5">
          <button
            onClick={handleLike}
            disabled={likesLoading}
            aria-label="Like post"
            className={`transition-colors ${
              likeState.liked
                ? "text-red-500"
                : "text-gray-700 hover:text-red-500"
            } disabled:opacity-50`}
          >
            <Heart
              className="w-6 h-6"
              fill={likeState.liked ? "currentColor" : "none"}
            />
          </button>

          <button
            onClick={handleToggleComments}
            aria-label="Show comments"
            className="text-gray-700 hover:text-blue-600"
          >
            <MessageCircle className="w-6 h-6" />
          </button>

        </div>

      </div>

      {/* likes count */}
      <div className="px-4 pt-2">
        <p className="text-xs font-bold text-gray-900">
          {likeState.count.toLocaleString()} likes
        </p>
      </div>

      {/* caption when post has image */}
      {displayedImages.length > 0 && currentCaption && (
        <div className="px-4 pt-2">
          <p className="text-sm text-gray-800 break-words [overflow-wrap:anywhere] whitespace-pre-wrap">
            <span className="font-bold mr-2">{username}</span>
            {currentCaption}
          </p>
        </div>
      )}

      {/* comments */}
      <div className="px-4 pt-3 pb-4">
        <button
          onClick={handleToggleComments}
          className="text-xs text-gray-500 hover:text-gray-800"
        >
          {showComments
            ? "Hide comments"
            : `View all ${commentCount} ${
                commentCount === 1 ? "comment" : "comments"
              }`}
        </button>

        {showComments && (
          <div className="mt-3 space-y-3">
            {commentsLoading && (
              <p className="text-sm text-gray-500">Loading comments...</p>
            )}

            {commentsError && (
              <p className="text-sm text-red-500">{commentsError}</p>
            )}

            {!commentsLoading && comments.length === 0 && !commentsError && (
              <p className="text-sm text-gray-500">No comments yet.</p>
            )}

            {comments.map((comment) => (
              <div key={comment.id}>
                <Comment
                  id={comment.id}
                  username={comment.username}
                  text={comment.text}
                  likesCount={comment.likesCount}
                  isLiked={comment.isLiked}
                  likeLoadingId={likingCommentId}
                  replies={comment.replies}
                  onLike={handleCommentLike}
                  onReply={(commentId) => {
                    setReplyingTo(commentId);
                    setReplyContent("");
                  }}
                />

                {replyingTo === comment.id && (
                  <div className="ml-11 flex items-center gap-2 mt-2">
                    <input
                      type="text"
                      value={replyContent}
                      onChange={(event) =>
                        setReplyContent(event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          handleAddReply();
                        }
                      }}
                      placeholder={`Reply to ${comment.username}...`}
                      className="flex-1 text-xs border border-gray-200 rounded-full px-3 py-2 outline-none focus:border-amber-400"
                    />

                    <button
                      onClick={handleAddReply}
                      disabled={!replyContent.trim() || replySubmitting}
                      className="text-xs font-bold text-amber-600 disabled:opacity-40"
                    >
                      {replySubmitting ? "Sending..." : "Reply"}
                    </button>

                    <button
                      onClick={() => {
                        setReplyingTo(null);
                        setReplyContent("");
                      }}
                      className="text-xs text-gray-500"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            ))}

            <div className="flex items-center gap-2 pt-2">
              <input
                type="text"
                value={newComment}
                onChange={(event) => setNewComment(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    handleAddComment();
                  }
                }}
                placeholder="Write a comment..."
                className="flex-1 text-sm border border-gray-200 rounded-full px-4 py-2 outline-none focus:border-amber-400"
              />

              <button
                onClick={handleAddComment}
                disabled={!newComment.trim() || commentSubmitting}
                //className="text-sm font-bold text-amber-600 disabled:opacity-40"
                 className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 transition shadow-xs"
              >
                {commentSubmitting ? "Posting..." : "Post"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* share */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">Share post</h3>

              <button onClick={() => setShowShareModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <button
              onClick={handleCopyLink}
              className="w-full flex items-center justify-center gap-2 p-3 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-semibold"
            >
              <Copy className="w-4 h-4" />
              {linkCopied ? "Link copied!" : "Copy link"}
            </button>

            <button
              onClick={() => setShowShareModal(false)}
              className="w-full mt-3 p-3 rounded-xl text-sm text-gray-500 hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* edit  */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-bold">Edit post</h3>

              <button onClick={() => setShowEditModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>

            <textarea
              value={editedCaption}
              onChange={(event) => setEditedCaption(event.target.value)}
              className="w-full min-h-28 border border-gray-200 rounded-xl p-3 text-sm outline-none focus:border-amber-400"
            />

            {editError && (
              <p className="text-sm text-red-500 mt-3">{editError}</p>
            )}

            <button
              onClick={handleSaveEdit}
              disabled={editing}
              className="w-full mt-3 bg-amber-400 hover:bg-amber-500 rounded-xl p-3 font-bold text-sm disabled:opacity-50"
            >
              {editing ? "Saving..." : "Save changes"}
            </button>
          </div>
        </div>
      )}

      {/* delete confirmation */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-sm rounded-2xl p-5">
            <h3 className="font-bold text-lg">Delete post?</h3>

            <p className="text-sm text-gray-500 mt-2">
              Are you sure you want to delete this post?
            </p>

            {deleteError && (
              <p className="text-sm text-red-500 mt-3">{deleteError}</p>
            )}

            <div className="flex gap-3 mt-5">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                disabled={deleting}
                className="flex-1 p-3 rounded-xl bg-gray-100 text-sm font-semibold disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex-1 p-3 rounded-xl bg-red-500 text-white text-sm font-semibold disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};