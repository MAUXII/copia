"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AiToolApproval, type AiToolApprovalProps, type ToolCallState } from "./ai-tool-approval"

/** The pickers' starting colours. Leaving them untouched keeps the light and dark pairs. */
const DEFAULTS = { successColor: "#009966", dangerColor: "#e7000b" }

const SAFE = { title: "Run the checkout tests?", command: "bun test checkout", output: ["cart   6 passed", "form   3 passed", "9 passed in 1.2 s"] }
const RISKY = { title: "Clear the cache and rebuild?", command: "rm -rf .next && bun run build", output: ["removed .next", "compiling 214 modules", "built in 8.4 s"] }

/** Allows the call, opens the result and asks again by itself, until you press, type or scroll. */
export default function Demo({
  destructive = false,
  allowAlways,
  successColor,
  dangerColor,
}: Pick<AiToolApprovalProps, "destructive" | "allowAlways" | keyof typeof DEFAULTS>) {
  const root = useRef<HTMLDivElement>(null)
  const call = destructive ? RISKY : SAFE
  const [state, setState] = useState<ToolCallState>("approval-requested")
  const [lines, setLines] = useState(0)
  const auto = useRef(true)

  const ask = useCallback(() => {
    setState("approval-requested")
    setLines(0)
  }, [])

  // The pretend tool: a line every 380 ms, then done.
  useEffect(() => {
    if (state !== "approval-responded") return
    const timer = setTimeout(() => (lines < call.output.length ? setLines(lines + 1) : setState("output-available")), 380)
    return () => clearTimeout(timer)
  }, [state, lines, call])

  // Once you have taken over, it asks again after a while, unless you are reading the output.
  useEffect(() => {
    if (state === "approval-requested" || state === "approval-responded") return
    const timer = setInterval(() => {
      if (!auto.current && !root.current?.querySelector("[aria-expanded=true]")) ask()
    }, 3500)
    return () => clearInterval(timer)
  }, [state, ask])

  useEffect(() => {
    const el = root.current
    if (!el || !auto.current) return
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      auto.current = false
      return
    }
    let timer = 0
    const button = (name: string) => el.querySelector<HTMLButtonElement>(name)
    const allow = () => button("[data-answer=allow]")
    const later = (ms: number, step: () => void) => {
      timer = window.setTimeout(step, ms)
    }
    if (state === "approval-requested")
      later(1000, () => {
        if (destructive) allow()?.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0 }))
        else allow()?.click()
      })
    if (state === "output-available")
      later(620, () => {
        button("[data-toggle]")?.click()
        later(1250, () => {
          button("[data-toggle][aria-expanded=true]")?.click()
          later(320, ask)
        })
      })
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      window.clearTimeout(timer)
      if (auto.current) allow()?.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }))
      auto.current = false
    }
    const events = ["pointerdown", "keydown", "wheel"] as const
    for (const type of events) window.addEventListener(type, stop, { capture: true, passive: true })
    return () => {
      window.clearTimeout(timer)
      for (const type of events) window.removeEventListener(type, stop, { capture: true })
    }
  }, [state, destructive, ask])

  const own = (name: keyof typeof DEFAULTS, value?: string) => (value?.toLowerCase() === DEFAULTS[name] ? undefined : value)

  return (
    <div ref={root} className="grid flex-1 grid-cols-[minmax(0,1fr)] place-items-center p-6">
      <AiToolApproval
        {...call}
        className="justify-center"
        state={state}
        output={call.output.slice(0, lines)}
        onRespond={(approved) => setState(approved ? "approval-responded" : "output-denied")}
        destructive={destructive}
        allowAlways={allowAlways}
        successColor={own("successColor", successColor)}
        dangerColor={own("dangerColor", dangerColor)}
      />
    </div>
  )
}
