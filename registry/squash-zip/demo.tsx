"use client"

import { useEffect, useRef } from "react"
import { SquashZip, type SquashZipFile, type SquashZipProps } from "./squash-zip"

const FILES: SquashZipFile[] = [
  { name: "Homepage.fig", size: "3.2 MB" },
  { name: "Cover.png", size: "4.1 MB" },
  { name: "Guidelines.pdf", size: "2.6 MB" },
  { name: "Teaser.mp4", size: "8.5 MB" },
]

/** The pickers need a colour to start from; left alone, the pieces keep their light and dark pairs. */
const DEFAULTS = { paperColor: "#29292b", inkColor: "#fafafa", zipperColor: "#7d7d84" }

/** Zips the files and lets them out again by itself, until you press, scroll or type. */
export default function Demo(props: Pick<SquashZipProps, "paperColor" | "inkColor" | "zipperColor">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = root.current
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let turn = 0
    let timer: ReturnType<typeof setTimeout>
    const next = (wait: number) => {
      timer = setTimeout(() => {
        el.querySelector("button")?.click()
        next(turn++ % 2 ? 1500 : 1700)
      }, wait)
    }
    next(1100)

    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (event: Event) => {
      if (event.isTrusted) clearTimeout(timer)
    }
    events.forEach((name) => el.addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => el.removeEventListener(name, stop, { capture: true }))
    }
  }, [])

  const own = (name: keyof typeof DEFAULTS) => (props[name] === DEFAULTS[name] ? undefined : props[name])

  return (
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden py-6">
      <div className="scale-[0.88] min-[500px]:scale-[1.17]">
        <SquashZip
          files={FILES}
          zipName="Brand kit.zip"
          zipNote="18.4 MB"
          paperColor={own("paperColor")}
          inkColor={own("inkColor")}
          zipperColor={own("zipperColor")}
        />
      </div>
    </div>
  )
}
