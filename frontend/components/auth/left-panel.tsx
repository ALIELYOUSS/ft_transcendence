import Image from 'next/image';

// The dark brand panel on the left of the login / signup pages.
// Hidden on small screens (the card shows the logo instead).
// `sticky top-0 h-screen` keeps it in place while a long form scrolls.
//
// Note: the panel is always dark (#0b0e12), so it uses its own white shades (text-white/60, border-white/10)
// instead of the global --color-role-subtext / --color-role-border, which are made for light pages.
export function LeftPanel() {
  return (
    <aside className="sticky top-0 hidden h-screen w-[45%] max-w-[565px] shrink-0 overflow-hidden bg-[#0b0e12] text-white lg:block">
      {/* Soft colored glows in the background */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background: [
            'radial-gradient(ellipse 80% 60% at 90% 0%, var(--color-role-amber-glow) 15%, var(--color-role-amber-soft) 45%, transparent 75%)',
            'radial-gradient(ellipse 70% 50% at 50% 50%, rgb(255 255 255 / 4%) 0%, transparent 70%)',
            'radial-gradient(ellipse 60% 40% at 0% 100%, var(--color-role-cool-glow) 0%, transparent 70%)',
          ].join(','),
        }}
      />

      <div className="relative z-10 flex h-full flex-col justify-between p-10">
        <div className="flex items-center gap-2">
          <div className="h-12 w-12 overflow-hidden rounded-lg border border-white/10 bg-black">
            <Image src="/logo.png" alt="WeMeet logo" width={48} height={48} />
          </div>
          <span className="text-sm">
            We<span className="text-[var(--color-role-amber)]">Meet</span>
          </span>
        </div>

        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-[var(--color-role-amber)]">
            Make time for what matters
          </p>
          <h1 className="mt-3 text-4xl font-medium tracking-tight xl:text-5xl">
            Find people for real-life moments.
          </h1>
          <p className="mt-4 max-w-xs text-sm text-white/60">
            Create a slot, invite your circle, and turn shared interests into plans.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
          <span className="h-1.5 w-1.5 rounded-full bg-white/10" />
        </div>
      </div>
    </aside>
  );
}
