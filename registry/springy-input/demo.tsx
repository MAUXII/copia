"use client"

import { useEffect, useRef } from "react"
import { SpringyInput, type SpringyInputProps } from "./springy-input"

type DemoProps = Pick<SpringyInputProps, "successColor" | "onSuccessColor" | "errorColor" | "color" | "surfaceColor">

const TYPED = "mira@copia"
const FIXED = `${TYPED}.dev`
const KEY = 0.075 // seconds between two letters

/** Types an email, gets it wrong once, fixes it and sends it, until you take over. */
export default function Demo({ successColor, onSuccessColor, errorColor, color, surfaceColor }: DemoProps) {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const input = root.current?.querySelector("input")
    const form = root.current?.querySelector("form")
    if (!input || !form) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const at = (seconds: number, run: () => void) => timers.push(setTimeout(run, seconds * 1000))
    // Events only: the page's real focus stays where it is.
    const type = (text: string) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text)
      input.setSelectionRange(text.length, text.length)
      input.dispatchEvent(new Event("input", { bubbles: true }))
    }
    const focus = (on: boolean) => input.dispatchEvent(new FocusEvent(on ? "focusin" : "focusout", { bubbles: true }))
    const submit = () => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }))
    const play = () => {
      timers = []
      at(0.7, () => focus(true))
      for (let i = 1; i <= TYPED.length; i++) at(0.9 + i * KEY, () => type(TYPED.slice(0, i)))
      at(2.05, submit)
      for (let i = TYPED.length + 1; i <= FIXED.length; i++) at(2.9 + (i - TYPED.length) * KEY, () => type(FIXED.slice(0, i)))
      at(3.55, () => {
        submit()
        focus(false)
      })
      at(7.4, play)
    }
    play()
    const events = ["pointerdown", "keydown", "wheel"] as const
    const stop = (e?: Event) => {
      if (e && !e.isTrusted) return
      timers.forEach(clearTimeout)
      if (document.activeElement !== input) focus(false)
      events.forEach((name) => removeEventListener(name, stop, true))
    }
    events.forEach((name) => addEventListener(name, stop, { capture: true, passive: true }))
    return () => stop()
  }, [])

  // The viewer always passes the picker's value; its untouched default means "follow the theme".
  const own = (value: string | undefined, untouched: string) => (value?.toLowerCase() === untouched ? undefined : value)

  return (
    <div ref={root} className="grid flex-1 place-items-center p-6">
      {/* The line under the field is empty most of the time, so the field itself sits in the middle. */}
      <div className="w-[340px] max-w-full translate-y-4">
        <SpringyInput
          successText="Welcome aboard"
          successColor={successColor}
          onSuccessColor={onSuccessColor}
          errorColor={own(errorColor, "#ff9f0a")}
          color={own(color, "#fafafa")}
          surfaceColor={own(surfaceColor, "#262626")}
        />
      </div>
    </div>
  )
}
