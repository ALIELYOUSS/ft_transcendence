type InputProps = {
  id: string;
  label: string;
  type?: 'text' | 'email';
  placeholder?: string;
  autoComplete?: string;
};

// Shared input style, also used by PasswordInput.
// `text-base` (16px) on phones stops iPhones from zooming in when the input is tapped.
export const inputClassName =
  'h-12 w-full rounded-lg border border-transparent bg-[var(--color-role-input)] px-3 text-base text-[var(--color-role-black)] outline-none placeholder:text-black/40 focus:border-[var(--color-role-amber)] focus:ring-2 focus:ring-[var(--color-role-amber)]/30 sm:text-sm';

export function Input({ id, label, type = 'text', placeholder, autoComplete }: InputProps) {
  return (
    <label htmlFor={id} className="flex flex-col gap-2 text-sm text-black/70">
      {label}
      <input
        id={id}
        name={id}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={inputClassName}
      />
    </label>
  );
}
