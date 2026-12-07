"use client";

import { useEffect, useState } from "react";
import { DiscoverPeople } from "./discover_people";
import { CreatePost } from "./create_post";
import { PostCard } from "./post_card";
import { apiFetch, getMe } from "@/lib/auth";
import { apiUpload } from "@/lib/upload";
import { CreateBlogPost } from "@/components/blogs/create_blog";
import { createBlog, type CreateBlogInput } from "@/lib/blogs";
import { useToast } from "@/components/ui/Toast";

type FeedTab = "posts" | "blogs";

interface BackendPostImage {
  fileUrl: string;
}

interface BackendPost {
  id: string;
  content: string | null;
  imageUrl: string | null;
  tags: string[];
  images?: BackendPostImage[];
  createdAt: string;
  user: {
    id: string;
    username: string;
    avatarUrl: string | null;
  };
  _count: {
    likes: number;
    comments: number;
  };
}

export function Feed() {
  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [sharedPostId, setSharedPostId] = useState<string | null>(null);

  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [activeTab, setActiveTab] = useState<FeedTab>("posts");
  const notify = useToast();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postId = params.get("post");

    if (postId) {
      setSharedPostId(postId);
    }
  }, []);

  useEffect(() => {
    if (activeTab!== "posts" || loading || !sharedPostId)
        return;
    const postElement = document.getElementById(`post-${sharedPostId}`);

    postElement?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [loading, posts, sharedPostId, activeTab]);

  useEffect(() => {
    getMe().then((user) => setCurrentUserId(user?.id ?? null));
  }, []);

  const fetchPosts = async (page: number, loadMore = false) => {
    try {
      if (loadMore) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      const response = await apiFetch(
        `/posts?page=${page}&limit=10`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch posts (${response.status})`);
      }

      const result = await response.json();

      const newPosts: BackendPost[] = result.data ?? [];

      if (loadMore) {
        setPosts((previousPosts) => [
          ...previousPosts,
          ...newPosts,
        ]);
      } else {
        setPosts(newPosts);
      }

      setCurrentPage(result.meta.page);
      setTotalPages(result.meta.totalPages);
      setError("");
    } catch (err) {
      console.error("Error fetching posts:", err);
      setError("Could not load posts.");
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };  
  

  useEffect(() => {
    fetchPosts(1);
  }, []);

  const handleLoadMore = () => {
    if (currentPage < totalPages && !loadingMore) {
      fetchPosts(currentPage + 1, true);
    }
};

  const handleCreatePost = async (
    post: { caption: string; images: File[] },
    onProgress: (percent: number) => void
  ) => {
    if (post.images.length > 1) {
      throw new Error("A post can contain only one image.");
    }
    const formData = new FormData();

    formData.append("content", post.caption);

    if (post.images.length === 1) {
      formData.append("files", post.images[0]);
    }
    
    const newPost = await apiUpload<BackendPost>("/posts", formData, onProgress);

    setPosts((previousPosts) => [
      {
        ...newPost,
        tags: newPost.tags ?? [],
        _count: {
          likes: newPost._count?.likes ?? 0,
          comments: newPost._count?.comments ?? 0,
        },
      },
      ...previousPosts,
    ]);
  };

  const handleCreateBlogPost = async (data: CreateBlogInput) => {
    await createBlog(data);
    notify("Blog published successfully");
    };

  const handleDeletePost = (postId: string) => {
    setPosts((previousPosts) =>
      previousPosts.filter((item) => item.id !== postId)
    );
  };

  return (
    <main className="min-h-screen bg-[#F8F9FA] text-gray-900 pt-6 pb-16 flex justify-center px-4 sm:px-6">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <DiscoverPeople />

              <div role="tablist" aria-label="Feed content" className="mb-4 flex items-center rounded-xl border border-line bg-white p-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]"
            >
              {(["posts", "blogs"] as const).map((tab) => (
                <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)}
                  className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                    activeTab === tab ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"}`}>
                  {tab}
                </button>
              ))}
            </div>

        {activeTab === "posts" && (
          <>
            <CreatePost onCreatePost={handleCreatePost} />
            {loading && (
              <p className="text-center text-gray-500">
                Loading posts...
              </p>
            )}

            {error && (
              <p className="text-center text-red-500">
                {error}
              </p>
            )}

            {!loading &&
              !error &&
              posts.map((post) => (
                <div
                  key={post.id}
                  id={`post-${post.id}`}
                  className={
                    sharedPostId === post.id
                      ? "ring-2 ring-amber-400 rounded-2xl"
                      : ""
                  }
                >
                  <PostCard
                    postId={post.id}
                    caption={post.content ?? ""}
                    imageUrl={post.imageUrl}
                    images={
                      post.images?.map((image) => image.fileUrl) ?? []
                    }
                    tags={post.tags ?? []}
                    username={post.user.username}
                    createdAt={post.createdAt}
                    initialLikes={post._count?.likes ?? 0}
                    initialComments={post._count?.comments ?? 0}
                    isOwner={post.user.id === currentUserId}
                    onDelete={handleDeletePost}
                  />
                </div>
              ))}

            {!loading &&
              posts.length > 0 &&
              currentPage < totalPages && (
                <button type="button" onClick={handleLoadMore} disabled={loadingMore}
                  className="w-full py-3 rounded-xl bg-[#f8b50e] border border-[#f8b50e] text-[#0b0e12] font-semibold hover:bg-[#e5a500] disabled:opacity-50 flex items-center justify-center gap-2 transition-colors">
                  {loadingMore ? (
                    <>
                      <span className="w-5 h-5 border-2 border-black/20 border-t-[#0b0e12] rounded-full animate-spin" />
                      Loading...
                    </>
                  ) : (
                    "Load More"
                  )}
                </button>
              )}
          </>
        )}

        {activeTab === "blogs" && (
          <CreateBlogPost
            onCreateBlogPost={handleCreateBlogPost}
          />
        )}
      </div>
    </main>
  );
}