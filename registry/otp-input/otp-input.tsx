"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "motion/react"
import { Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type OtpInputProps = {
  /** Number of digits. */
  length?: number
  /** Controlled value (digits only). */
  value?: string
  onChange?: (value: string) => void
  /**
   * Called when every box is filled. Return (or resolve to) `false` to reject the
   * code: the boxes shake, flash the error colour and clear. Anything else verifies.
   */
  onComplete?: (code: string) => boolean | void | Promise<boolean | void>
  /** Clear the boxes this many ms after a code is verified. Leave out to keep it. */
  resetAfter?: number
  verifiedLabel?: string
  errorLabel?: string
  /** Fill of the merged pill once verified. */
  successColor?: string
  /** Text and check on the success fill. */
  successTextColor?: string
  errorColor?: string
  /** Text and cross on the error fill. */
  errorTextColor?: string
  /** Accessible name of the field. */
  label?: string
  className?: string
}

type Status = "idle" | "merging" | "success" | "error"

const DROP = { type: "spring", stiffness: 520, damping: 16 } as const
const MERGE = { type: "spring", stiffness: 260, damping: 24 } as const
const FILL = { type: "spring", stiffness: 220, damping: 28 } as const
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

/**
 * One-time code boxes. Each digit drops in with a small bounce, the active box
 * lights up, and a full code pulls the boxes together into one pill that fills
 * green and says Verified, or shakes red and clears when the code is wrong.
 */
export function OtpInput({
  length = 6,
  value: valueProp,
  onChange,
  onComplete,
  resetAfter,
  verifiedLabel = "Verified",
  errorLabel = "Wrong code",
  successColor = "#34d17a",
  successTextColor = "#04140a",
  errorColor = "#ff5a5f",
  errorTextColor = "#ffffff",
  label = "One-time code",
  className,
}: OtpInputProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState("")
  const value = (valueProp ?? own).replace(/\D/g, "").slice(0, length)
  const [status, setStatus] = useState<Status>("idle")
  const shake = useAnimationControls()
  const run = useRef(0)

  const set = (v: string) => {
    v = v.replace(/\D/g, "").slice(0, length)
    if (valueProp === undefined) setOwn(v)
    onChange?.(v)
  }
  const setRef = useRef(set)
  const completeRef = useRef(onComplete)
  useEffect(() => {
    setRef.current = set
    completeRef.current = onComplete
  })

  // A full code: close the gaps, ask, then fill or shake.
  useEffect(() => {
    if (value.length < length) {
      run.current++
      setStatus("idle")
      return
    }
    const id = ++run.current
    const alive = () => run.current === id
    ;(async () => {
      await sleep(reduce ? 0 : 250)
      if (!alive()) return
      setStatus("merging")
      const ok = (await completeRef.current?.(value)) !== false
      await sleep(reduce ? 0 : 300)
      if (!alive()) return
      if (ok) {
        setStatus("success")
        if (resetAfter !== undefined) {
          await sleep(resetAfter)
          if (alive()) setRef.current("")
        }
        return
      }
      setStatus("error")
      if (!reduce) await shake.start({ x: [0, -10, 9, -7, 5, -2, 0], transition: { duration: 0.45 } })
      await sleep(700)
      if (alive()) setRef.current("")
    })()
  }, [value, length, resetAfter, reduce, shake])

  const merged = status !== "idle"
  const active = Math.min(value.length, length - 1)
  const fill = status === "success" ? successColor : status === "error" ? errorColor : undefined
  const t = (x: object) => (reduce ? { duration: 0 } : x)

  return (
    <motion.div animate={shake} className={cn("relative w-full max-w-[328px] text-foreground", className)}>
      <motion.div className="relative flex h-14" animate={{ columnGap: merged ? 0 : 8 }} transition={t(MERGE)}>
        {Array.from({ length }, (_, i) => {
          const digit = value[i]
          const first = i === 0
          const last = i === length - 1
          const inner = merged ? 0 : 14
          return (
            <motion.div
              key={i}
              className="relative grid flex-1 place-items-center overflow-hidden bg-muted"
              animate={{
                borderTopLeftRadius: first ? 14 : inner,
                borderBottomLeftRadius: first ? 14 : inner,
                borderTopRightRadius: last ? 14 : inner,
                borderBottomRightRadius: last ? 14 : inner,
              }}
              transition={t(MERGE)}
            >
              {/* The active box lights up. */}
              <motion.span
                aria-hidden
                className="absolute inset-0 bg-foreground/10"
                initial={false}
                animate={{ opacity: !merged && i === active ? 1 : 0 }}
                transition={t({ type: "spring", stiffness: 300, damping: 26 })}
              />
              {/* The verdict fill, one colour across the merged pill. */}
              <motion.span
                aria-hidden
                className="absolute inset-[-1px]"
                style={{ background: fill }}
                initial={false}
                animate={{ opacity: fill ? 1 : 0 }}
                transition={t(FILL)}
              />
              <AnimatePresence initial={false}>
                {digit && (
                  <motion.span
                    key={digit + i}
                    className="relative text-2xl font-semibold tabular-nums"
                    initial={{ y: -14, opacity: 0 }}
                    animate={{ y: 0, opacity: fill ? 0 : 1 }}
                    exit={{ opacity: 0, transition: { duration: 0.15 } }}
                    transition={t(DROP)}
                  >
                    {digit}
                  </motion.span>
                )}
              </AnimatePresence>
              {!merged && i === active && !digit && (
                <span aria-hidden className="absolute top-4 left-1/2 h-6 w-0.5 -translate-x-1/2 animate-pulse rounded-full bg-foreground" />
              )}
            </motion.div>
          )
        })}

        <AnimatePresence>
          {(status === "success" || status === "error") && (
            <motion.div
              key={status}
              className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-base font-semibold"
              style={{ color: status === "success" ? successTextColor : errorTextColor }}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.15 } }}
              transition={t({ ...FILL, delay: 0.08 })}
            >
              {status === "success" ? <Check className="size-5" strokeWidth={2.6} /> : <X className="size-5" strokeWidth={2.6} />}
              {status === "success" ? verifiedLabel : errorLabel}
            </motion.div>
          )}
        </AnimatePresence>

        {/* One real input takes typing, paste and SMS autofill. */}
        <input
          value={value}
          onChange={(e) => status === "idle" && set(e.target.value)}
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={length}
          aria-label={label}
          aria-invalid={status === "error" || undefined}
          className="absolute inset-0 z-10 size-full cursor-text border-0 bg-transparent text-transparent caret-transparent opacity-0 outline-none"
        />
      </motion.div>
      <span className="sr-only" aria-live="polite">
        {status === "success" ? verifiedLabel : status === "error" ? errorLabel : ""}
      </span>
    </motion.div>
  )
}
