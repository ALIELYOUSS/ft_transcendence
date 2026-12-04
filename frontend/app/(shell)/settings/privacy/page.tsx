"use client"

import { useState } from "react"
import { PreferenceRow } from "@/components/settings/PreferenceRow"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { SelectField } from "@/components/ui/Field"
import { Switch } from "@/components/ui/Switch"
import { useToast } from "@/components/ui/Toast"

const visibility = ["Everyone on WeMeet", "People I follow", "Only me"] as const

export default function PrivacySettings() {
  const notify = useToast()
  const [online, setOnline] = useState(true)

  return (
    <SettingsCard section="privacy">
      <div>
        <PreferenceRow title="Profile visibility" description="Choose who can see your posts and profile details.">
          <SelectField compact label="Profile visibility" options={visibility} />
        </PreferenceRow>
        <PreferenceRow title="Show my online status" description="Let people know when you’re around for a conversation.">
          <Switch label="Show my online status" checked={online} onChange={setOnline} />
        </PreferenceRow>
      </div>
    </SettingsCard>
  )
}
