"use client"

import { useEffect, useState } from "react"
import { PreferenceRow } from "@/components/settings/PreferenceRow"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { Switch } from "@/components/ui/Switch"
import { useToast } from "@/components/ui/Toast"
import { apiFetch } from "@/lib/api"
import { ChevronDown,CircleAlert } from "lucide-react"
import { Button } from "@/components/ui/Button"
 import { inputClass } from "@/components/ui/Field"


const visibilityOptions = [
  {value: "EVERYONE", label: "Everyone on WeMeet" },
  {value: "FOLLOWERS", label: "Followers" },
  {value: "PRIVATE", label: "Only me" },
] as const

type Visibility = (typeof visibilityOptions)[number]["value"]
type PrivacySettings = {
    profileVisibility: Visibility
    showOnlineStatus: boolean
}

async function privacyReq(method: "GET" | "PATCH", settings?: PrivacySettings): Promise<PrivacySettings>{
  const response = await apiFetch("/settings/privacy/me", {method , ...(settings && { body: JSON.stringify(settings) }), })

  const body = await response.json().catch(() => null)
  if (!response.ok)
  {
    const message = body?.message
    const fallback = method === "GET" ? "Could not load privacy settings" : "Could not save privacy settings"
    if (Array.isArray(message)) {
    throw new Error(message.filter((item) => typeof item === "string").join(", ") || fallback)
    }
    throw new Error(typeof message === "string" && message ? message : fallback)
  }

  if (!visibilityOptions.some((option) => option.value === body?.profileVisibility) ||
      typeof body?.showOnlineStatus !== "boolean") {
        throw new Error("Invalid privacy settings response")
      }
  return {
    profileVisibility: body.profileVisibility,
    showOnlineStatus: body.showOnlineStatus,
  }
}

export default function PrivacySettings() {
  const notify = useToast()
  const [settings, setSettings] = useState<PrivacySettings | null>(null)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState("")

  useEffect(() => {
    async function loadSettings(){
      try{
        const data = await privacyReq("GET")
        setSettings(data)
      }
      catch(error) {
        setLoadError(error instanceof Error ? error.message : "Could not load privacy settings")
      }
    }
    loadSettings()
  }, [])

  async function saveSettings(){
    if (!settings || saving)
      return
    setSaving(true)
    try {
      const data = await privacyReq("PATCH", settings)
      setSettings(data)
      notify("Privacy settings saved")
    }
    catch(error) {
      notify(error instanceof Error ? error.message: "Could not save privacy settings") }
    finally{ setSaving(false) }
  }

  const disabled = !settings || saving

  return (
    <SettingsCard section="privacy">
      <div>
        <PreferenceRow title="Profile visibility" description="Choose who can see your posts and profile details.">
          <span className="relative flex items-center">
          <select aria-label="Profile visibility" value={settings?.profileVisibility ?? ""} disabled={disabled} onChange={(event) => {
            const profileVisibility = event.target.value as Visibility
            setSettings((current) => current ? { ...current, profileVisibility} : current)}}
            className={`${inputClass} h-10 appearance-none pr-10 bg-white text-ink`}>
            {!settings && (<option value=""> {loadError ? "Unavailable" : "Loading..."}</option>)}
            {visibilityOptions.map((option) => ( <option key={option.value} value={option.value}> {option.label}</option> ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 size-4 text-ink"  aria-hidden/>
          </span>
        </PreferenceRow>

        <PreferenceRow title="Show my online status" description="Let people know when you’re around for a conversation.">
          <Switch label="Show my online status" checked={settings?.showOnlineStatus ?? false} disabled={disabled} 
            onChange={(showOnlineStatus) => setSettings((current) => current ? {...current, showOnlineStatus } : current )} />
        </PreferenceRow>
        {loadError && (<p role="alert" className="mt-2 flex gap-1.5 text-sm text-danger"><CircleAlert className="size-4 shrink-0" aria-hidden/> {loadError} </p>)}
        <div className="mt-6"> <Button type="button" variant="primary" disabled={disabled} onClick={saveSettings} >
            {saving ? "Saving..." : "Save changes"}
        </Button>
          </div>
      </div>
    </SettingsCard>
  )
}
