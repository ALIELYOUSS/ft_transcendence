import { apiFetch } from "./api"

export type ProfileUpdate= {
    username?: string
    firstname?: string
    lastname?: string
    bio?: string
    location?: string
    website?: string
    interests?: string[]
}

export type ProfileData= {
  id: string
  username: string
  email: string
  firstname: string | null
  lastname: string | null
  bio: string | null
  location: string | null
  website: string | null
  avatarUrl: string | null
  interests: { name: string }[]
  _count: {
    posts: number
    hostedSlots: number
    friends: number
    friendOf: number
  }
}

export type ProfileFriendStatus =
  | "NONE"
  | "PENDING_SENT"
  | "PENDING_RECEIVED"
  | "ACCEPTED"

export type PublicProfilePreview = Pick< ProfileData, "id" | "username" | "avatarUrl"
> & {
  profileVisibility: "FRIENDS" | "PRIVATE"
  friendStatus: ProfileFriendStatus
  isSelf: boolean
  canViewContent: false
}

export type PublicProfileDetails = Omit<ProfileData, "email" | "interests"> & {
  interests: string[]
  profileVisibility: "EVERYONE" | "FRIENDS" | "PRIVATE"
  friendStatus: ProfileFriendStatus
  isSelf: boolean
  canViewContent: boolean
}

export type PublicProfileData = PublicProfilePreview | PublicProfileDetails

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
}

function isProfileFriendStatus(value: unknown): value is ProfileFriendStatus {
  return (
    value === "NONE" ||
    value === "PENDING_SENT" ||
    value === "PENDING_RECEIVED" ||
    value === "ACCEPTED"
  )
}

function isProfileData(value: unknown): value is ProfileData {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.username === "string" &&
    typeof value.email === "string" &&
    [value.firstname, value.lastname, value.bio, value.location,
      value.website, value.avatarUrl].every(
      (field) => field === null || typeof field === "string",
    ) &&
    Array.isArray(value.interests) &&
    value.interests.every(
      (interest) =>
        isObject(interest) && typeof interest.name === "string",
    ) &&
    isObject(value._count) &&
    isCount(value._count.posts) &&
    isCount(value._count.hostedSlots) &&
    isCount(value._count.friends) &&
    isCount(value._count.friendOf)
  )
}

function isPublicProfileData(value: unknown): value is PublicProfileData {
  if (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.username === "string" &&
    isProfileFriendStatus(value.friendStatus) &&
    typeof value.isSelf === "boolean" &&
    (value.profileVisibility === "EVERYONE" ||
      value.profileVisibility === "FRIENDS" ||
      value.profileVisibility === "PRIVATE") &&
    typeof value.avatarUrl !== "undefined" &&
    (value.avatarUrl === null || typeof value.avatarUrl === "string")
  ) {
    if (
      value.canViewContent === false &&
      (value.profileVisibility === "FRIENDS" ||
        value.profileVisibility === "PRIVATE")
    ) {
      return true
    }

    return (
      typeof value.canViewContent === "boolean" &&
      [value.firstname, value.lastname, value.bio, value.location,
        value.website].every(
        (field) => field === null || typeof field === "string",
      ) &&
      Array.isArray(value.interests) &&
      value.interests.every((interest) => typeof interest === "string") &&
      isObject(value._count) &&
      isCount(value._count.posts) &&
      isCount(value._count.hostedSlots) &&
      isCount(value._count.friends) &&
      isCount(value._count.friendOf)
    )
  }

  return false
}

async function profileReq(method: "GET" | "PATCH",data?: ProfileUpdate,): Promise<ProfileData> {
  const response = await apiFetch("/settings/profile/me", {
    method,
    ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
  })
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message = isObject(body) ? body.message : undefined
    const fallback =
      method === "GET"
        ? "Could not load profile"
        : "Could not save profile"

    if (Array.isArray(message)) {
      throw new Error(
        message.filter((item) => typeof item === "string").join(", ") || fallback)
    }

    throw new Error(typeof message === "string" && message ? message : fallback)
  }

  if (!isProfileData(body)) {
    throw new Error("Invalid profile response")
  }

  return body
}

export function getMyProfile(): Promise<ProfileData> {
  return profileReq("GET")
}

export async function getPublicProfile(userId: string): Promise<PublicProfileData> {
  const response = await apiFetch(`/users/${encodeURIComponent(userId)}`)
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    const message = isObject(body) ? body.message : undefined
    const fallback = "Could not load profile"

    if (Array.isArray(message)) {
      throw new Error(
        message.filter((item) => typeof item === "string").join(", ") || fallback,
      )
    }

    throw new Error(typeof message === "string" && message ? message : fallback)
  }

  if (!isPublicProfileData(body)) {
    throw new Error("Invalid public profile response")
  }

  return body
}

export function updateMyProfile(data: ProfileUpdate): Promise<ProfileData> {
  return profileReq("PATCH", data)
}