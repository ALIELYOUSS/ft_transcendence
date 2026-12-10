import { apiFetch } from "./api";

export type BlogPost = {
    id: string
    category: string
    title: string
    body: string
    createdAt: string
}

export type BlogLikes = {
    count: number
    isLiked: boolean
}

export type BlogComment = {
    id: string
    content: string
    createdAt: string
    user: {
        id: string
        username: string
        avatarUrl: string | null
    }
}

export type BlogCommentPage = {
    data: BlogComment[]
    meta: {
        total: number
        page: number
        limit: number
        totalPages: number
    }
}

export type CreateBlogInput = {
    category: string
    title: string
    body: string
}

function isBlogPost(value: unknown): value is BlogPost {
  
    if (typeof value !== "object" || value === null)
        return false
    const blog = value as Record<string, unknown>   
    
    return (
      typeof blog.id === "string" &&
      typeof blog.category === "string" &&
      typeof blog.title === "string" &&
      typeof blog.body === "string" &&
      typeof blog.createdAt === "string" &&
      !Number.isNaN(Date.parse(blog.createdAt))
    )
}

function isBlogPostList(value: unknown): value is BlogPost[] {
  return Array.isArray(value) && value.every(isBlogPost)
}

function isBlogLikes(value: unknown): value is BlogLikes {
  if (typeof value !== "object" || value === null)
    return false
  const likes = value as Record<string, unknown>
  return (
    typeof likes.count === "number" &&
    Number.isInteger(likes.count) &&
    likes.count >= 0 &&
    typeof likes.isLiked === "boolean"
  )
}

function isBlogDeleteResult(value: unknown): value is { message: string } {
  if (typeof value !== "object" || value === null)
    return false
  return "message" in value && typeof value.message === "string"
}

function isBlogComment(value: unknown): value is BlogComment {
  if (typeof value !== "object" || value === null)
    return false
  const comment = value as Record<string, unknown>
  if (typeof comment.user !== "object" || comment.user === null)
    return false
  const user = comment.user as Record<string, unknown>
  return (
    typeof comment.id === "string" &&
    typeof comment.content === "string" &&
    typeof comment.createdAt === "string" &&
    !Number.isNaN(Date.parse(comment.createdAt)) &&
    typeof user.id === "string" &&
    typeof user.username === "string" &&
    (user.avatarUrl === null || typeof user.avatarUrl === "string")
  )
}

function isBlogCommentPage(value: unknown): value is BlogCommentPage {
  if (typeof value !== "object" || value === null)
    return false
  const page = value as Record<string, unknown>
  if (typeof page.meta !== "object" || page.meta === null)
    return false
  const meta = page.meta as Record<string, unknown>
  return (
    Array.isArray(page.data) &&
    page.data.every(isBlogComment) &&
    typeof meta.total === "number" &&
    Number.isInteger(meta.total) &&
    meta.total >= 0 &&
    typeof meta.page === "number" &&
    Number.isInteger(meta.page) &&
    meta.page > 0 &&
    typeof meta.limit === "number" &&
    Number.isInteger(meta.limit) &&
    meta.limit > 0 &&
    typeof meta.totalPages === "number" &&
    Number.isInteger(meta.totalPages) &&
    meta.totalPages >= 0
  )
}


async function blogReq<T>(
    path: string, isExpected: (body: unknown) => body is T,
    options: RequestInit= {},) : Promise<T> {
    
    const response = await apiFetch(path, options)
    const body: unknown = await response.json().catch(() => null)

    if (!response.ok)
    {
        const message = typeof body === "object" && body !== null && "message" in body ? body.message : undefined
        const fallback = "Blog request failed"

        if (Array.isArray(message)) {
                throw new Error(message.filter((item) => typeof item == "string").join(", ") || fallback)
        }

        throw new Error(typeof message === "string" && message ? message : fallback)
    }
    if (!isExpected(body)) {
        throw new Error("Invalid blog response")}
    return body
}

export function getMyBlogs() {
    return blogReq("/blogs/me", isBlogPostList)
}

export function getUserBlogs(userId: string) {
    return blogReq(`/blogs/user/${encodeURIComponent(userId)}`, isBlogPostList)
}

export function createBlog(data: CreateBlogInput) {
    return blogReq("/blogs", isBlogPost, {
        method: "POST",
        body: JSON.stringify(data),
    })
}

export function getBlogLikes(blogId: string) {
    return blogReq(`/blogs/${encodeURIComponent(blogId)}/likes`, isBlogLikes)
}

export function setBlogLike(blogId: string, liked: boolean) {
    return blogReq(`/blogs/${encodeURIComponent(blogId)}/likes`, isBlogLikes, {
        method: liked ? "POST" : "DELETE",
    })
}

export function deleteBlog(blogId: string) {
    return blogReq(`/blogs/${encodeURIComponent(blogId)}`, isBlogDeleteResult, {
        method: "DELETE",
    })
}

export function getBlogComments(blogId: string, page = 1, limit = 20) {
    return blogReq(
        `/blogs/${encodeURIComponent(blogId)}/comments?page=${page}&limit=${limit}`,
        isBlogCommentPage,
    )
}

export function createBlogComment(blogId: string, content: string) {
    return blogReq(`/blogs/${encodeURIComponent(blogId)}/comments`, isBlogComment, {
        method: "POST",
        body: JSON.stringify({ content }),
    })
}