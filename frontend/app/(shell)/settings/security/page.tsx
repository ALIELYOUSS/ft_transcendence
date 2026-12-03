"use client"

import { CircleAlert } from "lucide-react"
import { useState } from "react"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { TwoFactorSettings } from "@/components/settings/TwoFactorSettings"
import { Button } from "@/components/ui/Button"
import { useToast } from "@/components/ui/Toast"
import { inputClass } from "@/components/ui/Field"

export default function SecuritySettings() {
  const notify = useToast()
  const [passwordError, setPasswordError] = useState(false)

  return (
    <div className="flex flex-col gap-5">
      <SettingsCard section="security">
        <div>
          <div className="border-b border-line py-3">
            <form
              noValidate
              className="mt-4 grid gap-4 sm:grid-cols-5 xl:grid-cols-3"
              onSubmit={(event) => {
                event.preventDefault()
                const values = new FormData(event.currentTarget)
                const current = String(values.get("current") ?? "").trim()
                const next = String(values.get("new") ?? "").trim()
                const confirm = String(values.get("confirm") ?? "").trim()
                const invalid = !current || !next || !confirm || next !== confirm
                setPasswordError(invalid)
                if (invalid) return
                notify("Password changed")
              }}
            >
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">Current password</span>
                <input name="current" type="password" className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">New password</span>
                <input name="new" type="password" className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-medium">Confirm password</span>
                <input name="confirm" type="password" className={`${inputClass} h-10 ${passwordError ? "border-danger" : ""}`} />
              </label>
              {passwordError && (
                <p className="flex items-center gap-1.5 text-xs text-danger md:col-span-2 xl:col-span-3" role="alert">
                  <CircleAlert className="size-4" aria-hidden />
                  Complete all fields and make sure the passwords match.
                </p>
              )}
              <div className="sm:col-span-3">
                <Button type="submit" variant="primary">
                  Save password
                </Button>
              </div>
            </form>
          </div>
          <TwoFactorSettings />
        </div>
      </SettingsCard>
    </div>
  )
}
