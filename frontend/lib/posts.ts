import { apiFetch } from "./api";

export type PostAuthor = {
    id: string
    username: string
    avatarUrl: string | null
}

export type ApiPost = {
    id: string
    content: string | null
    imageUrl: string | null
    createdAt: string
    images: { id: string; fileUrl: string }[]
    tags: string[]
    user: PostAuthor
    _count: { likes: number; comments: number }
}

export type PostComment = {
  id: string
  content: string
  parentId: string | null
  createdAt: string
  user: PostAuthor
}

export type PostLikes = {
    count: number
    isLiked: boolean
}

export type PaginatedResponse<T> = {
  data: T[]
  meta: {total: number; page: number; limit: number; totalPages: number
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string"
}

function isCount(value: unknown): value is number {
  return typeof value === "number"
    && Number.isInteger(value)
    && value >= 0
}

function isDate(value: unknown): value is string {
  return typeof value === "string"
    && !Number.isNaN(Date.parse(value))
}

function isAuthor(value: unknown): value is PostAuthor {
  return isObject(value)
    && typeof value.id === "string"
    && typeof value.username === "string"
    && isNullableString(value.avatarUrl)
}

function isPost(value: unknown): value is ApiPost {
  return isObject(value)
    && typeof value.id === "string"
    && isNullableString(value.content)
    && isNullableString(value.imageUrl)
    && isDate(value.createdAt)
    && isAuthor(value.user)
    && Array.isArray(value.images)
    && value.images.every(
      (image) =>
        isObject(image)
        && typeof image.id === "string"
        && typeof image.fileUrl === "string"
    )
    && Array.isArray(value.tags)
    && value.tags.every((tag) => typeof tag === "string")
    && isObject(value._count)
    && isCount(value._count.likes)
    && isCount(value._count.comments)
}

function isComment(value: unknown): value is PostComment {
  return isObject(value)
    && typeof value.id === "string"
    && typeof value.content === "string"
    && isDate(value.createdAt)
    && isNullableString(value.parentId)
    && isAuthor(value.user)
    && (
      value.replies === undefined
      || (
        Array.isArray(value.replies)
        && value.replies.every(isComment)
      )
    )
}

function isPostLikes(value: unknown): value is PostLikes {
  return isObject(value)
    && isCount(value.count)
    && typeof value.isLiked === "boolean"
}

function isPaginated<T>(
  value: unknown,
  validate: (item: unknown) => item is T
): value is PaginatedResponse<T> {
  return isObject(value)
    && Array.isArray(value.data)
    && value.data.every(validate)
    && isObject(value.meta)
    && isCount(value.meta.total)
    && isCount(value.meta.page)
    && value.meta.page > 0
    && isCount(value.meta.limit)
    && value.meta.limit > 0
    && isCount(value.meta.totalPages)
}

async function postReq(path: string, options: RequestInit = {}): Promise<unknown> {
  const response = await apiFetch(path, options)
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message = isObject(body) ? body.message : undefined
    const fallback = `Post request failed (${response.status})`

    if (Array.isArray(message)) {
      throw new Error(message.filter((item) => typeof item === "string").join(", ") || fallback)
    }
    throw new Error(typeof message === "string" && message ? message : fallback)
  }
  return body
}

export async function getUserPosts(userId: string, page = 1) {
  
  const body = await postReq(`/posts?authorId=${encodeURIComponent(userId)}&page=${page}&limit=50`)
  if (!isPaginated(body, isPost))
    throw new Error("Invalid posts response")
  return body
}

export async function getPostLikes(postId: string) {
  
  const body = await postReq(`/posts/${postId}/likes`)
  if (!isPostLikes(body))
    throw new Error("Invalid likes response")
  return body
}

export async function setPostLike(postId: string, liked: boolean) {
  await postReq(`/posts/${postId}/likes`, {method: liked ? "POST" : "DELETE",})

  return getPostLikes(postId)
}

export async function getPostComments(postId: string, page = 1) {
  
  const body = await postReq(`/posts/${postId}/comments?page=${page}&limit=20`)
  if (!isPaginated(body, isComment))
    throw new Error("Invalid comments response")

  return body
}

export async function createComment(postId: string, content: string) {
  const body = await postReq(`/posts/${postId}/comments`, {method: "POST",body: JSON.stringify({ content }),})

  if (!isComment(body))
    throw new Error("Invalid comment response")

  return body
}

export async function updatePost(postId: string, content: string) {
  const body = await postReq(`/posts/${postId}`, {method: "PATCH",body: JSON.stringify({ content }),})

  if (!isObject(body) || body.id !== postId || !isNullableString(body.content))
    throw new Error("Invalid updated post response")
  return body.content
}

export async function deletePost(postId: string) {
  await postReq(`/posts/${postId}`, {method: "DELETE"})
}

export function getPostImage(post: ApiPost): string | null {
  return post.images[0]?.fileUrl ?? post.imageUrl
}