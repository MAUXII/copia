"use client"

import { useEffect, useRef } from "react"
import { PadlockSave, type PadlockSaveProps } from "./padlock-save"

/** Saves by itself until you take over. Every third save fails, the second one first. */
export default function Demo({ color, textColor, errorColor }: Pick<PadlockSaveProps, "color" | "textColor" | "errorColor">) {
  const root = useRef<HTMLDivElement>(null)
  const saves = useRef(0)

  useEffect(() => {
    const press = () => root.current?.querySelector("button")?.click()
    let timer = setTimeout(function again() {
      press()
      timer = setTimeout(again, 3000)
    }, 1300)
    const stop = (e: Event) => e.isTrusted && clearTimeout(timer)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => {
      clearTimeout(timer)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
  }, [])

  const onSave = () =>
    new Promise<void>((resolve, reject) => {
      const fails = saves.current++ % 3 === 1
      setTimeout(() => (fails ? reject(new Error("Offline")) : resolve()), 500)
    })

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      <div className="scale-[2.1]">
        <PadlockSave
          onSave={onSave}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          color={color?.toLowerCase() === "#2c2c2c" ? undefined : color}
          textColor={textColor?.toLowerCase() === "#fafafa" ? undefined : textColor}
          errorColor={errorColor}
        />
      </div>
    </div>
  )
}
