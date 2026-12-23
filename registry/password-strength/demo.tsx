"use client"

import { useEffect, useState } from "react"
import { PasswordStrength, type PasswordStrengthProps } from "./password-strength"

const PASSWORD = "Harbor42#sun"

/** Types a password, shows it and clears it, until you press, type or scroll. */
export default function Demo(props: Pick<PasswordStrengthProps, "weakColor" | "fairColor" | "goodColor" | "strongColor">) {
  const [value, setValue] = useState("")
  const [revealed, setRevealed] = useState(false)
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let timers: ReturnType<typeof setTimeout>[] = []
    const play = () => {
      timers = []
      const at = (ms: number, run: () => void) => timers.push(setTimeout(run, ms))
      let t = 200
      for (let i = 1; i <= PASSWORD.length; i++) at((t += 115), () => setValue(PASSWORD.slice(0, i)))
      at((t += 450), () => setRevealed(true))
      at((t += 1250), () => setRevealed(false))
      t += 550
      for (let i = PASSWORD.length - 1; i >= 0; i--) at((t += 40), () => setValue(PASSWORD.slice(0, i)))
      at(t + 300, play)
    }
    play()
    return () => timers.forEach(clearTimeout)
  }, [touched])

  useEffect(() => {
    if (touched) return
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      setTouched(true)
      // Pressing into the field starts yours from empty.
      if (e.target instanceof HTMLInputElement) {
        setValue("")
        setRevealed(false)
      }
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true, capture: true }))
    return () => events.forEach((name) => removeEventListener(name, stop, true))
  }, [touched])

  return (
    <div className="grid flex-1 place-items-center p-4">
      <div className="min-[480px]:scale-[1.3]">
        <PasswordStrength
          {...props}
          value={value}
          onValueChange={setValue}
          revealed={revealed}
          onRevealedChange={setRevealed}
        />
      </div>
    </div>
  )
}
