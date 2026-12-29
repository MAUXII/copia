const wipe = "motion-safe:animate-[sign_var(--for)_cubic-bezier(.45,.05,.35,1)_var(--after)_both]"
const wipeBack = "motion-safe:animate-[sign-back_var(--for)_cubic-bezier(.45,.05,.35,1)_var(--after)_both]"
const time = (length: number, after: number) => ({ "--for": `${length}ms`, "--after": `${after}ms` }) as React.CSSProperties

/** A name signed by hand: it writes itself once, then gets underlined there and back in the person's own colour. */
export function Signature({ name, hue }: { name: string; hue: number }) {
  const longest = Math.max(...name.split(" ").map((word) => word.length))
  const writing = Math.min(1100, 350 + name.length * 55)
  const line = { viewBox: "0 0 300 26", preserveAspectRatio: "none", fill: "none", stroke: `hsl(${hue} 92% 58%)`, strokeLinecap: "round" } as const
  const place = "absolute inset-0 size-full overflow-visible"
  return (
    <h1
      className="relative mt-4 -rotate-3 px-[.15em] pb-[.12em] font-hand leading-[.88] font-bold tracking-[-0.02em] text-balance"
      // The longest word always fits on one line.
      style={{ fontSize: `min(clamp(4.5rem, 12vw, 10rem), ${(86 / (longest * 0.5)).toFixed(2)}vw)` }}
    >
      <span className={`block ${wipe}`} style={time(writing, 150)}>
        {name}
      </span>
      {/* On a phone a longer name breaks in two lines, and the box is wider than they are. */}
      <span aria-hidden className={`absolute inset-x-0 bottom-0 h-[.16em] [stroke-width:.034em] ${name.includes(" ") ? "max-sm:inset-x-[12%]" : ""}`}>
        <svg {...line} className={`${place} ${wipe}`} style={time(320, writing + 120)}>
          <path vectorEffect="non-scaling-stroke" d="M4 14C70 5 190 3 296 8" />
        </svg>
        {/* The way back is drawn from right to left. */}
        <svg {...line} className={`${place} ${wipeBack}`} style={time(300, writing + 400)}>
          <path vectorEffect="non-scaling-stroke" d="M296 8C210 9 120 13 62 21" />
        </svg>
        <svg {...line} className={`${place} ${wipe}`} style={time(260, writing + 660)}>
          <path vectorEffect="non-scaling-stroke" d="M62 21C120 17 180 16 232 18" />
        </svg>
      </span>
    </h1>
  )
}
