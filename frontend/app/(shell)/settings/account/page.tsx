"use client"
import { SettingsCard } from "@/components/settings/SettingsCard"
import { Button } from "@/components/ui/Button"
import { Field, inputClass } from "@/components/ui/Field"
import { useToast } from "@/components/ui/Toast"
import { apiFetch } from "@/lib/api"
import { type FormEvent, useEffect, useState } from "react"
import { CircleAlert } from "lucide-react"

type Account = { email: string, phone: string | null}

async function accountReq(method: "GET" | "PATCH", account?: Account): Promise<Account>
{
  const response = await apiFetch("/settings/account/me", {
    method,
    ...(account ? { body: JSON.stringify(account) } : {}),
  })
  const body = await response.json().catch(() => null)
  if (!response.ok){
    const message = body?.message
    const fallback = method === "GET" ? "Could not load account settings." : "Could not save account settings."
    if (Array.isArray(message)) {
        throw new Error(message.filter((item) => typeof item === "string").join(", ") || fallback)
    }
    throw new Error(typeof message === "string" && message ? message : fallback)
  }

  if (typeof body?.email !== "string" || (body.phone !== null && typeof body.phone !== "string")) {
      throw new Error("Invalid account response")
  }
   return {
    email: body.email, phone: body.phone,
   }
}

export default function AccountSettings() {
  const notify = useToast()
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [loadFailed, setLoadFailed] = useState(false)

  useEffect(() => {
    async function loadAccount(){
      try {
        const account = await accountReq("GET")
        setEmail(account.email)
        setPhone(account.phone ?? "")
      }
      catch (error){
        setLoadFailed(true)
        notify(error instanceof Error ? error.message : "Could not load account settings.")
      }
      finally{setLoading(false)}
    }
    loadAccount()
  }, [notify])

  async function saveAccount(event: FormEvent<HTMLFormElement>)
  {
    event.preventDefault()
    if (loading || saving || loadFailed) return

    setSaving(true)
    try {
      const account = await accountReq("PATCH", { email: email.trim(), phone: phone.trim() || null,})
      setEmail(account.email)
      setPhone(account.phone ?? "")

      notify("Account settings saved")
    }
      catch (error){
        notify(error instanceof Error ? error.message : "Could not save account settings")
      } finally {setSaving(false)}
  }
  const disabled = loading || saving || loadFailed

  return (
    <SettingsCard section="account">
      <form onSubmit={saveAccount}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email address">
          <div className="relative">
            <input type="email" value={email} required disabled={disabled} onChange={(event) => setEmail(event.target.value)} className={`${inputClass} h-10 pr-24`} />
          </div>
        </Field>
        <Field label="Phone number">
          <input type="tel" value={phone} disabled={disabled} onChange={(event) => setPhone(event.target.value)} placeholder="+212 6 00 00 00 00" className={`${inputClass} h-10`} />
        </Field>
      </div>

      {loadFailed && (<p className="mt-3 text-sm flex items-center gap-1.5 text-danger"><CircleAlert className="size-4 shrink-0" aria-hidden/>Could not load account settings</p>)}
      <div className=" mt-4 flex gap-2.5">
          <Button type="submit" variant="primary" disabled={disabled}>{loading ? "loading..." : saving ? "saving..." : "Save changes"}</Button>
      </div>
      </form>
    </SettingsCard>
  )
}
