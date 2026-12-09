"use client"

import { useParams } from "next/navigation"
import { PublicProfile } from "@/components/profile/PublicProfile"

export default function PublicProfilePage() {
  const { userId } = useParams<{ userId: string }>()
  return <PublicProfile key={userId} userId={userId} />
}
