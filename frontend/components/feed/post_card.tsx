
"use client";
import {getPostLikes, setPostLike,updatePost, deletePost,} from "@/lib/posts";
import React, { useEffect, useState } from "react";
import {Heart,MessageCircle,MoreHorizontal,Pencil,Trash2,X,Tags,ChevronDown,Sparkles,Loader2,} from "lucide-react";
import { Comment } from "./comment";
import { apiFetch, recognizeImage } from "@/lib/auth";
import Link from "next/link";

interface CommentData {
  id: string;
  userId: string;
  username: string;
  avatarUrl: string | null;
  text: string;
  createdAt: string
  
}

interface BackendComment {
  id: string;
  content: string;
  createdAt: string,
  user: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
}



interface PostCardProps {
  postId: string;
  userId: string;
  avatarUrl: string | null;
  caption: string;
  imageUrl: string | null;
  images?: string[];
  tags: string[];
  username: string;
  createdAt: string;
  initialLikes: number;
  initialComments: number;
  isOwner: boolean;
  onDelete: (postId: string) => void;
  onTagClick: (tag: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  postId,
  userId,
  avatarUrl,
  caption,
  imageUrl,
  images = [],
  tags = [],
  username,
  createdAt,
  initialLikes,
  initialComments,
  isOwner,
  onDelete,
  onTagClick,
}) => {
  const [likeState, setLikeState] = useState({
    liked: false,
    count: initialLikes,
  });
  const [likesLoading, setLikesLoading] = useState(false);
  const [showComments, setShowComments] = useState(false);
  const [showTags, setShowTags] = useState(false);
  const [comments, setComments] = useState<CommentData[]>([]);
  const [commentCount, setCommentCount] = useState(initialComments);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState("");
  const [newComment, setNewComment] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);




  const [showMenu, setShowMenu] = useState(false);

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [currentCaption, setCurrentCaption] = useState(caption);
  const [editedCaption, setEditedCaption] = useState(caption);
  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState("");

  const [currentCommentsPage, setCurrentCommentsPage] = useState(1);
  const [totalCommentsPages, setTotalCommentsPages] = useState(1);
  const [loadingMoreComments, setLoadingMoreComments] = useState(false);

  // Temporary AI descriptions for images.
  const [imageDescriptions, setImageDescriptions] = useState<
    Record<string, string>
  >({});

  // Controls whether each description is visible.
  const [visibleDescriptions, setVisibleDescriptions] = useState<
    Record<string, boolean>
  >({});

  const [analyzingImage, setAnalyzingImage] = useState<string | null>(null);
  const [recognitionError, setRecognitionError] = useState<
    Record<string, string>
  >({});

  const displayedImages =
    images.length > 0 ? images : imageUrl ? [imageUrl] : [];

  // Get likes count and current user's like status.

  useEffect(() => {
    getPostLikes(postId)
      .then((d) => setLikeState({ liked: d.isLiked, count: d.count }))
      .catch((e) => console.error("Error fetching likes:", e));
  }, [postId]);
  // Recognize an image, or show its existing description.
  const handleRecognizeImage = async (imageUrl: string) => {
    if (analyzingImage) return;

    // A description already exists: show it without calling the AI again.
    if (imageDescriptions[imageUrl]) {
      setVisibleDescriptions((previous) => ({
        ...previous,
        [imageUrl]: true,
      }));
      return;
    }

    setAnalyzingImage(imageUrl);

    setRecognitionError((previous) => {
      const updated = { ...previous };
      delete updated[imageUrl];
      return updated;
    });

    try {
      const imageResponse = await apiFetch(imageUrl);

      if (!imageResponse.ok) {
        throw new Error("Could not load this image.");
      }

      const blob = await imageResponse.blob();

      const file = new File(
        [blob],
        imageUrl.split("/").pop() || "post-image.jpg",
        { type: blob.type || "image/jpeg" }
      );

      const description = await recognizeImage(file);

      setImageDescriptions((previous) => ({
        ...previous,
        [imageUrl]: description,
      }));

      setVisibleDescriptions((previous) => ({
        ...previous,
        [imageUrl]: true,
      }));
    } catch (error) {
      console.error("Image recognition error:", error);

      setRecognitionError((previous) => ({
        ...previous,
        [imageUrl]:
          error instanceof Error
            ? error.message
            : "Could not recognize this image. Please try again.",
      }));
    } finally {
      setAnalyzingImage(null);
    }
  };

  // Hide a description without deleting it.
  const handleHideDescription = (imageUrl: string) => {
    setVisibleDescriptions((previous) => ({
      ...previous,
      [imageUrl]: false,
    }));
  };

  // Completely remove the temporary description.
  const handleRemoveDescription = (imageUrl: string) => {
    setImageDescriptions((previous) => {
      const updated = { ...previous };
      delete updated[imageUrl];
      return updated;
    });

    setVisibleDescriptions((previous) => {
      const updated = { ...previous };
      delete updated[imageUrl];
      return updated;
    });

    setRecognitionError((previous) => {
      const updated = { ...previous };
      delete updated[imageUrl];
      return updated;
    });
  };

 

  // get comments from the backend.
  const fetchComments = async (page = 1, loadMore = false) => {
  if (loadMore) {
    setLoadingMoreComments(true);
  } else {
    setCommentsLoading(true);
  }

  setCommentsError("");

  try {
    const response = await apiFetch(
      `/posts/${postId}/comments?page=${page}&limit=10`
    );

    if (!response.ok) {
      throw new Error("Failed to load comments");
    }

    const json = await response.json();
    const data: BackendComment[] = json.data ?? [];

    const commentsData: CommentData[] = data.map((comment) => ({
      id: comment.id,
      userId: comment.user.id,
      username: comment.user.username,
      avatarUrl: comment.user.avatarUrl,
      text: comment.content,
      createdAt: comment.createdAt,
    }));

    if (loadMore) {
      setComments((previous) => [
        ...previous,
        ...commentsData,
      ]);
    } else {
      setComments(commentsData);
    }

    setCurrentCommentsPage(json.meta.page);
    setTotalCommentsPages(json.meta.totalPages);

  } catch (error) {
    console.error("Error fetching comments:", error);
    setCommentsError("Could not load comments.");
  } finally {
    setCommentsLoading(false);
    setLoadingMoreComments(false);
  }
};
  const handleToggleComments = () => {
    const willOpen = !showComments;
    setShowComments(willOpen);

    if (willOpen) {
      setCurrentCommentsPage(1);
      fetchComments();
    }
  };

  const handleLoadMoreComments = () => {
  if (
    currentCommentsPage < totalCommentsPages &&
    !loadingMoreComments
  ) {
    fetchComments(currentCommentsPage + 1, true);
  }
};

  const handleLike = async () => {
    if (likesLoading) return;
    setLikesLoading(true);
    try {
      const d = await setPostLike(postId, !likeState.liked);
      setLikeState({ liked: d.isLiked, count: d.count });
    } catch (error) {
      console.error("Error updating like:", error);
    } finally {
      setLikesLoading(false);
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
          userId: data.user.id,
          username: data.user.username,
          avatarUrl: data.user.avatarUrl,
          text: data.content,
          createdAt: data.createdAt,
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
      await updatePost(postId, editedCaption.trim());
      setCurrentCaption(editedCaption.trim());
      setShowEditModal(false);
    } catch (error) {
      console.error("Error editing post:", error);
      setEditError("Could not save your changes. Please try again.");
    } finally {
      setEditing(false);
    }
  };

  // Delete the post from the backend.
  const handleDelete = async () => {
    if (deleting) return;

    setDeleting(true);
    setDeleteError("");

    try {
      await deletePost(postId);
  

      onDelete(postId);
      setShowDeleteConfirm(false);
    } catch (error) {
      console.error("Error deleting post:", error);
      setDeleteError("Could not delete this post. Please try again.");
    } finally {
      setDeleting(false);
    }
  };



  const postDate = new Date(createdAt);

  const formattedDate = Number.isNaN(postDate.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(postDate);

  return (
    <div className="w-full bg-white text-gray-900 rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
      {/* header */}
      <div className="p-4 flex items-center justify-between border-b border-gray-50">
        <div className="flex items-center gap-3">
          <Link
            href={`/profile/${userId}`}
            aria-label={`View ${username}'s profile`}
            className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-active"
          >
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={`${username}'s avatar`}
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-sm font-semibold">                
              {username
                  .split(" ")
                  .map((w) => w[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase()}
              </span>
            )}
          </Link>

          <div>
            <Link
              href={`/profile/${userId}`}
              className="font-bold text-sm hover:underline"
            >
              {username}
            </Link>
            {formattedDate && (
              <p className="text-xs text-gray-500 mt-0.5">
                {formattedDate}
              </p>
            )}
          </div>
        </div>

        {/* more options */}
        {isOwner && (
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
                </div>
              )}
            </div>
          )}
        </div>

      {/* post images and AI recognition */}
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

            const description = imageDescriptions[image];
            const isDescriptionVisible = visibleDescriptions[image] === true;
            const isAnalyzing = analyzingImage === image;
            const error = recognitionError[image];

            return (
              <div
                key={`${image}-${index}`}
                className={`min-w-0 ${isLastOddImage ? "col-span-2" : ""}`}
              >
                <img
                  src={image}
                  alt={`Post image ${index + 1}`}
                  className="w-full h-80 object-cover"
                />

                <div className="p-3">
                  <button
                    type="button"
                    onClick={() => handleRecognizeImage(image)}
                    disabled={analyzingImage !== null}
                    className="flex items-center gap-2 px-3 py-2 rounded-lg bg-amber-50 text-amber-800 hover:bg-amber-100 text-xs font-semibold transition disabled:opacity-50"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analyzing image...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        {description
                          ? isDescriptionVisible
                            ? "Recognized"
                            : "Show description"
                          : "AI recognition"}
                      </>
                    )}
                  </button>

                  {error && (
                    <p className="mt-2 text-xs text-red-500">
                      {error}
                    </p>
                  )}

                  {description && isDescriptionVisible && (
                    <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2">
                          <Sparkles className="w-4 h-4 text-amber-700" />
                          <p className="text-xs font-bold text-amber-800">
                            AI Description
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => handleHideDescription(image)}
                            className="text-xs font-medium text-gray-500 hover:text-gray-800"
                          >
                            Hide
                          </button>

                          <button
                            type="button"
                            onClick={() => handleRemoveDescription(image)}
                            aria-label="Remove AI description"
                            title="Remove description"
                            className="text-gray-400 hover:text-red-500 transition"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-gray-700 leading-relaxed">
                        {description}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

        </div>
      )}
      

      {/* caption when there is no image */}
      {displayedImages.length === 0 && currentCaption && (
        <div className="px-4 pt-4">
          <p className="text-sm text-gray-800 break-words [overflow-wrap:anywhere] whitespace-pre-wrap">
            <Link
                href={`/profile/${userId}`}
                className="font-bold mr-2 hover:text-amber-700 hover:underline"
              >
                {username}
              </Link>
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
                ? "text-amber-500"
                : "text-gray-700 hover:text-amber-500"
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

          {/* AI-generated tags button */}
          {tags.length > 0 && (
            <button
              onClick={() => setShowTags((previous) => !previous)}
              aria-label="Show post tags"
              aria-expanded={showTags}
              className={`flex items-center gap-1.5 transition-colors ${
                showTags
                  ? "text-amber-600"
                  : "text-gray-700 hover:text-amber-600"
              }`}
            >
              <Tags className="w-5 h-5" />
              <span className="text-xs font-semibold">Tags</span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${
                  showTags ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>
      </div>

      {/* expandable tags */}
      {showTags && tags.length > 0 && (
        <div className="px-4 pt-3">
          <div className="rounded-xl bg-amber-50 border border-amber-100 p-3">
            <div className="flex items-center gap-2 mb-2">
              <Tags className="w-4 h-4 text-amber-700" />
              <p className="text-xs font-bold text-amber-800">
                AI-generated tags
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {tags.map((tag, index) => (
                <button
                  key={`${tag}-${index}`}
                  type="button"
                  onClick={() =>
                    onTagClick(tag.replace(/^#/, "").trim().toLowerCase())
                  }
                  className="px-3 py-1 rounded-full bg-white border border-amber-200 text-xs font-medium text-amber-800 hover:bg-amber-100 hover:border-amber-400 transition"
                >
                  #{tag.replace(/^#/, "")}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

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
            <Link
              href={`/profile/${userId}`}
              className="font-bold mr-2 hover:text-amber-700 hover:underline"
            >
              {username}
            </Link>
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

            {/* Display comments */}
            {comments.map((comment) => (
              <div key={comment.id}>
                <Comment
                  userId={comment.userId}
                  username={comment.username}
                  avatarUrl={comment.avatarUrl}
                  createdAt={comment.createdAt}
                  text={comment.text}
                />
              </div>
            ))}

            {/* Load more comments */}
            {!commentsLoading &&
              comments.length > 0 &&
              currentCommentsPage < totalCommentsPages && (
                <button
                  onClick={handleLoadMoreComments}
                  disabled={loadingMoreComments}
                  className="w-full py-2.5 rounded-xl bg-[#f8b50e] border border-[#f8b50e] text-[#0b0e12] font-semibold hover:bg-[#e5a500] disabled:opacity-50 flex items-center justify-center gap-2 transition-colors"
                >
                  {loadingMoreComments ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    "Load More"
                  )}
                </button>
              )}

            {/* Add a new comment */}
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
                maxLength={1000}
                className="flex-1 text-sm border border-gray-200 rounded-full px-4 py-2 outline-none focus:border-amber-400"
              />

              <button
                onClick={handleAddComment}
                disabled={!newComment.trim() || commentSubmitting}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-bold text-black bg-amber-500 hover:bg-amber-600 active:bg-amber-700 disabled:opacity-50 transition shadow-xs"
              >
                {commentSubmitting ? "Posting..." : "Post"}
              </button>
            </div>
          </div>
        )}
      </div>

            


      {/* edit */}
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
               maxLength={2000}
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