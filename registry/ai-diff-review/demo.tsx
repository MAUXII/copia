"use client"

import { useEffect, useRef } from "react"
import { AiDiffReview, type AiDiffReviewProps, type FileChange } from "./ai-diff-review"

/** The pickers' starting colours. Leaving them untouched keeps the light and dark pairs. */
const DEFAULT_ADD = "#00bc7d"
const DEFAULT_REMOVE = "#fb2c36"
const untouched = (color: string | undefined, initial: string) => (color?.toLowerCase() === initial ? undefined : color)

const FILES: FileChange[] = [
  {
    path: "lib/save.ts",
    hunks: [
      {
        start: 12,
        lines: [
          { type: "context", text: "async function save(draft) {" },
          { type: "remove", text: "  await post(draft)" },
          { type: "add", text: "  const ok = await post(draft)" },
          { type: "add", text: "  if (!ok) return retry(draft)" },
          { type: "context", text: "}" },
        ],
      },
    ],
  },
]

/** [wait before in ms, pill]. Keep, back to review, undo, back to review. */
const STEPS: [number, "keep" | "undo"][] = [
  [1050, "keep"],
  [1200, "undo"],
  [1000, "undo"],
  [1200, "keep"],
]

/** Keeps and undoes the edit by itself, until you press, type or scroll. */
export default function Demo({
  addColor,
  removeColor,
  ...props
}: Pick<AiDiffReviewProps, "addColor" | "removeColor" | "lineNumbers" | "summary">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let timer = 0
    let i = 0
    const next = () => {
      const [ms, pill] = STEPS[i++ % STEPS.length]
      timer = window.setTimeout(() => {
        const button = el.querySelector<HTMLButtonElement>(`[data-pill=${pill}]`)
        button?.click()
        // A synthetic click has no :active, so press the pill by hand.
        button?.animate([{ scale: 0.97 }, { scale: 1 }], { duration: 320, easing: "cubic-bezier(.23,1,.32,1)" })
        next()
      }, ms)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) window.clearTimeout(timer)
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6 [@media(max-height:400px)]:py-0">
      <AiDiffReview
        {...props}
        files={FILES}
        addColor={untouched(addColor, DEFAULT_ADD)}
        removeColor={untouched(removeColor, DEFAULT_REMOVE)}
      />
    </div>
  )
}
