"use client"

import { useEffect, useState } from "react"
import { OtpInput, type OtpInputProps } from "./otp-input"

const CODES = ["482916", "135790"]
const GOOD = "482916"
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Types a right code, then a wrong one, by itself until you click in. Try 482916. */
export default function Demo(props: Pick<OtpInputProps, "successColor" | "errorColor" | "length">) {
  const [value, setValue] = useState("")
  const [touched, setTouched] = useState(false)

  useEffect(() => {
    if (touched) return
    let stop = false
    ;(async () => {
      for (let round = 0; !stop; round++) {
        await wait(600)
        const code = CODES[round % CODES.length].slice(0, props.length ?? 6)
        for (let i = 1; i <= code.length && !stop; i++) {
          setValue(code.slice(0, i))
          await wait(200)
        }
        await wait(3000)
      }
    })()
    return () => {
      stop = true
    }
  }, [touched, props.length])

  return (
    <div className="grid flex-1 place-items-center p-6" onPointerDown={() => setTouched(true)} onFocusCapture={() => setTouched(true)}>
      <div className="flex w-[340px] scale-[1.3] flex-col items-center gap-4">
        <p className="text-sm text-muted-foreground">
          Enter the code we sent to <b className="font-medium text-foreground">you@mail.com</b>
        </p>
        <OtpInput
          {...props}
          value={value}
          onChange={setValue}
          onComplete={(code) => wait(250).then(() => code === GOOD.slice(0, code.length))}
          resetAfter={1600}
        />
      </div>
    </div>
  )
}
