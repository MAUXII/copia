"use client"

import { useEffect, useState } from "react"
import { CommandButton, type CommandButtonProps } from "./command-button"

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Presses the shortcut by itself (the caps light up, the field opens and folds back) until you touch it. */
export default function Demo({ bounce = 30, width = 300 }: Pick<CommandButtonProps, "bounce" | "width">) {
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let stop = false
    const key = (type: "keydown" | "keyup", k: string, mod: boolean) =>
      window.dispatchEvent(new KeyboardEvent(type, { key: k, code: k === "k" ? "KeyK" : "", metaKey: mod, ctrlKey: mod }))
    ;(async () => {
      await wait(700)
      while (!stop) {
        key("keydown", "Meta", true)
        await wait(260)
        key("keydown", "k", true)
        await wait(160)
        key("keyup", "k", true)
        key("keyup", "Meta", false)
        await wait(2200)
      }
    })()
    return () => {
      stop = true
    }
  }, [touched])

  return (
    <div className="grid flex-1 place-items-center p-6" onPointerDown={() => setTouched(true)} onKeyDownCapture={(e) => e.isTrusted && setTouched(true)}>
      <div className="scale-[1.4]">
        <CommandButton bounce={bounce} width={width} autoClose={touched ? undefined : 1500} onSearch={() => wait(900)}>
          Search
        </CommandButton>
      </div>
    </div>
  )
}
