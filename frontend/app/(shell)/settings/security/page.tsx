"use client"

import { CircleAlert } from "lucide-react"
import { useState, type FormEvent } from "react"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { TwoFactorSettings } from "@/components/settings/TwoFactorSettings"
import { Button } from "@/components/ui/Button"
import { useToast } from "@/components/ui/Toast"
import { inputClass } from "@/components/ui/Field"
import { apiFetch } from "@/lib/api"
import { getMe } from "@/lib/auth"

async function getResponseError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null)
  const message =
    typeof body === "object" && body !== null && "message" in body ? body.message : null

  if (typeof message === "string" && message)
    return message
  if (Array.isArray(message)) {
    const messages = message.filter((item): item is string => typeof item === "string")
  if (messages.length)
    return messages.join(", ")
  }
  return "Could not change password."
}

export default function SecuritySettings() {
  const notify = useToast()
  const [passwordError, setPasswordError] = useState("")
  const [savingPassword, setSavingPassword] = useState(false)

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingPassword) return
    const form = event.currentTarget
    const values = new FormData(form)
    const currentPassword = String(values.get("current") ?? "")
    const newPassword = String(values.get("new") ?? "")
    const confirmPassword = String(values.get("confirm") ?? "")

    if (!newPassword){
      setPasswordError("Please enter a new password") 
      return }
    if (!confirmPassword){
      setPasswordError("Please confirm your new password") 
      return }
    if (currentPassword === newPassword){
      setPasswordError("new password must be different from your current password")
      return }
    if (newPassword !== confirmPassword) {
      setPasswordError("Passwords do not match") 
      return }

    setSavingPassword(true)
    setPasswordError("")

    try {
      const user = await getMe()
      if (!user) throw new Error("Could not identify the signed-in account.")

      const body: { currentPassword?: string; newPassword: string } = { newPassword }
      if (currentPassword) body.currentPassword = currentPassword

      const response = await apiFetch(`/auth/${user.id}/password`, {
        method: "PATCH",
        body: JSON.stringify(body),
      })
      if (!response.ok) 
        throw new Error(await getResponseError(response))

      form.reset()
      notify("Password changed")

    } catch (error) {
      setPasswordError( error instanceof Error ? error.message : "Could not change password")
    } finally { setSavingPassword(false)}
  }

  return (
    <div className="flex flex-col gap-5">
      <SettingsCard section="security">
        <div>
          <div className="border-b border-line py-3">
            <form noValidate className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3" onSubmit={changePassword} >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">Current password</span>
                <input name="current" type="password" autoComplete="current-password" disabled={savingPassword} className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">New password</span>
                <input name="new" type="password" autoComplete="new-password" required disabled={savingPassword} className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">Confirm password</span>
                <input name="confirm" type="password" autoComplete="new-password" required disabled={savingPassword} className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              {passwordError && (
                <p className="col-span-full flex items-center gap-1.5 text-sm text-danger" role="alert">
                  <CircleAlert className="size-4 shrink-0" aria-hidden /> {passwordError} </p> )}
              <div className="col-span-full">
                <Button type="submit" variant="primary" disabled={savingPassword}> {savingPassword ? "Saving..." : "Save password"} </Button>
              </div>
            </form>
          </div>
          <TwoFactorSettings />
        </div>
      </SettingsCard>
    </div>
  )
}
