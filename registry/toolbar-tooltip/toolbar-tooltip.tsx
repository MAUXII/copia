"use client"

import { useEffect, useId, useRef, useState } from "react"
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
  /** Make the buttons a tool picker: one stays selected (bright icon). */
  selectable?: boolean
  value?: string
  defaultValue?: string
  onValueChange?: (value: string) => void
  className?: string
}

const SLIDE = { type: "spring", bounce: 0.15, duration: 0.35 } as const

/** A floating toolbar with one shared tooltip that glides between buttons. */
export function ToolbarTooltip({
  items,
  delay = 350,
  side = "top",
  tooltipVariant = "dark",
  selectable = false,
  value: valueProp,
  defaultValue,
  onValueChange,
  className,
}: ToolbarTooltipProps) {
  const [active, setActive] = useState<number | null>(null)
  const keyOf = (it: ToolbarItem) => it.value ?? it.label
  const [own, setOwn] = useState(defaultValue ?? (items[0] ? keyOf(items[0]) : ""))
  const selected = selectable ? (valueProp ?? own) : undefined
  const select = (it: ToolbarItem) => {
    if (!selectable) return
    if (valueProp === undefined) setOwn(keyOf(it))
    onValueChange?.(keyOf(it))
  }
  const [center, setCenter] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const warm = useRef(false)
  const buttons = useRef<(HTMLButtonElement | null)[]>([])
  // Roving tabindex: the toolbar is one tab stop; arrow keys move between buttons.
  const [focusIndex, setFocusIndex] = useState(0)
  const reduceMotion = useReducedMotion()
  const id = useId()

  useEffect(() => () => clearTimeout(timer.current), [])

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Escape") return hide()
    const moves: Record<string, number> = { ArrowRight: focusIndex + 1, ArrowLeft: focusIndex - 1, Home: 0, End: items.length - 1 }
    if (!(event.key in moves)) return
    event.preventDefault()
    const next = (moves[event.key] + items.length) % items.length
    setFocusIndex(next)
    buttons.current[next]?.focus()
  }

  const show = (index: number, el: HTMLElement) => {
    clearTimeout(timer.current)
    const open = () => {
      setCenter(el.offsetLeft + el.offsetWidth / 2)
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

  const item = active === null ? null : items[active]

  return (
    <div role="toolbar" aria-orientation="horizontal" onPointerLeave={hide} onBlur={hide} onKeyDown={onKeyDown} className={cn("relative inline-flex items-center gap-0.5 rounded-full bg-neutral-950 p-1 text-neutral-400 shadow-lg ring-1 ring-white/10", className)}>
      {items.map((it, i) => (
        <button
          key={it.label}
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
            "relative grid size-8 place-items-center rounded-full transition-colors outline-none hover:text-white focus-visible:ring-2 focus-visible:ring-white/40 [&_svg]:relative [&_svg]:size-4",
            (active === i || selected === keyOf(it)) && "text-white",
          )}
        >
          {/* One hover pill slides between buttons instead of each lighting on its own. */}
          {active === i && (
            <motion.span
              layoutId={`${id}-pill`}
              className="absolute inset-0 rounded-full bg-white/10"
              transition={reduceMotion ? { duration: 0 } : SLIDE}
            />
          )}
          {it.icon}
        </button>
      ))}

      <AnimatePresence>
        {item && (
          <motion.div
            role="tooltip"
            initial={{ opacity: 0, x: center, y: side === "top" ? 4 : -4, scale: 0.96 }}
            animate={{ opacity: 1, x: center, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.12 } }}
            transition={reduceMotion ? { duration: 0 } : SLIDE}
            className={cn("pointer-events-none absolute left-0", side === "top" ? "bottom-full mb-2" : "top-full mt-2")}
          >
            <motion.div
              layout={!reduceMotion}
              transition={SLIDE}
              className={cn(
                "relative flex -translate-x-1/2 items-center gap-1.5 rounded-lg py-1 pr-1 pl-2.5 text-xs whitespace-nowrap",
                tooltipVariant === "light" ? "bg-white font-medium text-neutral-900 shadow-md" : "bg-neutral-950 text-white ring-1 ring-white/10",
              )}
            >
              {tooltipVariant === "light" && (
                <span aria-hidden className={cn("absolute left-1/2 size-2 -translate-x-1/2 rotate-45 rounded-[2px] bg-white", side === "top" ? "-bottom-1" : "-top-1")} />
              )}
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.span key={item.label} initial={{ opacity: 0, filter: "blur(2px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(2px)" }} transition={{ duration: 0.15 }} className="flex items-center gap-1.5">
                  {item.label}
                  {item.shortcut?.map((key) => (
                    <kbd
                      key={key}
                      className={cn(
                        "grid h-5 min-w-5 place-items-center rounded px-1 font-sans text-[10px]",
                        tooltipVariant === "light" ? "bg-neutral-900/10 text-neutral-600" : "bg-white/10 text-neutral-300",
                      )}
                    >
                      {key}
                    </kbd>
                  ))}
                  {!item.shortcut && <span className="w-1" />}
                </motion.span>
              </AnimatePresence>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
