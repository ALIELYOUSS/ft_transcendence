import { Suspense } from "react"
import { ProfileContent } from "@/components/profile/ProfileContent"
import { ProfileHeader } from "@/components/profile/ProfileHeader"

export default function ProfilePage() {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
      <ProfileHeader />
      <Suspense fallback={<p className="text-sm text-ink-muted">Loading profile content...</p>}>
        <ProfileContent />
      </Suspense>
    </div>
  )
}
