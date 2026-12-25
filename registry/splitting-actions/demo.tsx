"use client"

import { useEffect, useRef, useState } from "react"
import { animate } from "motion/react"
import { ArrowDownLeft, ArrowUpRight, CircleUserRound, QrCode } from "lucide-react"
import { SplittingActions, type SplitAction, type SplittingActionsProps } from "./splitting-actions"

const PEOPLE = ["Noor", "Ravi", "Greta"]
const people = (says: string): SplitAction[] => PEOPLE.map((name) => ({ label: name, image: `/demo/splitting-actions/${name.toLowerCase()}.webp`, done: `${says} ${name}` }))
const ACTIONS: SplitAction[] = [
  {
    label: "Pay",
    icon: <ArrowUpRight strokeWidth={2.6} />,
    color: "#1ee36b",
    options: [
      { label: "Contact", icon: <CircleUserRound strokeWidth={2.4} />, options: people("Paid") },
      { label: "Scan QR", icon: <QrCode strokeWidth={2.4} />, done: "Camera is on" },
    ],
  },
  {
    label: "Request",
    icon: <ArrowDownLeft strokeWidth={2.6} />,
    color: "#4dabf7",
    options: [
      { label: "Contact", icon: <CircleUserRound strokeWidth={2.4} />, options: people("Asked") },
      { label: "My QR", icon: <QrCode strokeWidth={2.4} />, done: "Code copied" },
    ],
  },
]
/** What the demo presses by itself, and how long it waits before each press. */
const PLAY: [string, number][] = [["Request", 450], ["Back", 900], ["Pay", 700], ["Contact", 850], ["Noor", 1700], ["Request", 3100], ["Contact", 900], ["Ravi", 1200], ["", 2300]]

/** A small wallet. It presses its own buttons until you take over. */
export default function Demo({ color, textColor, ...props }: Pick<SplittingActionsProps, "bounce" | "goo" | "color" | "textColor" | "iconColor" | "doneColor">) {
  const stage = useRef<HTMLDivElement>(null)
  const sum = useRef<HTMLSpanElement>(null)
  const [money, setMoney] = useState(2480)
  const shown = useRef(money)

  useEffect(() => {
    const roll = animate(shown.current, money, {
      duration: matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 0.7,
      ease: [0.2, 0.8, 0.2, 1],
      onUpdate: (v) => {
        shown.current = v
        if (sum.current) sum.current.textContent = `$${Math.round(v).toLocaleString("en-US")}`
      },
    })
    return () => roll.stop()
  }, [money])

  useEffect(() => {
    let i = 0
    let timer: ReturnType<typeof setTimeout>
    const next = () => {
      const [label, wait] = PLAY[i]
      timer = setTimeout(() => {
        if (label) stage.current?.querySelector<HTMLElement>(`button[aria-label="${label}"]:not([inert])`)?.click()
        i = (i + 1) % PLAY.length
        next()
      }, wait)
    }
    next()
    const stop = (e: Event) => {
      if (e.isTrusted) clearTimeout(timer)
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      clearTimeout(timer)
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [])

  return (
    <div ref={stage} className="grid flex-1 place-content-center justify-items-center gap-[1.6em] overflow-clip text-[clamp(13px,3.6vw,36px)] [@media(min-height:520px)]:pb-28">
      <div className="grid justify-items-center gap-[.5em]">
        <span className="text-[.8em] leading-none text-muted-foreground">Balance</span>
        <span ref={sum} className="text-[3.4em] leading-none font-medium tracking-[-.045em] tabular-nums">
          $2,480
        </span>
      </div>
      <SplittingActions
        actions={ACTIONS}
        {...props}
        color={color === "#000000" ? undefined : color}
        textColor={textColor === "#000000" ? undefined : textColor}
        onSelect={(path) => {
          if (path.length < 3) return
          // A payment leaves at once. A request brings nothing until the other side pays.
          if (path[0].label === "Pay") setMoney((m) => Math.max(0, m - 24))
        }}
        className="text-[1em]"
      />
    </div>
  )
}
