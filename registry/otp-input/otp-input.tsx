"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import {
  animate,
  motion,
  useAnimationControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react"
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

// Springs from the reference: "stiffness damping".
const DROP = { type: "spring", stiffness: 520, damping: 16 } as const // digit lands
const SHOW = { type: "spring", stiffness: 400, damping: 28 } as const // digit fades in
const LIGHT = { type: "spring", stiffness: 300, damping: 26 } as const // active box
const MERGE = { type: "spring", stiffness: 260, damping: 24 } as const // gaps close
const FILL = { type: "spring", stiffness: 220, damping: 28 } as const // pill colour
const GAP = 8
const BOX = 48
const R = 14
const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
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
  const [verdict, setVerdict] = useState<"success" | "error">("success")
  const [width, setWidth] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const shake = useAnimationControls()
  const run = useRef(0)
  // merge: 0 = boxes apart, 1 = one pill. fill: 0 = surface, 1 = verdict colour.
  const merge = useMotionValue(0)
  const fill = useMotionValue(0)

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

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const ro = new ResizeObserver(() => setWidth(el.offsetWidth))
    ro.observe(el)
    setWidth(el.offsetWidth)
    return () => ro.disconnect()
  }, [])

  // A full code: close the gaps, ask, then fill green or shake red.
  useEffect(() => {
    const to = (mv: MotionValue<number>, v: number, t: object) => animate(mv, v, reduce ? { duration: 0 } : t)
    if (value.length < length) {
      run.current++
      setStatus("idle")
      to(fill, 0, FILL)
      to(merge, 0, MERGE)
      return
    }
    const id = ++run.current
    const alive = () => run.current === id
    const apart = async () => {
      to(fill, 0, FILL)
      to(merge, 0, MERGE)
      await sleep(reduce ? 0 : 350)
      if (alive()) setRef.current("")
    }
    ;(async () => {
      const started = Date.now()
      await sleep(reduce ? 0 : 250)
      if (!alive()) return
      setStatus("merging")
      to(merge, 1, MERGE)
      const ok = (await completeRef.current?.(value)) !== false
      await sleep(Math.max(0, (reduce ? 0 : 550) - (Date.now() - started)))
      if (!alive()) return
      setVerdict(ok ? "success" : "error")
      setStatus(ok ? "success" : "error")
      to(fill, 1, FILL)
      if (ok) {
        if (resetAfter === undefined) return
        await sleep(resetAfter)
        if (alive()) await apart()
        return
      }
      if (!reduce) await shake.start({ x: [0, -10, 9, -7, 5, -2, 0], transition: { duration: 0.45 } })
      await sleep(600)
      if (alive()) await apart()
    })()
  }, [value, length, resetAfter, reduce, shake, merge, fill])

  const color = verdict === "success" ? successColor : errorColor
  const active = status === "idle" ? Math.min(value.length, length - 1) : -1
  const box = Math.min(BOX, (width - GAP * (length - 1)) / length)
  const labelOpacity = useTransform(fill, (g) => clamp01(g * 1.6 - 0.5))
  const labelY = useTransform(fill, (g) => (1 - clamp01(g)) * 8)
  // One fill across the whole pill, so the boxes show no seams under the colour.
  const pillLeft = useTransform(merge, (m) => (width - (box * length + GAP * (1 - clamp01(m)) * (length - 1))) / 2)
  const pillWidth = useTransform(merge, (m) => box * length + GAP * (1 - clamp01(m)) * (length - 1))

  return (
    <motion.div ref={root} animate={shake} className={cn("relative h-14 w-full max-w-[328px] text-foreground", className)}>
      {width > 0 &&
        Array.from({ length }, (_, i) => (
          <Box
            key={i}
            i={i}
            n={length}
            box={box}
            width={width}
            merge={merge}
            fill={fill}
            digit={value[i]}
            active={i === active}
            reduce={!!reduce}
          />
        ))}

      <motion.span
        aria-hidden
        className="pointer-events-none absolute inset-y-0"
        style={{ left: pillLeft, width: pillWidth, borderRadius: R, background: color, opacity: fill }}
      />
      <motion.div
        aria-hidden
        className="pointer-events-none absolute inset-0 flex items-center justify-center gap-2 text-base font-semibold"
        style={{ opacity: labelOpacity, y: labelY, color: verdict === "success" ? successTextColor : errorTextColor }}
      >
        {verdict === "success" ? <Check className="size-5" strokeWidth={2.6} /> : <X className="size-5" strokeWidth={2.6} />}
        {verdict === "success" ? verifiedLabel : errorLabel}
      </motion.div>

      {/* One real input takes typing, paste and SMS autofill. */}
      <input
        value={value}
        onChange={(e) => set(e.target.value)}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        aria-label={label}
        aria-invalid={status === "error" || undefined}
        className="absolute inset-0 z-10 size-full cursor-text border-0 bg-transparent text-transparent caret-transparent opacity-0 outline-none"
      />
      <span className="sr-only" aria-live="polite">
        {status === "success" ? verifiedLabel : status === "error" ? errorLabel : ""}
      </span>
    </motion.div>
  )
}

type BoxProps = {
  i: number
  n: number
  box: number
  width: number
  merge: MotionValue<number>
  fill: MotionValue<number>
  digit?: string
  active: boolean
  reduce: boolean
}

/** One box. While merging it widens over the gap (+1px) so the pill shows no seams. */
function Box({ i, n, box, width, merge, fill, digit, active, reduce }: BoxProps) {
  const last = i === n - 1
  const left = useTransform(merge, (m) => {
    const gap = GAP * (1 - clamp01(m))
    const total = box * n + gap * (n - 1)
    return (width - total) / 2 + i * (box + gap)
  })
  const w = useTransform(merge, (m) => box + (last ? 0 : GAP * clamp01(m) + 1))
  // Inner corners square off as the boxes join; outer corners stay round.
  const radius = useTransform(merge, (m) => {
    const r = R * (1 - clamp01(m))
    return i === 0 ? `${R}px ${r}px ${r}px ${R}px` : last ? `${r}px ${R}px ${R}px ${r}px` : `${r}px`
  })
  const digitOpacity = useTransform(fill, (g) => 1 - clamp01(g))
  const t = (x: object) => (reduce ? { duration: 0 } : x)

  return (
    <motion.div className="absolute top-0 grid h-14 place-items-center overflow-hidden bg-muted" style={{ left, width: w, borderRadius: radius }}>
      {/* The active box lights up. */}
      <motion.span
        aria-hidden
        className="absolute inset-0 bg-foreground/10"
        initial={false}
        animate={{ opacity: active ? 1 : 0 }}
        transition={t(LIGHT)}
      />
      <motion.span className="relative" style={{ opacity: digitOpacity }}>
        {digit && (
          <motion.span
            key={digit}
            className="block text-2xl font-semibold tabular-nums"
            initial={{ y: -14, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={t({ y: DROP, opacity: SHOW })}
          >
            {digit}
          </motion.span>
        )}
      </motion.span>
      {active && !digit && (
        <motion.span
          aria-hidden
          className="absolute top-4 left-1/2 h-6 w-0.5 -translate-x-1/2 rounded-full bg-foreground"
          animate={reduce ? { opacity: 1 } : { opacity: [1, 1, 0, 0] }}
          transition={{ duration: 1.1, times: [0, 0.6, 0.62, 1], repeat: Infinity }}
        />
      )}
    </motion.div>
  )
}
