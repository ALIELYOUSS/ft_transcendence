type PrimaryButtonProps = {
  children: React.ReactNode;
};

export function PrimaryButton({ children }: PrimaryButtonProps) {
  return (
    <button
      type="submit"
      className="h-12 w-full rounded-lg bg-linear-to-r from-[var(--color-role-amber)] to-[var(--color-role-amber-bright)] text-sm font-semibold text-[var(--color-role-black)] transition hover:brightness-105 focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)] focus:ring-offset-2"
    >
      {children}
    </button>
  );
}
