"use client"

import { useEffect, useRef, useState } from "react"
import { Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { DistortionWave, type DistortionWaveProps } from "./distortion-wave"

type DemoProps = Pick<
  DistortionWaveProps,
  "type" | "palette" | "color" | "speed" | "distortion" | "blur" | "glow" | "edge" | "particles" | "lean"
>

/** A transfer that sends itself in a loop until you take over. Confirm sends the wave out; Done calls it back. */
export default function Demo(props: DemoProps) {
  const button = useRef<HTMLButtonElement>(null)
  const [sent, setSent] = useState(false)
  const [label, setLabel] = useState("Confirm")
  const [held, setHeld] = useState(false)
  const [touched, setTouched] = useState(false)
  const speed = props.speed ?? 1

  const press = () => {
    const to = !sent
    setSent(to)
    setHeld(true)
    // The button stays down while the wave gathers, and its label turns as the front leaves it.
    setTimeout(() => setHeld(false), 500 / speed)
    setTimeout(() => setLabel(to ? "Done" : "Confirm"), (to ? 900 : 1100) / speed)
  }

  const latest = useRef(press)
  useEffect(() => {
    latest.current = press
  })

  useEffect(() => {
    if (touched) return
    const timer = setTimeout(() => latest.current(), sent ? 4000 / speed + 300 : 1300 + (label === "Done" ? 1400 / speed : 0))
    return () => clearTimeout(timer)
    // `label` changes mid-wave and must not restart the wait.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sent, touched, speed])

  useEffect(() => {
    const stop = (e: Event) => e.isTrusted && setTouched(true)
    const events = ["pointerdown", "keydown"] as const
    events.forEach((name) => addEventListener(name, stop, { passive: true }))
    return () => events.forEach((name) => removeEventListener(name, stop))
  }, [])

  return (
    <div className="grid flex-1 place-items-center p-4">
      <DistortionWave
        {...props}
        view={sent ? "sent" : "review"}
        next="sent"
        source={button}
        className="w-[380px] max-w-full rounded-[38px] bg-card text-sm text-card-foreground [@media(max-height:480px)]:-my-24 [@media(max-height:480px)]:scale-[.64] [@media(min-width:640px)_and_(min-height:640px)]:scale-[1.3]"
        overlay={
          <>
            <span className="pointer-events-none! absolute inset-0 rounded-[38px] border border-border" />
            <button
              ref={button}
              type="button"
              onClick={press}
              className={cn(
                "absolute inset-x-[21px] bottom-[21px] h-12 cursor-pointer rounded-full bg-foreground text-[15px] font-medium text-background outline-offset-3 transition-transform duration-300 focus-visible:outline-2 focus-visible:outline-ring active:scale-[.97]",
                held && "scale-[.97]"
              )}
            >
              <span key={label} className="block transition-[opacity,filter] duration-300 starting:opacity-0 starting:blur-[4px]">
                {label}
              </span>
            </button>
          </>
        }
      >
        {(view) => <Transfer sent={view === "sent"} />}
      </DistortionWave>
    </div>
  )
}

function Transfer({ sent }: { sent: boolean }) {
  const rows = [
    ["From", "Everyday ·· 4821"],
    sent ? ["Arrived", "Just now"] : ["Arrives", "In seconds"],
    ["Fee", "Free"],
    ["Note", "Studio rent"],
  ]
  return (
    <div className="flex h-full flex-col gap-5 bg-card p-[21px]">
      <div className="flex flex-col items-center gap-3 pt-3">
        {sent ? (
          <span className="grid size-12 place-items-center rounded-full bg-[rgb(52,186,8)] text-[rgb(255,255,255)]">
            <Check className="size-6" strokeWidth={3} />
          </span>
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/demo/distortion-wave/maya.webp" alt="" width={48} height={48} className="size-12 rounded-full object-cover" />
        )}
        <div className="flex flex-col items-center gap-1.5">
          <span className="text-muted-foreground">
            {sent ? "Sent to" : "Sending to"} <span className="font-medium text-foreground">Maya Chen</span>
          </span>
          <span className="text-[32px] leading-none font-semibold tracking-tight tabular-nums">$1,250.00</span>
        </div>
      </div>
      <dl className="mb-16 rounded-3xl border border-border bg-muted/50 px-3.5">
        {rows.map(([name, value], i) => (
          <div key={i} className={cn("flex h-11 items-center justify-between", i > 0 && "border-t border-border/60")}>
            <dt className="text-muted-foreground">{name}</dt>
            <dd className="font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
