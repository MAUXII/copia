"use client"

import { AudioLines, FileText } from "lucide-react"
import { useEffect, useRef, useState, type ReactNode } from "react"
import { ShredToDelete, type ShredToDeleteProps } from "./shred-to-delete"

type Controls = Pick<ShredToDeleteProps, "holdMs" | "strips" | "undoMs" | "cardColor" | "stripColor" | "buttonColor" | "buttonTextColor">

/** The viewer always passes the picker's value; its untouched default means "follow the theme". */
const themed = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

const FILES = [
  { name: "Old lease.pdf", detail: "PDF · 840 KB", when: "2d", icon: <FileText /> },
  { name: "Voice memo.m4a", detail: "Audio · 3.2 MB", when: "Fri", icon: <AudioLines /> },
  { name: "Speech v1.docx", detail: "Word · 96 KB", when: "May", icon: <FileText /> },
]

function File({ name, detail, when, icon }: { name: string; detail: string; when: string; icon: ReactNode }) {
  return (
    <>
      <span className="grid size-10 shrink-0 place-items-center rounded-[11px] bg-foreground/8 text-foreground/70 [&_svg]:size-[18px]">{icon}</span>
      <span className="ml-3 min-w-0 flex-1 truncate">
        <span className="block truncate text-[14px] leading-5 font-semibold tracking-[-0.015em]">{name}</span>
        <span className="block text-[12px] leading-4 text-muted-foreground">{detail}</span>
      </span>
      <span className="mr-1 text-[12px] text-muted-foreground tabular-nums">{when}</span>
    </>
  )
}

/** Lets go halfway, then shreds the file, by itself until you take over. */
export default function Demo({ holdMs = 1350, strips = 12, undoMs = 0, cardColor, stripColor, buttonColor, buttonTextColor }: Controls) {
  const root = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timer: ReturnType<typeof setTimeout>
    const send = (type: string) =>
      root.current?.querySelector("button")?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 99 }))
    const wait = (ms: number, fn: () => void) => (timer = setTimeout(fn, ms))
    const loop = () => {
      send("pointerdown") // not sure yet
      wait(holdMs * 0.62, () => {
        send("pointerup")
        wait(900, () => {
          send("pointerdown") // and now all the way
          wait(holdMs + Math.max(800, undoMs) + 1000, loop)
        })
      })
    }
    wait(700, loop)
    return () => {
      clearTimeout(timer)
      send("pointerup")
    }
  }, [touched, holdMs, undoMs])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, { capture: true }))
  }, [])

  return (
    <div ref={root} className="grid flex-1 grid-cols-1 place-items-center overflow-hidden p-6">
      <div className="w-full max-w-[296px] -translate-y-9 min-[480px]:scale-[1.35]">
        <ShredToDelete
          onDelete={() => setAt((i) => (i + 1) % FILES.length)}
          onUndo={() => setAt((i) => (i + FILES.length - 1) % FILES.length)}
          holdMs={holdMs}
          strips={strips}
          undoMs={undoMs}
          cardColor={themed(cardColor, "#262626")}
          stripColor={themed(stripColor, "#393939")}
          buttonColor={themed(buttonColor, "#fafafa")}
          buttonTextColor={themed(buttonTextColor, "#0b0b0c")}
        >
          <File {...FILES[at]} />
        </ShredToDelete>
      </div>
    </div>
  )
}
