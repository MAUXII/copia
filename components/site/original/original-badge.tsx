import { Lock } from "lucide-react"

/** Marks a Copia Original piece: the demo is open, the code is for buyers. */
export function OriginalBadge() {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-foreground px-1.5 py-px text-[10px] font-semibold tracking-wide text-background uppercase">
      <Lock className="size-2.5" strokeWidth={3} aria-hidden />
      Original
    </span>
  )
}

/** The same mark for tight places, such as the sidebar. */
export function OriginalLock() {
  return (
    <>
      <Lock className="size-3 shrink-0 text-muted-foreground" aria-hidden />
      <span className="sr-only">Copia Original</span>
    </>
  )
}
