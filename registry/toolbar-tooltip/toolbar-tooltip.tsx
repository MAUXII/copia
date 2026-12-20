"use client"

import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ToolbarItem = {
  /** Identifies the item for `value` when the toolbar is selectable. Defaults to the label. */
  value?: string
  /** Accessible name and tooltip text. */
  label: string
  icon: React.ReactNode
  /** Keys shown in the tooltip, e.g. ["⌘", "K"]. */
  shortcut?: string[]
  onClick?: () => void
}

export type ToolbarTooltipProps = {
  items: ToolbarItem[]
  /** Delay before the first tooltip appears (ms). Once one is open, others appear instantly. */
  delay?: number
  /** Show the tooltip above or below the toolbar. */
  side?: "top" | "bottom"
  /** "dark" matches the toolbar; "light" is a white bubble with a nose, like a design tool. */
  tooltipVariant?: "dark" | "light"
  /** Button size. */
  size?: "md" | "lg"
  /** Make the buttons a tool picker: one stays selected, and its pill slides to the next pick. */
  selectable?: boolean
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  className?: string
}

const SLIDE = { type: "spring", bounce: 0.15, duration: 0.35 } as const
const NONE = { duration: 0 } as const

type Spot = { x: number; w: number }

/**
 * A floating toolbar with one shared tooltip that glides between buttons and
 * resizes to fit each label. Everything moves with x and width measured inside
 * the toolbar (no layout animation), so it stays right when a parent is scaled.
 */
