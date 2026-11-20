import Image from 'next/image';

type GoogleButtonProps = {
  label: string;
};

export function GoogleButton({ label }: GoogleButtonProps) {
  return (
    <a
      href="/api/auth/google"
      className="flex h-12 w-full items-center justify-center gap-2 rounded-lg border border-[var(--color-role-input)] bg-white text-sm font-medium text-[var(--color-role-black)] transition hover:bg-[var(--color-role-input-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--color-role-amber)] focus:ring-offset-2"
    >
      <Image src="/google_logo.png" alt="" width={20} height={20} className="h-5 w-5 object-contain" />
      {label}
    </a>
  );
}
