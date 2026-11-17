"use client";

import { useEffect, useState } from "react";
import { DiscoverPeople } from "./discover_people";
import { CreatePost } from "./create_post";
import { PostCard } from "./post_card";
import { MeetSlotCard } from "./MeetSlotCard";
import { apiFetch, getMe } from "@/lib/auth";

interface BackendPost {
  id: string;
  content: string | null;
  imageUrl: string | null;
  createdAt: string;
  isSaved?: boolean;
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

interface UploadResponse {
  fileUrl: string;
}

export function Feed() {
  const [posts, setPosts] = useState<BackendPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Who is logged in (to show Edit/Delete only on your own posts).
  useEffect(() => {
    getMe().then((user) => setCurrentUserId(user?.id ?? null));
  }, []);

  // Get posts from the backend.
  useEffect(() => {
    const fetchPosts = async () => {
      try {
        const response = await apiFetch("/api/posts");

        if (!response.ok) {
          throw new Error(`Failed to fetch posts (${response.status})`);
        }

        const data: BackendPost[] = await response.json();
        setPosts(data);
      } catch (error) {
        console.error("Error fetching posts:", error);
        setError("Could not load posts.");
      } finally {
        setLoading(false);
      }
    };

    fetchPosts();
  }, []);

  // Create a post and optionally upload an image.
  const handleCreatePost = async (post: {
    caption: string;
    image: File | null;
  }) => {
    let imageUrl: string | null = null;

    if (post.image) {
      const formData = new FormData();

      formData.append("file", post.image);
      formData.append("type", "posts");

      // No Content-Type here: the browser sets the multipart boundary itself.
      const uploadResponse = await apiFetch("/api/uploads/image", {
        method: "POST",
        body: formData,
      });

      if (!uploadResponse.ok) {
        const errorMessage = await uploadResponse.text();
        console.error("Image upload error:", errorMessage);
        throw new Error("Image upload failed");
      }

      const uploadData: UploadResponse = await uploadResponse.json();
      imageUrl = uploadData.fileUrl;
    }

    const postResponse = await apiFetch("/api/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content: post.caption,
        imageUrl,
      }),
    });

    if (!postResponse.ok) {
      const errorMessage = await postResponse.text();
      console.error("Post creation error:", errorMessage);
      throw new Error("Post creation failed");
    }

    const newPost: BackendPost = await postResponse.json();

    setPosts((previousPosts) => [
      {
        ...newPost,
        isSaved: false,
        _count: {
          likes: newPost._count?.likes ?? 0,
          comments: newPost._count?.comments ?? 0,
        },
      },
      ...previousPosts,
    ]);
  };

  return (
    <main className="min-h-screen bg-[#F8F9FA] text-gray-900 pt-6 pb-16 flex justify-center px-4 sm:px-6">
      <div className="w-full max-w-3xl flex flex-col gap-6">
        <DiscoverPeople />

        <CreatePost onCreatePost={handleCreatePost} />

        {loading && (
          <p className="text-center text-gray-500">Loading posts...</p>
        )}

        {error && <p className="text-center text-red-500">{error}</p>}

        {!loading &&
          !error &&
          posts.map((post) => (
            <PostCard
              key={post.id}
              postId={post.id}
              caption={post.content ?? ""}
              imageUrl={post.imageUrl}
              username={post.user.username}
              initialLikes={post._count?.likes ?? 0}
              initialComments={post._count?.comments ?? 0}
              initialSaved={post.isSaved ?? false}
              isOwner={post.user.id === currentUserId}
              onDelete={(deletedPostId) => {
                setPosts((previousPosts) =>
                  previousPosts.filter((item) => item.id !== deletedPostId)
                );
              }}
            />
          ))}

        <MeetSlotCard />
      </div>
    </main>
  );
}