export function ToolbarTooltip({
  items,
  delay = 350,
  side = "top",
  tooltipVariant = "dark",
  size = "md",
  selectable = false,
  value: valueProp,
  defaultValue,
  onValueChange,
  className,
}: ToolbarTooltipProps) {
  const reduce = useReducedMotion()
  const keyOf = (it: ToolbarItem) => it.value ?? it.label
  const [own, setOwn] = useState(defaultValue ?? (items[0] ? keyOf(items[0]) : ""))
  const selected = selectable ? (valueProp ?? own) : undefined
  const selectedIndex = items.findIndex((it) => keyOf(it) === selected)

  const [active, setActive] = useState<number | null>(null)
  // Where the hover pill and tooltip sit; `snap` places them without sliding (first open).
  const [hover, setHover] = useState<Spot & { snap: boolean }>({ x: 0, w: 0, snap: true })
  const [pick, setPick] = useState<Spot | null>(null)
  const [widths, setWidths] = useState<number[]>([])
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const warm = useRef(false)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  const measures = useRef<(HTMLSpanElement | null)[]>([])
  // Roving tabindex: the toolbar is one tab stop; arrow keys move between buttons.
  const [focusIndex, setFocusIndex] = useState(0)

  useEffect(() => () => clearTimeout(timer.current), [])

  // Tooltip width for every item, measured once from hidden copies.
  useLayoutEffect(() => {
    setWidths(measures.current.slice(0, items.length).map((el) => el?.offsetWidth ?? 0))
  }, [items, size])

  // The selected tool's pill.
  useLayoutEffect(() => {
    const el = buttons.current[selectedIndex]
    setPick(el ? { x: el.offsetLeft, w: el.offsetWidth } : null)
  }, [selectedIndex, size, items.length])

  const select = (it: ToolbarItem) => {
    if (!selectable) return
    if (valueProp === undefined) setOwn(keyOf(it))
    onValueChange?.(keyOf(it))
  }

  const show = (index: number, el: HTMLElement) => {
    clearTimeout(timer.current)
    const open = () => {
      setHover({ x: el.offsetLeft, w: el.offsetWidth, snap: !warm.current })
      setActive(index)
      warm.current = true
    }
    if (warm.current) open()
    else timer.current = setTimeout(open, delay)
  }
  const hide = () => {
    clearTimeout(timer.current)
    setActive(null)
    // Stay "warm" briefly so moving back in does not wait for the delay again.
    timer.current = setTimeout(() => (warm.current = false), 300)
  }

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") return hide()
    const moves: Record<string, number> = { ArrowRight: focusIndex + 1, ArrowLeft: focusIndex - 1, Home: 0, End: items.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = (moves[event.key] + items.length) % items.length
    setFocusIndex(next)
    buttons.current[next]?.focus()
  }

  const item = active === null ? null : items[active]
  const slide = (snap: boolean) => (reduce || snap ? NONE : SLIDE)
  const light = tooltipVariant === "light"
  const lg = size === "lg"

  const content = (it: ToolbarItem) => (
    <>
      {it.label}
      {it.shortcut?.map((key, k) => (
        <kbd
          key={k}
          className={cn(
            "grid place-items-center rounded font-sans",
            lg ? "h-6 min-w-6 px-1.5 text-xs" : "h-5 min-w-5 px-1 text-[10px]",
            light ? "bg-neutral-900/10 text-neutral-600" : "bg-foreground/10 text-muted-foreground",
          )}
        >
          {key}
        </kbd>
      ))}
    </>
  )
  const padFor = (it: ToolbarItem) =>
    cn("flex items-center gap-1.5 whitespace-nowrap", lg ? "text-sm" : "text-xs", it.shortcut ? (lg ? "pr-1 pl-3" : "pr-1 pl-2.5") : lg ? "px-3" : "px-2.5")

  return (
    <div
      role="toolbar"
      aria-orientation="horizontal"
      onPointerLeave={hide}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) hide()
      }}
      onKeyDown={onKeyDown}
      className={cn(
        "relative inline-flex items-center gap-0.5 rounded-full bg-popover p-1 text-muted-foreground shadow-lg ring-1 ring-border",
        className,
      )}
    >
      {/* The selected tool: a pill that slides to the next pick. */}
      {pick && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-foreground/15"
          initial={false}
          animate={{ x: pick.x, width: pick.w }}
          transition={reduce ? NONE : SLIDE}
        />
      )}
      {/* One hover pill for the whole toolbar, sliding between buttons. */}
      <motion.span
        aria-hidden
        className="pointer-events-none absolute top-1 bottom-1 left-0 rounded-full bg-foreground/10"
        initial={false}
        animate={{ x: hover.x, width: hover.w, opacity: active === null ? 0 : 1 }}
        transition={{ x: slide(hover.snap), width: slide(hover.snap), opacity: { duration: 0.15 } }}
      />

      {items.map((it, i) => (
        <button
          key={keyOf(it)}
          ref={(el) => {
            buttons.current[i] = el
          }}
          type="button"
          tabIndex={i === focusIndex ? 0 : -1}
          aria-label={it.label}
          aria-keyshortcuts={it.shortcut?.join("+")}
          aria-pressed={selectable ? selected === keyOf(it) : undefined}
          onClick={() => {
            select(it)
            it.onClick?.()
          }}
          onPointerEnter={(e) => show(i, e.currentTarget)}
          onFocus={(e) => {
            setFocusIndex(i)
            show(i, e.currentTarget)
          }}
          className={cn(
            "relative grid place-items-center rounded-full transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            lg ? "size-10 [&_svg]:size-5" : "size-8 [&_svg]:size-4",
            (active === i || selected === keyOf(it)) && "text-foreground",
          )}
        >
          {it.icon}
        </button>
      ))}

      {/* Hidden copies, to know how wide the tooltip is for each item. */}
      <div aria-hidden className="pointer-events-none invisible absolute top-0 left-0 h-0 overflow-hidden">
        {items.map((it, i) => (
          <span
            key={keyOf(it)}
            ref={(el) => {
              measures.current[i] = el
            }}
            className={cn(padFor(it), "absolute w-max", light && "font-medium")}
          >
            {content(it)}
          </span>
        ))}
      </div>

      <AnimatePresence>
        {item && (
          <motion.div
            role="tooltip"
            initial={{ opacity: 0, x: hover.x + hover.w / 2, y: side === "top" ? 4 : -4, scale: 0.96 }}
            animate={{ opacity: 1, x: hover.x + hover.w / 2, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
            transition={{ ...(reduce ? NONE : SLIDE), x: slide(hover.snap) }}
            className={cn("pointer-events-none absolute left-0 z-10", side === "top" ? "bottom-full mb-2" : "top-full mt-2")}
          >
            {light && (
              <span
                aria-hidden
                className={cn(
                  "absolute left-0 size-2.5 -translate-x-1/2 rotate-45 rounded-[2px] bg-white",
                  side === "top" ? "-bottom-1" : "-top-1",
                )}
              />
            )}
            <motion.div
              initial={false}
              animate={{ width: widths[active!] || "auto" }}
              transition={slide(hover.snap)}
              className={cn(
                "relative -translate-x-1/2 overflow-hidden rounded-lg",
                lg ? "h-8" : "h-7",
                light ? "bg-white font-medium text-neutral-900 shadow-md ring-1 ring-black/5" : "bg-popover text-popover-foreground ring-1 ring-border",
              )}
            >
              <AnimatePresence initial={false}>
                <motion.span
                  key={keyOf(item)}
                  initial={{ opacity: 0, filter: "blur(2px)" }}
                  animate={{ opacity: 1, filter: "blur(0px)" }}
                  exit={{ opacity: 0, filter: "blur(2px)" }}
                  transition={{ duration: 0.15 }}
                  className={cn(padFor(item), "absolute inset-y-0 left-1/2 -translate-x-1/2")}
                >
                  {content(item)}
                </motion.span>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
