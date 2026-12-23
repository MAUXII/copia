"use client"

import { useEffect, useRef, useState } from "react"
import { LoadingSuccess, type LoadingSuccessProps } from "./loading-success"

type DemoProps = Pick<
  LoadingSuccessProps,
  | "minDuration"
  | "holdDuration"
  | "buttonColor"
  | "buttonTextColor"
  | "doneColor"
  | "doneTextColor"
  | "errorColor"
  | "errorTextColor"
>

/** Presses itself in a quick loop until you do. Every second press of yours fails, to show the retry. */
export default function Demo({ buttonColor, buttonTextColor, minDuration, holdDuration, ...props }: DemoProps) {
  const button = useRef<HTMLButtonElement>(null)
  const presses = useRef(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    // 700 loading + 1000 done + 400 at rest
    const press = () => button.current?.click()
    let timer: ReturnType<typeof setInterval>
    const first = setTimeout(() => {
      press()
      timer = setInterval(press, 2150)
    }, 1200)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-6">
      <div className="scale-[2.2] max-[480px]:scale-150">
        <LoadingSuccess
          {...props}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          buttonColor={buttonColor?.toLowerCase() === "#fafafa" ? undefined : buttonColor}
          buttonTextColor={buttonTextColor?.toLowerCase() === "#0b0b0c" ? undefined : buttonTextColor}
          minDuration={touched ? minDuration : 700}
          holdDuration={touched ? holdDuration : 1000}
          action={() => !touched || ++presses.current % 2 === 1}
          ref={button}
        />
      </div>
    </div>
  )
}
