"use client"

import { useEffect, useRef, useState } from "react"
import { InvitePeople, type InvitePeopleProps } from "./invite-people"

const TEAM = ["ana@studio.co", "ben@studio.co", "cleo@studio.co", "dev@studio.co", "eli@studio.co"].map((email) => ({ email }))
const SCRIPT = ["mia@studio.co", "noah@", "noah@studio.co", "olga@studio.co"]
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

// Types into the real field the way a person would, so React sees each change.
function typeInto(input: HTMLInputElement, value: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set
  set?.call(input, value)
  input.dispatchEvent(new Event("input", { bubbles: true }))
}

/** Invites a few people by itself (one typo shakes the field) until you click in. */
export default function Demo({ errorColor, maxAvatars = 6 }: Pick<InvitePeopleProps, "errorColor" | "maxAvatars">) {
  const box = useRef<HTMLDivElement>(null)
  const [touched, setTouched] = useState(false)
  const [round, setRound] = useState(0)

  useEffect(() => {
    if (touched) return
    let stop = false
    ;(async () => {
      await wait(500)
      const input = box.current?.querySelector("input")
      const form = box.current?.querySelector("form")
      if (!input || !form) return
      for (const email of SCRIPT) {
        for (let i = 1; i <= email.length && !stop; i++) {
          typeInto(input, email.slice(0, i))
          await wait(38)
        }
        if (stop) return
        await wait(220)
        form.requestSubmit()
        await wait(email.endsWith("@") ? 900 : 650)
      }
      await wait(1400)
      if (!stop) setRound((r) => r + 1)
    })()
    return () => {
      stop = true
    }
  }, [touched, round])

  return (
    <div className="grid flex-1 place-items-center p-6" onPointerDown={() => setTouched(true)} onKeyDownCapture={(e) => e.nativeEvent.isTrusted && setTouched(true)}>
      <div ref={box} className="scale-[1.35]">
        <InvitePeople key={round} people={TEAM} errorColor={errorColor} maxAvatars={maxAvatars} />
      </div>
    </div>
  )
}
