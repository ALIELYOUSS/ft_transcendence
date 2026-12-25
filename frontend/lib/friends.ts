import { apiFetch } from "./api"

export type Friend = {
  id: string
  username: string
  avatarUrl: string | null
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function isFriend(value: unknown): value is Friend {
  return (
    isObject(value) &&
    typeof value.id === "string" &&
    typeof value.username === "string" &&
    (value.avatarUrl === null || typeof value.avatarUrl === "string")
  )
}

function getErrorMessage(body: unknown): string | null {
  if (!isObject(body) || !("message" in body))
    return null

  if (typeof body.message === "string" && body.message) {
    return body.message
  }

  if (Array.isArray(body.message)) {
    const messages = body.message.filter(
      (message): message is string => typeof message === "string",
    )
    return messages.length ? messages.join(", ") : null
  }

  return null
}

export async function getFriends(): Promise<Friend[]> {
  const response = await apiFetch("/friends")
  const body: unknown = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(getErrorMessage(body) ?? "Could not load friends")
  }

  if (!Array.isArray(body) || !body.every(isFriend)) {
    throw new Error("Invalid friends response")
  }

  return body
}
