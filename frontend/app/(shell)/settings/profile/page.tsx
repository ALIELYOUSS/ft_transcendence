"use client"

import { useRef, useState, useEffect, type ChangeEvent, type FormEvent} from "react"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { Button } from "@/components/ui/Button"
import { Field, inputClass } from "@/components/ui/Field"
import { useToast } from "@/components/ui/Toast"
import { InterestPicker } from "@/components/signup/interest-picker"
import { CircleAlert } from "lucide-react"
import { apiUpload } from "@/lib/upload"
import { getMyProfile, updateMyProfile, type ProfileData } from "@/lib/profile"
import { useT } from "@/lib/i18n/client"

type AvatarRes = { fileUrl: string }

const toForm = (profile: ProfileData) => ({
  firstname: profile.firstname ?? "",
  lastname: profile.lastname ?? "",
  username: profile.username,
  bio: profile.bio ?? "",
  location: profile.location ?? "",
  website: profile.website ?? "",
  interests: profile.interests.map(({ name }) => name),
})

type ProfileForm = ReturnType<typeof toForm>
const MAX_AVATAR_BYTES = 5 * 1024 * 1024

const profileFields = ["firstname", "lastname", "username", "bio", "location", "website",] as const

export default function ProfileSettings() {
  const t = useT()
  const notify = useToast()
  const fileInput = useRef<HTMLInputElement>(null)

  const [profile, setProfile] = useState<ProfileData | null>(null)
  const [form, setForm] = useState<ProfileForm | null>(null)
  
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [loadError, setLoadError] = useState("")
  const [formError, setFormError] = useState("")
  
  const busy = saving || uploading

  useEffect(() => {
    async function loadProfile() {
      try{
        const data = await getMyProfile()
        setProfile(data)
        setForm(toForm(data))}
        catch (error) {
          setLoadError(error instanceof Error ? error.message : t("settings.profile.loadFailed"))
        }
        finally { setLoading(false) }
    }
    void loadProfile()
  }, [])

  const update = (key: Exclude<keyof ProfileForm, "interests">) =>
      (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { const value = e.target.value
      setForm((previous) => previous ? { ...previous, [key]: value } : previous,)}

  async function onPhoto(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ""
    if (!file || !profile || busy)
      return

    if (!["image/jpeg", "image/png"].includes(file.type))
      return notify(t("settings.profile.chooseImage"))

    if (file.size === 0)
      return notify(t("settings.profile.photoEmpty"))

    if (file.size > MAX_AVATAR_BYTES)
      return notify(t("settings.profile.photoTooBig"))

    setUploading(true)
    try{
      const formData = new FormData()
      formData.append("file", file)
      formData.append("type", "avatars")

      const result = await apiUpload<AvatarRes>("/uploads/image", formData)

      if (typeof result?.fileUrl !== "string" || !result.fileUrl)
        throw new Error(t("settings.profile.invalidAvatar"))
      setProfile((previous) => previous ? {...previous, avatarUrl: result.fileUrl} : previous,)

      notify(t("settings.profile.photoUpdated"))
    }
    catch (error){
      notify(error instanceof Error ? error.message : t("settings.profile.photoFailed"))
    }
    finally{setUploading(false)}
  }

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
      event.preventDefault()
      if (!profile || !form || busy)
        return
      setFormError("")
      
      const original = toForm(profile)
      const changes: Partial<ProfileForm> = {}

      for (const key of profileFields){
        if (form[key] !== original[key]) {
          changes[key] = form[key]
        }
      }

      if ( form.interests.length !== original.interests.length ||
          form.interests.some((name) => !original.interests.includes(name))){
          changes.interests = form.interests
      }

      if (Object.keys(changes).length === 0) return

      setSaving(true)
      try{
        const data = await updateMyProfile(changes)
        setProfile(data)
        setForm(toForm(data))

        notify(t("settings.profile.saved"))
      }
      catch (error) {
        setFormError(error instanceof Error ? error.message : t("settings.profile.saveFailed"))
      }
      finally { setSaving(false) }
  }

  if (loading){
    return (<SettingsCard section="profile"> <p className="text-sm text-ink-muted">{t("settings.profile.loading")}</p></SettingsCard>)}

  if (!profile || !form) {
    return (<SettingsCard section="profile"><p className="flex items-center gap-1.5 text-sm text-danger" role="alert">
        <CircleAlert className="size-4 shrink-0" aria-hidden />
        {loadError || t("settings.profile.loadFailed")}
      </p></SettingsCard>)
  }

  const avatar = profile.avatarUrl
  const initials = form.username.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()

  return (
    <SettingsCard section="profile">
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex size-17 shrink-0 rounded-full bg-brand p-0.75">
          <div className="size-full overflow-hidden rounded-full">
            {avatar ? (
              <img src={avatar} alt={form.username} className="size-full object-cover" />
            ) : (
              <span className="flex size-full items-center justify-center bg-active text-lg font-semibold">{initials}</span>
            )}
          </div>
        </div>
        <div className="min-w-47 flex-1">
          <p className="text-[1.125rem] font-bold">{form.username}</p>
          <p className="mt-0.5 text-[0.8125rem] text-ink-muted">{t("settings.profile.photoHint")}</p>
          <p className="mt-0.5 text-[0.75rem] font-bold text-subtle">{t("settings.profile.photoFormat")}</p>
        </div>
        <input ref={fileInput} type="file" accept="image/png,image/jpeg" className="sr-only" onChange={onPhoto} disabled={busy} aria-label={t("settings.profile.upload")} />
        <Button type="button" disabled={busy} onClick={() => fileInput.current?.click()}> {uploading ? t("settings.profile.uploading") : t("settings.profile.changePhoto")} </Button>
      </div>
      

      <form onSubmit={saveProfile} noValidate>
        <fieldset disabled={busy} className="min-w-0">
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label={t("settings.profile.firstName")}><input value={form.firstname} onChange={update("firstname")} maxLength={30} className={`${inputClass} h-10`} /></Field>
         <Field label={t("settings.profile.lastName")}><input value={form.lastname} onChange={update("lastname")} maxLength={30} className={`${inputClass} h-10`} /></Field>
        <Field label={t("signup.username")}>
          <span className="relative flex items-center">
            <span className="pointer-events-none absolute left-3 text-[0.8125rem] text-ink-muted">@</span>
            <input value={form.username} onChange={update("username")} minLength={5} maxLength={20} className={`${inputClass} h-10 pl-6.5`} />
          </span>
        </Field>
        <Field label={t("settings.profile.bio")} wide><textarea value={form.bio} onChange={update("bio")} rows={2} maxLength={80} className={`${inputClass} resize-y py-2.5`} /></Field>
        <Field label={t("settings.profile.location")}><input value={form.location} maxLength={50} onChange={update("location")} className={`${inputClass} h-10`} /></Field>
        <Field label={t("settings.profile.website")}><input value={form.website} maxLength={50} onChange={update("website")} className={`${inputClass} h-10`} /></Field>
      </div>
        <div className="mt-6">
            <InterestPicker value={form.interests} onChange={(interests) => setForm((previous) => previous ? {...previous, interests} : previous,)} />
        </div>
      </fieldset>

      {formError && (<p className="mt-4 flex items-center gap-1.5 text-sm text-danger" role="alert">
        <CircleAlert className="size-4 shrink-0" aria-hidden/>{formError}</p> )}

      <div className="mt-5 flex gap-2.5">
          <Button type="submit" variant="primary" disabled={busy} > {saving ? t("feed.saving") : t("feed.saveChanges")} </Button>
      </div>
      </form>
    </SettingsCard>
  )
}
