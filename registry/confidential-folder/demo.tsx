"use client"

import { useEffect, useRef } from "react"
import { ConfidentialFolder, type ConfidentialFolderProps } from "./confidential-folder"

/** Opens and closes by itself until you press something. */
export default function Demo(props: Pick<ConfidentialFolderProps, "width" | "coverColor" | "coverText" | "paperColor" | "paperText">) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let timer = setTimeout(function again() {
      root.current?.querySelector("button")?.click()
      timer = setTimeout(again, 2600)
    }, 4400)
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => addEventListener(name, stop, true))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  return (
    <div ref={root} className="grid flex-1 place-items-center overflow-hidden p-6">
      <ConfidentialFolder {...props} width={props.width ?? 180} subtitle="Internal use only">
        <p>This page is for authorised people. You are now one of them, whether you like it or not.</p>
        <p className="mt-[1em]">Reading it without clearance may lead to meetings.</p>
        <p className="mt-[1em]">If anyone asks, the plan for Friday is a secret and there is no cake.</p>
        <p className="mt-[1em]">The tab did say not to open it.</p>
        <svg viewBox="0 0 90 30" aria-hidden className="mt-[.9em] h-[2.4em] fill-none stroke-current" strokeWidth="1.6" strokeLinecap="round">
          <path d="M3 21C9 4 14 3 13 13s-6 12-5 4 12-9 13-2-2 5 1 1 6-6 7-1 1 3 4-1 3-11 6-10-3 15 0 14 4-8 8-7 1 6 5 4 6-8 9-6M8 26c24-4 48-4 76-3" />
        </svg>
      </ConfidentialFolder>
    </div>
  )
}
