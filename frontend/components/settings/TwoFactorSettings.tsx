"use client"

import { CircleAlert, Copy, ShieldCheck } from "lucide-react"
import { useEffect, useState, type FormEvent } from "react"
import { PreferenceRow } from "@/components/settings/PreferenceRow"
import { Button } from "@/components/ui/Button"
import { inputClass } from "@/components/ui/Field"
import { useToast } from "@/components/ui/Toast"
import {
  disableTwoFactor,
  enableTwoFactor,
  getMe,
  setupTwoFactor,
  type TwoFactorSetup,
} from "@/lib/auth"

// Settings > Security > Two-factor authentication.
//
//   off  --"Turn on"-->  setup (QR code + code field)  --right code-->  codes (recovery codes, once)  -->  on
//   on   --"Turn off"--> disabling (code field)        --right code-->  off
type View =
  | { step: "loading" }
  | { step: "off" }
  | { step: "setup"; setup: TwoFactorSetup }
  | { step: "codes"; recoveryCodes: string[] }
  | { step: "on" }
  | { step: "disabling" }

function errorText(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong"
}

export function TwoFactorSettings() {
  const notify = useToast()
  const [view, setView] = useState<View>({ step: "loading" })
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  // Is 2FA on? It comes with the logged-in user (GET /api/auth/me).
  useEffect(() => {
    let cancelled = false
    getMe().then((user) => {
      if (!cancelled) setView({ step: user?.twoFactorEnabled ? "on" : "off" })
    })
    return () => {
      cancelled = true
    }
  }, [])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError("")
    try {
      await action()
    } catch (caught) {
      setError(errorText(caught))
    } finally {
      setBusy(false)
    }
  }

  const startSetup = () =>
    run(async () => setView({ step: "setup", setup: await setupTwoFactor() }))

  function readCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    return String(new FormData(event.currentTarget).get("code") ?? "")
  }

  const confirmSetup = (event: FormEvent<HTMLFormElement>) => {
    const code = readCode(event)
    return run(async () => {
      const { recoveryCodes } = await enableTwoFactor(code)
      setView({ step: "codes", recoveryCodes })
      notify("Two-factor authentication is on")
    })
  }

  const confirmDisable = (event: FormEvent<HTMLFormElement>) => {
    const code = readCode(event)
    return run(async () => {
      await disableTwoFactor(code)
      setView({ step: "off" })
      notify("Two-factor authentication is off")
    })
  }

  function cancel() {
    setError("")
    setView({ step: view.step === "disabling" ? "on" : "off" })
  }

  const isOn = view.step === "on" || view.step === "disabling" || view.step === "codes"

  const codeForm = (onSubmit: (event: FormEvent<HTMLFormElement>) => void, label: string, submit: string) => (
    <form onSubmit={onSubmit} className="mt-4 flex flex-wrap items-end gap-3">
      <label className="flex flex-col gap-1.5">
        <span className="text-xs font-medium">{label}</span>
        <input
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          maxLength={20}
          required
          autoFocus
          className={`${inputClass} h-10 w-48 tracking-widest ${error ? "border-danger" : ""}`}
        />
      </label>
      <Button type="submit" variant="primary" disabled={busy}>
        {submit}
      </Button>
      <Button onClick={cancel} disabled={busy}>
        Cancel
      </Button>
    </form>
  )

  return (
    <div className="border-b border-line py-3 last:border-b-0">
      <PreferenceRow
        title="Two-factor authentication"
        description={
          isOn
            ? "On: signing in asks for a code from your authenticator app."
            : "An extra layer of protection with your authenticator app."
        }
      >
        {view.step === "off" && (
          <Button variant="primary" onClick={startSetup} disabled={busy}>
            Turn on
          </Button>
        )}
        {view.step === "on" && (
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 rounded-full bg-success-bg px-2.5 py-1 text-[11px] font-medium text-success">
              <ShieldCheck className="size-3.5" aria-hidden /> On
            </span>
            <Button onClick={() => setView({ step: "disabling" })}>Turn off</Button>
          </div>
        )}
        {view.step === "loading" && <span className="text-xs text-ink-muted">Loading…</span>}
      </PreferenceRow>

      {view.step === "setup" && (
        <div className="mt-2 rounded-xl border border-line p-4">
          <p className="text-[13px] font-medium">1. Scan this QR code with your authenticator app</p>
          <p className="mt-1 text-xs text-ink-muted">
            Google Authenticator, Microsoft Authenticator, Authy, 1Password… all work.
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-5">
            {/* A data: URL made by the backend, so next/image adds nothing here. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={view.setup.qrCode} alt="QR code for your authenticator app" className="size-44 rounded-lg border border-line" />
            <div className="min-w-0 text-xs text-ink-muted">
              <p>Can’t scan it? Enter this key in the app:</p>
              <code className="mt-1 block break-all rounded-lg bg-canvas px-2 py-1.5 font-mono text-[13px] text-ink">
                {view.setup.secret.match(/.{1,4}/g)?.join(" ")}
              </code>
            </div>
          </div>
          <p className="mt-4 text-[13px] font-medium">2. Enter the 6-digit code the app shows</p>
          {codeForm(confirmSetup, "Code from the app", "Turn on")}
        </div>
      )}

      {view.step === "codes" && (
        <div className="mt-2 rounded-xl border border-line p-4">
          <p className="text-[13px] font-medium">Save your recovery codes</p>
          <p className="mt-1 text-xs text-ink-muted">
            If you lose your phone, each code lets you sign in once. They are shown only now.
          </p>
          <ul className="mt-3 grid grid-cols-2 gap-2 font-mono text-[13px] sm:grid-cols-4">
            {view.recoveryCodes.map((code) => (
              <li key={code} className="rounded-lg bg-canvas px-2 py-1.5 text-center">
                {code}
              </li>
            ))}
          </ul>
          <div className="mt-4 flex gap-2.5">
            <Button
              onClick={() =>
                navigator.clipboard
                  .writeText(view.recoveryCodes.join("\n"))
                  .then(() => notify("Recovery codes copied"))
                  .catch(() => notify("Could not copy, please write them down"))
              }
            >
              <Copy className="size-4" aria-hidden /> Copy
            </Button>
            <Button variant="primary" onClick={() => setView({ step: "on" })}>
              I saved them
            </Button>
          </div>
        </div>
      )}

      {view.step === "disabling" && (
        <div className="mt-2 rounded-xl border border-line p-4">
          <p className="text-[13px] font-medium">Turn off two-factor authentication</p>
          <p className="mt-1 text-xs text-ink-muted">Enter a code from your app, or a recovery code.</p>
          {codeForm(confirmDisable, "Code", "Turn off")}
        </div>
      )}

      {error && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-danger" role="alert">
          <CircleAlert className="size-4" aria-hidden />
          {error}
        </p>
      )}
    </div>
  )
}
