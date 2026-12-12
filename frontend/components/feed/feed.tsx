
"use client";

import { useEffect, useState } from "react";
import { DiscoverPeople } from "./discover_people";
import { CreatePost } from "./create_post";
import { PostCard } from "./post_card";
import { apiFetch, getMe } from "@/lib/auth";
import { apiUpload } from "@/lib/upload";
import { CreateBlogPost } from "@/components/blogs/create_blog";
import { createBlog, type CreateBlogInput, getGlobalBlogs, type BlogFeedPost } from "@/lib/blogs";
import { useToast } from "@/components/ui/Toast";
import { BlogCard } from "@/components/blogs/BlogCard";
import { useT } from "@/lib/i18n/client";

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
  const t = useT();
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

  const [blogs, setBlogs] = useState<BlogFeedPost[]>([]);
  const [blogsLoading, setBlogsLoading] = useState(true);
  const [blogsPage, setBlogsPage] = useState(1);
  const [blogsTotalPages, setBlogsTotalPages] = useState(1);
  const [blogsLoadingMore, setBlogsLoadingMore] = useState(false);

  // Currently selected tag filter.
  const [selectedTag, setSelectedTag] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const postId = params.get("post");

    if (postId) {
      setSharedPostId(postId);
    }
  }, []);

  useEffect(() => {
    if (activeTab !== "posts" || loading || !sharedPostId) return;

    const postElement = document.getElementById(`post-${sharedPostId}`);

    postElement?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [loading, posts, sharedPostId, activeTab]);

  useEffect(() => {
    getMe().then((user) => setCurrentUserId(user?.id ?? null));
  }, []);

  const fetchPosts = async (
    page: number,
    loadMore = false,
    tag = selectedTag
  ) => {
    try {
      if (loadMore) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }

      const queryParams = new URLSearchParams({
        page: String(page),
        limit: "10",
      });

      if (tag) {
        queryParams.set("tag", tag);
      }

      const response = await apiFetch(
        `/posts?${queryParams.toString()}`
      );

      if (!response.ok) {
        throw new Error(`Failed to fetch posts`);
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
      setError(t("feed.postsLoadFailed"));
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  useEffect(() => {
    fetchPosts(1);
  }, []);

  // Filter posts when a tag is clicked.
  const handleTagClick = (tag: string) => {
    setSelectedTag(tag);
    setCurrentPage(1);
    fetchPosts(1, false, tag);
  };

  // Remove the selected tag and show all posts again.
  const handleClearTagFilter = () => {
    setSelectedTag("");
    setCurrentPage(1);
    fetchPosts(1, false, "");
  };

  const handleLoadMore = () => {
    if (currentPage < totalPages && !loadingMore) {
      fetchPosts(currentPage + 1, true);
    }
    if (!selectedTag && blogsPage < blogsTotalPages && !blogsLoadingMore) {
      fetchBlogs(blogsPage + 1, true);
    }
  };

  const handleCreatePost = async (
    post: { caption: string; images: File[] },
    onProgress: (percent: number) => void
  ) => {
    if (post.images.length > 1) {
      throw new Error(t("feed.oneImage"));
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

  const fetchBlogs = async (page: number, loadMore = false) => {
  try {
    if (loadMore) {
      setBlogsLoadingMore(true);
    } else {
      setBlogsLoading(true);
    }

    const result = await getGlobalBlogs(page, 10, "desc");

    if (loadMore) {
      setBlogs((previous) => [...previous, ...result.data]);
    } else {
      setBlogs(result.data);
    }

    setBlogsPage(result.meta.page);
    setBlogsTotalPages(result.meta.totalPages);
  } catch (error) {
    console.error("Error fetching blogs:", error);
  } finally {
    setBlogsLoading(false);
    setBlogsLoadingMore(false);
  }}

  useEffect(() => {
    fetchBlogs(1);
  }, []);

  const handleDeletePost = (postId: string) => {
    setPosts((previousPosts) =>
      previousPosts.filter((item) => item.id !== postId)
    );
  };

  const handleCreateBlogPost = async (data: CreateBlogInput) => {
    await createBlog(data);
    notify(t("feed.blogPublished"));

    await fetchBlogs(1);
    setActiveTab("posts");
  };

  const feedItems = [
    ...posts.map((post) => ({
      type: "post" as const,
      data: post,
    })),
    ...blogs.map((blog) => ({
      type: "blog" as const,
      data: blog,
    })),] 
    .filter((item) => item.type === "post" || !selectedTag)
    .sort(
      (a, b) =>
        new Date(b.data.createdAt).getTime() -
        new Date(a.data.createdAt).getTime()
  );

  return (
    <main className="min-h-screen bg-[#F8F9FA] text-gray-900 pt-6 pb-16 flex justify-center px-4 sm:px-6">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <DiscoverPeople />

        <div role="tablist" aria-label={t("feed.content")} className="mb-4 flex items-center rounded-xl border border-line bg-white p-1 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
          {(["posts", "blogs"] as const).map((tab) => (
            <button key={tab} type="button" role="tab" aria-selected={activeTab === tab} onClick={() => setActiveTab(tab)}
              className={`flex-1 rounded-lg px-4 py-2.5 text-sm font-semibold capitalize transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                activeTab === tab ? "bg-[#fff2c2] text-ink" : "text-ink-muted hover:bg-[#fff3b0]"}`}>
              {t(`feed.tabs.${tab}`)}
            </button>
          ))}
        </div>

        {activeTab === "posts" && (
        <>
        <CreatePost onCreatePost={handleCreatePost} />

        {/* Selected tag filter */}
        {selectedTag && (
          <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 border border-amber-200 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-sm text-amber-800">
                {t("feed.taggedWith")}
              </span>
              <span className="text-sm font-bold text-amber-900">
                #{selectedTag}
              </span>
            </div>

            <button
              type="button"
              onClick={handleClearTagFilter}
              className="shrink-0 text-sm font-semibold text-amber-800 hover:text-amber-950 transition"
            >
              {t("feed.clearFilter")}
            </button>
          </div>
        )}

        {(loading || blogsLoading) && (
         <p className="text-center text-gray-500">{t("feed.loadingFeed")}</p>)}

        {error && <p className="text-center text-red-500">{error}</p>}

        {!loading && !blogsLoading && !error && feedItems.length === 0 && (
            <p className="text-center text-gray-500">
              {selectedTag ? t("feed.noTagged", { tag: selectedTag }) : t("feed.empty")}
            </p>
          )}

        {!loading && !error && feedItems.map((item) => {
            if (item.type === "blog") {
              return (
                <BlogCard
                  key={`blog-${item.data.id}`}
                  post={item.data}
                  isOwner={item.data.user.id === currentUserId}
                  onDelete={(blogId) =>
                    setBlogs((previous) =>
                      previous.filter((blog) => blog.id !== blogId)
                    )
                  }
                />
              );
            }
          
            const post = item.data;
          
            return (
              <div key={`post-${post.id}`} id={`post-${post.id}`}
                className={ sharedPostId === post.id ? "ring-2 ring-amber-400 rounded-2xl" : "" }>
                <PostCard
                  postId={post.id}
                  caption={post.content ?? ""}
                  imageUrl={post.imageUrl}
                  images={post.images?.map((image) => image.fileUrl) ?? []}
                  tags={post.tags ?? []}
                  username={post.user.username}
                  userId={post.user.id}
                  avatarUrl={post.user.avatarUrl}
                  createdAt={post.createdAt}
                  initialLikes={post._count?.likes ?? 0}
                  initialComments={post._count?.comments ?? 0}
                  isOwner={post.user.id === currentUserId}
                  onDelete={handleDeletePost}
                  onTagClick={handleTagClick}
                />
              </div>
            );
          })}

          {!loading && !blogsLoading && (currentPage < totalPages ||
          (!selectedTag && blogsPage < blogsTotalPages)) && (
          <button onClick={handleLoadMore} disabled={loadingMore || blogsLoadingMore}
            className="w-full py-3 rounded-xl bg-[#f8b50e] border border-[#f8b50e] text-[#0b0e12] font-semibold hover:bg-[#e5a500] disabled:opacity-50 flex items-center justify-center gap-2 transition-colors">
            {loadingMore || blogsLoadingMore ? t("common.loading") : t("feed.loadMore")}
          </button>
          )}
        </>
      )}

        {activeTab === "blogs" && (
          <CreateBlogPost
            onCreateBlogPost={handleCreateBlogPost}/>
        )}
      </div>
    </main>
  );
}