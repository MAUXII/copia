"use client"

// Rebuilt from the Mega Navigation of Osmo (https://www.osmo.supply/resource/mega-navigation-directional-hover).

import { ChevronDown } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type MegaMenuLink = { label: string; description?: string; href?: string }

export type MegaMenuColumn = {
  title?: string
  links?: MegaMenuLink[]
  /** Anything else, such as a card with a photo. */
  content?: ReactNode
  /** Tints the column with the accent. */
  tinted?: boolean
}

export type MegaMenuItem = {
  label: string
  href?: string
  /** Leave out for a plain link. */
  columns?: MegaMenuColumn[]
}

export type MegaMenuProps = {
  logo: ReactNode
  items: MegaMenuItem[]
  /** Buttons on the right. */
  actions?: ReactNode
  /** Open item, by its index. -1 is closed. Leave unset to let the menu keep its own. */
  open?: number
  onOpenChange?: (index: number) => void
  /** Tint of the marked columns, the pill behind a link and the focus ring. */
  accentColor?: string
  /** What dims the page while the menu is open. */
  veilColor?: string
  className?: string
}

const SPRING = { type: "spring", bounce: 0, duration: 0.5 } as const
const OUT = [0.22, 1, 0.36, 1] as const

/** One panel for the whole menu: it changes height, and its content slides in from the side you come from. */
export function MegaMenu({ logo, items, actions, open: controlled, onOpenChange, accentColor = "#5b2df5", veilColor = "#0b0b12", className }: MegaMenuProps) {
  const [own, setOwn] = useState(-1)
  const open = controlled ?? own
  const [way, setWay] = useState(0)
  const [height, setHeight] = useState(0)
  const [pill, setPill] = useState<string | null>(null)
  const calm = useReducedMotion()
  const id = useId()
  const root = useRef<HTMLElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const timer = useRef(0)
  const aim = useRef({ x: 0, y: 0, down: 0 })
  const opened = useRef(open)

  const set = useCallback((next: number) => {
    clearTimeout(timer.current)
    const now = opened.current
    if (next === now) return
    setWay(now < 0 || next < 0 ? 0 : Math.sign(next - now))
    setPill(null)
    if (controlled === undefined) setOwn(next)
    onOpenChange?.(next)
  }, [controlled, onOpenChange])

  // A controlled menu learns its direction here.
  if (controlled !== undefined && controlled !== own) {
    setWay(own < 0 || controlled < 0 ? 0 : Math.sign(controlled - own))
    setOwn(controlled)
  }

  useEffect(() => {
    opened.current = open
  }, [open])

  useLayoutEffect(() => {
    const el = content.current
    if (!el || open < 0) return
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [open])

  useEffect(() => {
    if (open < 0) return
    const away = (e: Event) => {
      if (!root.current?.contains(e.target as Node)) set(-1)
    }
    window.addEventListener("pointerdown", away)
    return () => window.removeEventListener("pointerdown", away)
  }, [open, set])

  useEffect(() => () => clearTimeout(timer.current), [])

  /** Waits when the pointer is on its way down to the panel, so crossing a neighbour does not switch. */
  const point = (event: PointerEvent, i: number) => {
    if (event.pointerType !== "mouse") return
    clearTimeout(timer.current)
    const next = items[i].columns ? i : -1
    const falling = open >= 0 && performance.now() - aim.current.down < 90
    timer.current = window.setTimeout(() => set(next), falling ? 220 : open < 0 ? 60 : 0)
  }

  const track = (event: PointerEvent) => {
    const { x, y } = aim.current
    if (event.clientY - y > Math.abs(event.clientX - x) * 0.6 && event.clientY > y) aim.current.down = performance.now()
    aim.current.x = event.clientX
    aim.current.y = event.clientY
  }

  const keys = (event: KeyboardEvent) => {
    const triggers = [...(root.current?.querySelectorAll<HTMLElement>("[data-trigger]") ?? [])]
    const at = triggers.indexOf(document.activeElement as HTMLElement)
    if (event.key === "Escape" && open >= 0) {
      triggers[open]?.focus()
      set(-1)
    }
    if (at < 0) return
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault()
      const next = (at + (event.key === "ArrowRight" ? 1 : triggers.length - 1)) % triggers.length
      triggers[next].focus()
      if (open >= 0) set(items[next].columns ? next : -1)
    }
    if (event.key === "ArrowDown" && items[at].columns) {
      event.preventDefault()
      set(at)
      // The panel needs a frame to hold the new links.
      requestAnimationFrame(() => requestAnimationFrame(() => content.current?.querySelector<HTMLElement>("a,button")?.focus()))
    }
  }

  const columns = open >= 0 ? items[open].columns : undefined

  return (
    <nav
      ref={root}
      aria-label="Main"
      onKeyDown={keys}
      onPointerMove={track}
      onPointerLeave={(e) => {
        if (e.pointerType !== "mouse") return
        clearTimeout(timer.current)
        timer.current = window.setTimeout(() => set(-1), 180)
      }}
      onPointerEnter={() => clearTimeout(timer.current)}
      onBlur={(e) => {
        if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) set(-1)
      }}
      className={cn("@container relative z-50 w-full text-foreground", className)}
      style={{ "--accent-ink": accentColor } as React.CSSProperties}
    >
      {/* A shadow with no end dims the page without covering the menu or asking for a portal. */}
      <motion.span aria-hidden className="pointer-events-none absolute inset-0 rounded-md" initial={false} animate={{ opacity: open >= 0 ? 0.42 : 0 }} transition={{ duration: 0.35 }} style={{ boxShadow: `0 0 0 200vmax ${veilColor}` }} />

      <div className="relative overflow-hidden rounded-md bg-background">
        <div className="flex h-11 items-center gap-1 px-3 @3xl:h-16 @3xl:px-6">
          <div className="mr-1 @3xl:mr-7">{logo}</div>
          <ul className="flex items-center">
            {items.map((item, i) => (
              <li key={item.label} onPointerEnter={(e) => point(e, i)}>
                {item.columns ? (
                  <button type="button" data-trigger="" aria-expanded={open === i} aria-controls={`${id}-panel`} onClick={(e) => (e.detail && open === i && matchMedia("(hover: hover)").matches ? undefined : set(open === i ? -1 : i))} className={trigger}>
                    {item.label}
                    <ChevronDown aria-hidden className={cn("size-[1em] opacity-60 transition-transform duration-300", open === i && "rotate-180")} />
                  </button>
                ) : (
                  <a data-trigger="" href={item.href ?? "#"} className={trigger}>
                    {item.label}
                  </a>
                )}
              </li>
            ))}
          </ul>
          <div className="ml-auto hidden shrink-0 items-center gap-1.5 @[27rem]:flex @3xl:gap-2.5">{actions}</div>
        </div>

        <motion.div id={`${id}-panel`} className="relative" initial={false} animate={{ height: columns ? height : 0 }} transition={calm ? { duration: 0 } : SPRING}>
          <span aria-hidden className="absolute inset-x-0 top-0 h-px bg-border" />
          <AnimatePresence initial={false} custom={way}>
            {columns && (
              <motion.div
                key={open}
                ref={content}
                custom={way}
                variants={{
                  in: {},
                  show: { transition: { staggerChildren: calm ? 0 : 0.022, delayChildren: calm || way ? 0 : 0.08 } },
                  out: (to: number) => ({ opacity: 0, x: calm ? 0 : to * -36, transition: { duration: 0.2, ease: "easeOut" } }),
                }}
                initial="in"
                animate="show"
                exit="out"
                className="absolute inset-x-0 top-0 grid grid-cols-2 @[27rem]:grid-flow-col @[27rem]:auto-cols-fr @[27rem]:grid-cols-none"
              >
                {columns.map((column, c) => (
                  <div key={c} className="relative border-l border-border px-3 pt-4 pb-5 first:border-l-0 @3xl:px-6 @3xl:pt-7 @3xl:pb-9">
                    {column.tinted && <motion.span aria-hidden className="absolute inset-0 opacity-[0.09]" style={{ background: accentColor }} />}
                    {column.title && (
                      <motion.p custom={way} variants={slide(!!calm)} className="relative mb-2.5 font-mono text-[8px] tracking-wide text-muted-foreground uppercase @3xl:mb-5 @3xl:text-[11px]">
                        {column.title}
                      </motion.p>
                    )}
                    {column.links && (
                      <ul className="relative -mx-2 @3xl:-mx-3">
                        {column.links.map((link) => {
                          const key = `${c}-${link.label}`
                          return (
                            <motion.li key={link.label} custom={way} variants={slide(!!calm)}>
                              <a href={link.href ?? "#"} onPointerEnter={() => setPill(key)} onFocus={() => setPill(key)} onPointerLeave={() => setPill(null)} className="relative block rounded-md px-2 py-1 outline-none focus-visible:outline-2 focus-visible:outline-[var(--accent-ink)] @3xl:px-3 @3xl:py-2">
                                {pill === key && <motion.span layoutId={calm ? undefined : `${id}-pill`} aria-hidden className="absolute inset-0 rounded-md" style={{ background: `color-mix(in srgb, ${accentColor} 12%, transparent)` }} transition={{ type: "spring", bounce: 0.15, duration: 0.35 }} />}
                                <span className="relative block text-[11px] leading-4 font-medium @3xl:text-[15px] @3xl:leading-5">{link.label}</span>
                                {link.description && <span className="relative block text-[9px] leading-3 text-muted-foreground @3xl:text-[13px] @3xl:leading-[1.35]">{link.description}</span>}
                              </a>
                            </motion.li>
                          )
                        })}
                      </ul>
                    )}
                    {column.content && (
                      <motion.div custom={way} variants={slide(!!calm)} className="relative">
                        {column.content}
                      </motion.div>
                    )}
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </div>
    </nav>
  )
}

const trigger = "flex items-center gap-1 rounded-md px-2 py-1.5 text-[11px] font-medium outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-ink)] @3xl:px-3 @3xl:text-[15px]"

const slide = (calm: boolean) => ({
  in: (way: number) => ({ opacity: 0, x: calm ? 0 : way * 44, y: calm || way ? 0 : 8 }),
  show: { opacity: 1, x: 0, y: 0, transition: { duration: calm ? 0.15 : 0.5, ease: OUT } },
})
