type SwitchProps = { checked: boolean; onChange: (next: boolean) => void; label: string; disabled?: boolean}

export function Switch({ checked, onChange, label , disabled = false}: SwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative h-5 w-9 shrink-0 rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-brand ${checked ? "bg-brand" : "bg-[#dfe2ea]"}`}
    >
      <span className={`absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-4" : ""}`} />
    </button>
  )
}
