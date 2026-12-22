"use client"

import { useEffect, useState } from "react"
import { StepProgress, type StepProgressProps } from "./step-progress"

const STEPS = ["Bag", "Address", "Payment", "Placed"]

/** Walks through the checkout by itself until you press something. */
export default function Demo({
  activeColor,
  activeTextColor,
  ...props
}: Pick<StepProgressProps, "doneColor" | "checkColor" | "activeColor" | "activeTextColor">) {
  const [step, setStep] = useState(0)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    const end = step === STEPS.length - 1
    const timer = setTimeout(() => setStep(end ? 0 : step + 1), end ? 1300 : 900)
    return () => clearTimeout(timer)
  }, [step, touched])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <div className="w-[356px] max-w-full min-[480px]:scale-[1.25]">
        <StepProgress
          {...props}
          // The viewer always passes the picker's value; its untouched default means "follow the theme".
          activeColor={activeColor?.toLowerCase() === "#fafafa" ? undefined : activeColor}
          activeTextColor={activeTextColor?.toLowerCase() === "#0b0b0c" ? undefined : activeTextColor}
          steps={STEPS}
          nextLabel="Continue"
          restartLabel="New order"
          value={step}
          onValueChange={setStep}
        />
      </div>
    </div>
  )
}
