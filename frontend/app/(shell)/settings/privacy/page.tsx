"use client"

import { useEffect, useState } from "react"
import { PreferenceRow } from "@/components/settings/PreferenceRow"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { Switch } from "@/components/ui/Switch"
import { useToast } from "@/components/ui/Toast"
import { apiFetch } from "@/lib/api"
import { ChevronDown,CircleAlert } from "lucide-react"
import { Button } from "@/components/ui/Button"
import { useT } from "@/lib/i18n/client"
import { tNow } from "@/lib/i18n/config"
 import { inputClass } from "@/components/ui/Field"


const visibilityOptions = [
  {value: "EVERYONE", label: "settings.privacy.everyone" },
  {value: "FRIENDS", label: "settings.privacy.friends" },
  {value: "PRIVATE", label: "settings.privacy.onlyMe" },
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
    const fallback = method === "GET" ? tNow("settings.privacy.loadFailed") : tNow("settings.privacy.saveFailed")
    if (Array.isArray(message)) {
    throw new Error(message.filter((item) => typeof item === "string").join(", ") || fallback)
    }
    throw new Error(typeof message === "string" && message ? message : fallback)
  }

  if (!visibilityOptions.some((option) => option.value === body?.profileVisibility) ||
      typeof body?.showOnlineStatus !== "boolean") {
        throw new Error(tNow("settings.privacy.invalidResponse"))
      }
  return {
    profileVisibility: body.profileVisibility,
    showOnlineStatus: body.showOnlineStatus,
  }
}

export default function PrivacySettings() {
  const t = useT()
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
      notify(t("settings.privacy.saved"))
    }
    catch(error) {
      notify(error instanceof Error ? error.message: "Could not save privacy settings") }
    finally{ setSaving(false) }
  }

  const disabled = !settings || saving

  return (
    <SettingsCard section="privacy">
      <div>
        <PreferenceRow title={t("settings.privacy.visibility")} description={t("settings.privacy.visibilityText")}>
          <span className="relative flex items-center">
          <select aria-label={t("settings.privacy.visibility")} value={settings?.profileVisibility ?? ""} disabled={disabled} onChange={(event) => {
            const profileVisibility = event.target.value as Visibility
            setSettings((current) => current ? { ...current, profileVisibility} : current)}}
            className={`${inputClass} h-10 appearance-none pr-10 bg-white text-ink`}>
            {!settings && (<option value=""> {loadError ? t("people.unavailable") : t("common.loading")}</option>)}
            {visibilityOptions.map((option) => ( <option key={option.value} value={option.value}>{t(option.label)}</option> ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-3 size-4 text-ink"  aria-hidden/>
          </span>
        </PreferenceRow>

        <PreferenceRow title={t("settings.privacy.onlineStatus")} description={t("settings.privacy.onlineStatusText")}>
          <Switch label={t("settings.privacy.onlineStatus")} checked={settings?.showOnlineStatus ?? false} disabled={disabled} 
            onChange={(showOnlineStatus) => setSettings((current) => current ? {...current, showOnlineStatus } : current )} />
        </PreferenceRow>
        {loadError && (<p role="alert" className="mt-2 flex gap-1.5 text-sm text-danger"><CircleAlert className="size-4 shrink-0" aria-hidden/> {loadError} </p>)}
        <div className="mt-6"> <Button type="button" variant="primary" disabled={disabled} onClick={saveSettings} >
            {saving ? t("feed.saving") : t("feed.saveChanges")}
        </Button>
          </div>
      </div>
    </SettingsCard>
  )
}
