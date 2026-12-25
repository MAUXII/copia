"use client"

// Rebuilt from the Morphing Tooltips of Kevin Dukkon (https://x.com/keviduk/status/2127773371941478877).

import { Check, CornerDownLeft } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type MorphingTooltipItem = {
  id: string
  /** Name of the button. */
  label: string
  icon: ReactNode
  /** What the tooltip turns into. Any node, or one of the Tooltip parts below. */
  content: ReactNode
}

export type MorphingTooltipProps = {
  items: MorphingTooltipItem[]
  /** Open item. Leave unset to let the toolbar keep its own; null is closed. */
  value?: string | null
  onValueChange?: (id: string | null) => void
  side?: "top" | "bottom"
  /** Marks, switches and charts inside the tooltip. */
  accentColor?: string
  className?: string
}

const SPRING = { type: "spring", bounce: 0.16, duration: 0.5 } as const
const ROOM = 8 // least space to the edge of the page area (px)

/** A toolbar with one tooltip that travels from button to button and turns into what each of them needs. */
export function MorphingTooltip({ items, value, onValueChange, side = "top", accentColor = "#34c77b", className }: MorphingTooltipProps) {
  const [own, setOwn] = useState<string | null>(null)
  const open = value === undefined ? own : value
  const item = items.find((i) => i.id === open)
  const [size, setSize] = useState({ w: 0, h: 0 })
  const [spot, setSpot] = useState({ x: 0, nose: 0 })
  const calm = useReducedMotion()
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const timer = useRef(0)

  const set = useCallback((next: string | null, wait = 0) => {
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      if (value === undefined) setOwn(next)
      onValueChange?.(next)
    }, wait)
  }, [value, onValueChange])

  useEffect(() => () => clearTimeout(timer.current), [])

  // The bubble follows the size of its content and the place of its button.
  useLayoutEffect(() => {
    const el = body.current
    const bar = root.current
    if (!el || !bar || !open) return
    const place = () => {
      const button = bar.querySelector<HTMLElement>(`[data-item="${CSS.escape(open)}"]`)
      if (!button) return
      const w = el.offsetWidth
      const h = el.offsetHeight
      const center = button.offsetLeft + button.offsetWidth / 2
      const left = bar.getBoundingClientRect().left
      const page = document.documentElement.clientWidth
      const x = Math.max(ROOM - left, Math.min(page - ROOM - left - w, center - w / 2))
      setSize({ w, h })
      setSpot({ x, nose: center - x })
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(el)
    window.addEventListener("resize", place)
    return () => {
      observer.disconnect()
      window.removeEventListener("resize", place)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const key = (e: KeyboardEvent) => e.key === "Escape" && set(null)
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && set(null)
    window.addEventListener("keydown", key)
    window.addEventListener("pointerdown", away)
    return () => {
      window.removeEventListener("keydown", key)
      window.removeEventListener("pointerdown", away)
    }
  }, [open, set])

  const top = side === "top"
  const spring = calm ? { duration: 0 } : SPRING

  return (
    <div
      ref={root}
      className={cn("relative inline-flex text-foreground", className)}
      style={{ "--tooltip-accent": accentColor } as React.CSSProperties}
      onPointerLeave={(e) => e.pointerType === "mouse" && set(null, 220)}
      onPointerEnter={() => clearTimeout(timer.current)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && e.relatedTarget && set(null)}
    >
      <div role="toolbar" aria-label="Tools" className="flex gap-1 rounded-2xl border border-border bg-background p-1 shadow-sm">
        {items.map((it) => (
          <button
            key={it.id}
            type="button"
            data-item={it.id}
            aria-label={it.label}
            aria-expanded={open === it.id}
            aria-controls={open === it.id ? id : undefined}
            onPointerEnter={(e) => e.pointerType === "mouse" && set(it.id, open ? 40 : 160)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && set(it.id)}
            onClick={(e) => set(open === it.id && !matchMedia("(hover: hover)").matches && e.detail ? null : it.id)}
            onKeyDown={(e) => {
              const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
              if (!by) return
              const all = [...(root.current?.querySelectorAll<HTMLElement>("[data-item]") ?? [])]
              all[(all.indexOf(e.currentTarget) + by + all.length) % all.length]?.focus()
            }}
            className="relative grid size-9 place-items-center max-[420px]:size-8 rounded-xl text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-expanded:text-foreground [&_svg]:size-4"
          >
            {open === it.id && <motion.span layoutId={calm ? undefined : `${id}-spot`} aria-hidden className="absolute inset-0 rounded-xl bg-muted" transition={SPRING} />}
            <span className="relative">{it.icon}</span>
          </button>
        ))}
      </div>

      <AnimatePresence>
        {item && (
          <motion.div
            id={id}
            role="group"
            aria-label={item.label}
            className={cn("absolute left-0 z-20", top ? "bottom-full pb-3" : "top-full pt-3")}
            // It grows out of its button the first time, and travels after that.
            initial={{ opacity: 0, scale: calm ? 1 : 0.9, x: spot.x, filter: "blur(4px)" }}
            animate={{ opacity: size.w ? 1 : 0, scale: 1, x: spot.x, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: calm ? 1 : 0.94, filter: "blur(4px)", transition: { duration: 0.15 } }}
            transition={{ ...spring, opacity: { duration: 0.15 }, filter: { duration: 0.15 } }}
            style={{ transformOrigin: `${spot.nose}px ${top ? "100%" : "0%"}` }}
          >
            <motion.div initial={false} animate={{ width: size.w, height: size.h }} transition={spring} className="relative rounded-[14px] border border-border bg-popover text-popover-foreground shadow-[0_14px_36px_-12px_rgb(0_0_0/0.35)]">
              <div className="absolute inset-0 overflow-hidden rounded-[13px]">
                <AnimatePresence initial={false}>
                  <motion.div
                    key={item.id}
                    ref={body}
                    className={cn("absolute w-max max-w-[calc(100vw-1rem)] text-[13px] leading-[1.4]", top ? "bottom-0" : "top-0", "left-0")}
                    initial={{ opacity: 0, filter: "blur(8px)", scale: calm ? 1 : 0.97 }}
                    animate={{ opacity: 1, filter: "blur(0px)", scale: 1, transition: { duration: calm ? 0.1 : 0.3, delay: calm ? 0 : 0.07 } }}
                    exit={{ opacity: 0, filter: "blur(8px)", transition: { duration: 0.14 } }}
                  >
                    {item.content}
                  </motion.div>
                </AnimatePresence>
              </div>
              <motion.svg aria-hidden width={20} height={9} viewBox="0 0 20 9" initial={false} animate={{ x: spot.nose - 10 }} transition={spring} className={cn("absolute left-0", top ? "top-[calc(100%-1px)]" : "bottom-[calc(100%-1px)] rotate-180")}>
                <path d="M0 0C4 0 5.5 1.6 7.4 4.2 9 6.6 9.3 7.5 10 7.5s1-.9 2.6-3.3C14.5 1.6 16 0 20 0Z" className="fill-popover" />
                <path d="M0 .5C4 .5 5.5 2 7.4 4.6 9 7 9.3 7.9 10 7.9s1-.9 2.6-3.3C14.5 2 16 .5 20 .5" fill="none" className="stroke-border" />
              </motion.svg>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Keys({ keys }: { keys?: string[] }) {
  return keys?.map((key) => (
    <kbd key={key} className="grid h-5 min-w-5 place-items-center rounded-[5px] bg-muted px-1 font-sans text-[11px] text-muted-foreground">
      {key}
    </kbd>
  ))
}

/** One line and its shortcut. */
export function TooltipLabel({ children, keys }: { children: ReactNode; keys?: string[] }) {
  return (
    <div className="flex items-center gap-1.5 py-1.5 pr-1.5 pl-3">
      <span className="mr-1.5 font-medium">{children}</span>
      <Keys keys={keys} />
    </div>
  )
}

/** A title, a few words, and a row at the foot. */
export function TooltipText({ title, children, keys, foot }: { title: ReactNode; children: ReactNode; keys?: string[]; foot?: [name: ReactNode, value: ReactNode] }) {
  return (
    <div className="w-60">
      <div className="px-3 py-2.5">
        <p className="flex items-center gap-1 font-medium">
          <span className="mr-auto">{title}</span>
          <Keys keys={keys} />
        </p>
        <p className="mt-0.5 text-muted-foreground">{children}</p>
      </div>
      {foot && (
        <p className="flex justify-between border-t border-border px-3 py-2">
          <span className="text-muted-foreground">{foot[0]}</span>
          <span className="font-medium">{foot[1]}</span>
        </p>
      )}
    </div>
  )
}

const quiet = "rounded-lg bg-muted px-2.5 py-1.5 font-medium outline-none transition-[scale] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-ring"
const loud = "flex items-center justify-center gap-1.5 rounded-lg bg-foreground px-2.5 py-1.5 font-medium text-background outline-none transition-[scale] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"

/** A question answered on the spot. With a list it says what the answer is about. */
export function TooltipAsk({ icon, title, list, yes, no = "Not now", onAnswer }: { icon?: ReactNode; title: ReactNode; list?: { icon?: ReactNode; label: ReactNode }[]; yes: ReactNode; no?: ReactNode; onAnswer?: (yes: boolean) => void }) {
  const buttons = (
    <>
      <button type="button" className={quiet} onClick={() => onAnswer?.(false)}>
        {no}
      </button>
      <button type="button" className={loud} onClick={() => onAnswer?.(true)}>
        {yes}
        {!list && <CornerDownLeft aria-hidden className="size-3 opacity-60" />}
      </button>
    </>
  )
  if (!list)
    return (
      <div className="flex items-center gap-1.5 p-1.5 pl-3 [&>svg]:size-3.5 [&>svg]:text-muted-foreground">
        {icon}
        <span className="mr-2 font-medium">{title}</span>
        {buttons}
      </div>
    )
  return (
    <div className="w-60 p-1.5">
      <p className="px-1.5 pt-1 pb-2 font-medium">{title}</p>
      <ul className="overflow-hidden rounded-lg bg-muted/60">
        {list.map((row, i) => (
          <li key={i} className="flex items-center gap-2 border-t border-background px-2 py-1.5 first:border-t-0 [&_svg]:size-3.5 [&_svg]:text-muted-foreground">
            {row.icon}
            {row.label}
          </li>
        ))}
      </ul>
      <div className="mt-1.5 grid grid-cols-2 gap-1.5">{buttons}</div>
    </div>
  )
}

/** Settings you can change without leaving the page. */
export function TooltipSwitches({ icon, title, options }: { icon?: ReactNode; title: ReactNode; options: { label: string; on?: boolean; onChange?: (on: boolean) => void }[] }) {
  const [on, setOn] = useState(() => options.map((o) => !!o.on))
  return (
    <div className="w-56 divide-y divide-border">
      <p className="flex items-center gap-2 px-3 py-2.5 font-medium [&_svg]:size-3.5" style={{ color: "inherit" }}>
        {icon}
        {title}
      </p>
      {options.map((option, i) => (
        <button
          key={option.label}
          type="button"
          role="switch"
          aria-checked={on[i]}
          onClick={() => {
            setOn((all) => all.map((v, k) => (k === i ? !v : v)))
            option.onChange?.(!on[i])
          }}
          className="flex w-full items-center justify-between px-3 py-2 text-left outline-none focus-visible:bg-muted"
        >
          {option.label}
          <span className="flex h-[18px] w-[30px] items-center rounded-full p-0.5 transition-colors duration-200" style={{ background: on[i] ? "var(--tooltip-accent)" : "color-mix(in srgb, currentColor 22%, transparent)" }}>
            <motion.span className="size-3.5 rounded-full bg-white shadow-sm" initial={false} animate={{ x: on[i] ? 12 : 0 }} transition={{ type: "spring", bounce: 0.2, duration: 0.3 }} />
          </span>
        </button>
      ))}
    </div>
  )
}

const TICKS = 61

/** Half a dial of ticks. Move over it to read any point; the marked ticks are what this action adds. */
export function TooltipGauge({ value, max, add, caption, foot, format = (v) => `$${v.toFixed(0)}` }: { value: number; max: number; add: number; caption: ReactNode; foot?: [name: ReactNode, value: ReactNode]; format?: (value: number) => string }) {
  const [look, setLook] = useState<number | null>(null)
  const at = look ?? value
  return (
    <div className="w-60">
      <div className="relative px-3 pt-3 pb-2.5">
        <svg
          viewBox="-104 -104 208 108"
          role="img"
          aria-label={`${format(value)} of ${format(max)}`}
          className="block w-full touch-none"
          onPointerMove={(e) => {
            const box = e.currentTarget.getBoundingClientRect()
            const x = e.clientX - box.left - box.width / 2
            const y = box.top + (box.height * 104) / 108 - e.clientY
            setLook(Math.max(0, Math.min(1, 1 - Math.atan2(Math.max(0, y), x) / Math.PI)) * max)
          }}
          onPointerLeave={() => setLook(null)}
        >
          {Array.from({ length: TICKS }, (_, i) => {
            const t = i / (TICKS - 1)
            const here = t * max
            const adds = here > value && here <= value + add
            const lit = here <= at
            // The trail brightens towards the point you look at.
            const glow = lit ? 0.3 + 0.7 * Math.max(0, 1 - ((at - here) / max) * 1.4) : adds ? 0.5 : 0.18
            return <line key={i} x1={-100} x2={-84} y1={0} y2={0} transform={`rotate(${t * 180})`} strokeWidth={1.7} strokeLinecap="round" stroke={adds ? "var(--tooltip-accent)" : "currentColor"} style={{ opacity: glow, transition: "opacity 160ms" }} />
          })}
        </svg>
        <p className="absolute inset-x-0 bottom-2 text-center">
          <span className="block text-[26px] leading-7 font-semibold tracking-tight tabular-nums">{format(at)}</span>
          <span className="text-muted-foreground">{caption}</span>
        </p>
      </div>
      {foot && (
        <p className="flex items-center justify-between border-t border-border px-3 py-2">
          <span className="text-muted-foreground">{foot[0]}</span>
          <span className="flex items-center gap-1.5 font-medium tabular-nums">
            <svg aria-hidden width={11} height={10} stroke="var(--tooltip-accent)" strokeWidth={1.5} strokeLinecap="round">
              <path d="M1 1v8M4 1v8M7 1v8M10 1v8" />
            </svg>
            {foot[1]}
          </span>
        </p>
      )}
    </div>
  )
}

/** A price that is still a guess. Move over the curve to see how likely each price is. */
export function TooltipRange({ title, note, low, high, format = (v) => `$${v.toFixed(2)}` }: { title: ReactNode; note?: ReactNode; low: number; high: number; format?: (value: number) => string }) {
  const [look, setLook] = useState<number | null>(null)
  const bars = 57
  const mid = (low + high) / 2
  const spread = (high - low) / 2
  const from = mid - spread * 3.2
  const to = mid + spread * 3.2
  const at = look === null ? null : from + look * (to - from)
  const likely = at === null ? 0 : Math.max(1, Math.min(99, Math.round(100 / (1 + Math.exp((-1.7 * (at - mid)) / spread)))))
  return (
    <div className="w-60 px-3 pt-2.5 pb-2">
      <p className="flex justify-between text-muted-foreground">
        <span>{title}</span>
        <span>{note}</span>
      </p>
      <p className="text-[22px] leading-8 font-semibold tracking-tight tabular-nums">
        {format(low)}–{format(high)}
      </p>
      <div
        className="relative mt-1 h-[68px] touch-none"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect()
          setLook(Math.max(0, Math.min(1, (e.clientX - box.left) / box.width)))
        }}
        onPointerLeave={() => setLook(null)}
      >
        <div aria-hidden className="absolute inset-x-0 bottom-5 flex h-8 items-end justify-between">
          {Array.from({ length: bars }, (_, i) => {
            const t = i / (bars - 1)
            const v = from + t * (to - from)
            const inside = look === null ? v >= low && v <= high : t <= look
            return <span key={i} className="w-[2px] rounded-full transition-colors duration-150" style={{ height: `${8 + 92 * Math.exp(-(((v - mid) / spread) ** 2) / 1.6)}%`, background: inside ? "var(--tooltip-accent)" : "color-mix(in srgb, currentColor 24%, transparent)" }} />
          })}
        </div>
        {[low, high].map((v) => (
          <span key={v} className="absolute bottom-0 -translate-x-1/2 text-[11px] text-muted-foreground tabular-nums" style={{ left: `${((v - from) / (to - from)) * 100}%` }}>
            {format(v)}
          </span>
        ))}
        {look !== null && at !== null && (
          <>
            <span aria-hidden className="absolute top-4 bottom-5 w-px bg-foreground" style={{ left: `${look * 100}%` }} />
            <span className="absolute top-0 text-[11px] leading-4 whitespace-nowrap tabular-nums" style={{ left: `${look * 100}%`, transform: `translateX(${-look * 100}%)` }}>
              <span className="text-muted-foreground">Under {format(at)}</span> <b className="font-semibold">{likely}% likely</b>
            </span>
          </>
        )}
      </div>
    </div>
  )
}

/** Marks out of a few, one row each. */
export function TooltipRating({ title, children, rows, of = 4 }: { title: ReactNode; children?: ReactNode; rows: [name: string, marks: number][]; of?: number }) {
  return (
    <div className="w-56">
      <div className="px-3 py-2.5">
        <p className="font-medium">{title}</p>
        <p className="text-muted-foreground">{children}</p>
      </div>
      <dl className="space-y-1 border-t border-border px-3 py-2.5">
        {rows.map(([name, marks]) => (
          <div key={name} className="flex items-center justify-between">
            <dt className="text-muted-foreground">{name}</dt>
            <dd aria-label={`${marks} of ${of}`} className="flex gap-1">
              {Array.from({ length: of }, (_, i) => (
                <motion.span key={i} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.12 + i * 0.05, duration: 0.25 }} className="h-[2px] w-4 origin-left rounded-full bg-current" style={{ opacity: i < marks ? 1 : 0.2 }} />
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function Spinner() {
  return (
    <svg aria-hidden viewBox="-8 -8 16 16" className="size-4 [animation:spin_1s_steps(8)_infinite] motion-reduce:[animation:none]" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
      {Array.from({ length: 8 }, (_, i) => (
        <line key={i} y1={-6.5} y2={-3.6} transform={`rotate(${i * 45})`} opacity={0.15 + (i / 7) * 0.85} />
      ))}
    </svg>
  )
}

/** What is done, what is running and what is next. `at` is the running step. */
export function TooltipSteps({ steps, at, note, stop = "Stop", onStop }: { steps: string[]; at: number; note?: ReactNode; stop?: ReactNode; onStop?: () => void }) {
  return (
    <div className="w-56">
      <ol className="space-y-1.5 px-3 py-2.5">
        {steps.map((step, i) => (
          <li key={step} aria-current={i === at ? "step" : undefined} className={cn("flex items-center gap-2 transition-colors duration-300", i !== at && "text-muted-foreground")}>
            <span className="grid size-4 place-items-center">
              {i < at ? (
                <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring", bounce: 0.35, duration: 0.4 }} className="grid size-4 place-items-center rounded-full" style={{ background: "var(--tooltip-accent)" }}>
                  <Check aria-label="Done" className="size-2.5 text-white" strokeWidth={4} />
                </motion.span>
              ) : i === at ? (
                <Spinner />
              ) : (
                <span className="size-3.5 rounded-full border border-current opacity-50" />
              )}
            </span>
            {step}
          </li>
        ))}
      </ol>
      <p className="flex items-center justify-between border-t border-border py-1.5 pr-1.5 pl-3">
        <span className="text-muted-foreground">{note}</span>
        <button type="button" className={cn(quiet, "py-1")} onClick={onStop}>
          {stop}
        </button>
      </p>
    </div>
  )
}

/** A count that fills a line of ticks. */
export function TooltipProgress({ title, value, max, cancel = "Cancel", onCancel }: { title: ReactNode; value: number; max: number; cancel?: ReactNode; onCancel?: () => void }) {
  const ticks = 44
  return (
    <div className="w-60 pt-1.5 pr-1.5 pb-2.5 pl-3">
      <p className="flex items-center gap-2">
        <Spinner />
        <span className="mr-auto font-medium">{title}</span>
        <button type="button" className={cn(quiet, "py-1")} onClick={onCancel}>
          {cancel}
        </button>
      </p>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} className="mt-2 flex items-center gap-3 pr-1.5">
        <span className="flex h-2 flex-1 justify-between">
          {Array.from({ length: ticks }, (_, i) => (
            <span key={i} className="w-[2px] rounded-full bg-current transition-opacity duration-200" style={{ opacity: i / ticks < value / max ? 0.95 : 0.2 }} />
          ))}
        </span>
        <span className="w-5 text-right font-medium tabular-nums">{value}</span>
      </div>
    </div>
  )
}
