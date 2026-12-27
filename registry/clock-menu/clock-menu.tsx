"use client"

import { Moon, Sun } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type ClockMenuLink = { label: string; href?: string; icon?: ReactNode }
export type ClockMenuGroup = { title: string; links: ClockMenuLink[]; /** Large words, small words or a row of icons. */ look?: "large" | "small" | "icons" }

export type ClockMenuProps = {
  groups: ClockMenuGroup[]
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** Adds the button for light and dark. */
  dark?: boolean
  onDarkChange?: (dark: boolean) => void
  /** Colour of the word under the pointer. */
  color?: string
  /** Shows the time of a place, for example "Asia/Tokyo". */
  timeZone?: string
  /** Rolls the word at this place, as "0-1": group and link. */
  pointed?: string | null
  onSelect?: (link: ClockMenuLink) => void
  className?: string
}

const SPRING = { type: "spring", stiffness: 340, damping: 32 } as const

/** Letters that roll up, one after the other, and come back in colour. */
function Roll({ text, on }: { text: string; on: boolean }) {
  return (
    <span className="relative block overflow-hidden leading-[1.3]">
      <span className="sr-only">{text}</span>
      {[0, 1].map((row) => (
        <span key={row} aria-hidden className={cn("block whitespace-pre", row && "absolute inset-x-0 top-full text-(--hot)")}>
          {[...text].map((c, i) => (
            <span key={i} data-on={on || undefined} className="inline-block whitespace-pre transition-transform duration-300 ease-[cubic-bezier(0.6,0,0.1,1)] group-hover:translate-y-(--to) group-focus-visible:translate-y-(--to) data-on:translate-y-(--to) motion-reduce:transition-none" style={{ transitionDelay: `${i * 11}ms`, "--to": "-100%" } as React.CSSProperties}>{c}</span>
          ))}
        </span>
      ))}
    </span>
  )
}

/** A small bar with a menu and the time. Press it: the bar gets wider, a page grows out from under it, and the bar stays as its head. */
export function ClockMenu({ groups, open, onOpenChange, dark, onDarkChange, color = "#e5432d", timeZone, pointed, onSelect, className }: ClockMenuProps) {
  const [own, setOwn] = useState(false)
  const [time, setTime] = useState("")
  const root = useRef<HTMLElement>(null)
  const id = useId()
  const calm = useReducedMotion()
  const on = open ?? own
  const spring = calm ? { duration: 0 } : SPRING
  const set = (next: boolean) => {
    setOwn(next)
    onOpenChange?.(next)
  }
  const close = useRef(set)
  useEffect(() => {
    close.current = set
  })
  useEffect(() => {
    const tick = () => setTime(new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone }).format(new Date()))
    const first = setTimeout(tick)
    const timer = setInterval(tick, 1000)
    return () => {
      clearTimeout(first)
      clearInterval(timer)
    }
  }, [timeZone])
  useEffect(() => {
    if (!on) return
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && close.current(false)
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return
      close.current(false)
      root.current?.querySelector<HTMLElement>("[aria-expanded]")?.focus()
    }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", key)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", key)
    }
  }, [on])

  let order = 0
  return (
    <motion.nav ref={root} aria-label="Main" initial={false} animate={{ width: on ? 320 : 248, padding: on ? 6 : 0 }} transition={spring} className={cn("max-w-full rounded-[20px] bg-muted text-foreground transition-colors duration-300", !on && "bg-transparent", className)} style={{ "--hot": color } as React.CSSProperties}>
      <div className="flex h-12 items-center gap-1 rounded-[15px] bg-foreground pr-4 pl-1.5 text-[15px] font-medium text-background transition-colors duration-300">
        <button type="button" aria-expanded={on} aria-controls={id} onClick={() => set(!on)} className="flex h-9 flex-1 cursor-pointer items-center gap-2.5 rounded-[10px] px-2.5 outline-none focus-visible:ring-2 focus-visible:ring-background">
          <span aria-hidden className="relative block h-3.5 w-4">
            {[-1, 1].map((side) => <motion.span key={side} initial={false} animate={{ rotate: on ? side * 45 : 0, y: on ? 0 : side * 3 }} transition={spring} className="absolute inset-x-0 top-1/2 -mt-px h-0.5 rounded-full bg-current" />)}
          </span>
          <span className="relative">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={on ? "Close" : "Menu"} initial={{ opacity: 0, y: calm ? 0 : 10, filter: "blur(3px)" }} animate={{ opacity: 1, y: 0, filter: "blur(0px)" }} exit={{ opacity: 0, y: calm ? 0 : -10, filter: "blur(3px)" }} transition={{ duration: 0.18 }} className="block">{on ? "Close" : "Menu"}</motion.span>
            </AnimatePresence>
          </span>
        </button>
        {onDarkChange && (
          <button type="button" role="switch" aria-checked={!!dark} aria-label="Dark theme" onClick={() => onDarkChange(!dark)} className="mr-2 grid size-8 cursor-pointer place-items-center overflow-hidden rounded-full border border-background/25 outline-none focus-visible:ring-2 focus-visible:ring-background">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.span key={dark ? "moon" : "sun"} initial={calm ? { opacity: 0 } : { y: 20, rotate: -60 }} animate={{ y: 0, rotate: 0, opacity: 1 }} exit={calm ? { opacity: 0 } : { y: -20, rotate: 60 }} transition={{ duration: 0.3 }}>{dark ? <Moon className="size-4" /> : <Sun className="size-4" />}</motion.span>
            </AnimatePresence>
          </button>
        )}
        <time className="min-w-[5ch] text-right font-normal text-background/60 tabular-nums">{time}</time>
      </div>
      <motion.div id={id} inert={!on} initial={false} animate={{ height: on ? "auto" : 0 }} transition={spring} className="overflow-hidden">
        <div className="space-y-5 px-3 pt-5 pb-4">
          {groups.map((group, g) => (
            <div key={group.title} className={cn(g === 1 && "border-t border-border pt-5")}>
              <p className="mb-1.5 text-[12px] text-muted-foreground">{group.title}</p>
              <ul className={cn(group.look === "icons" && "flex gap-1.5")}>
                {group.links.map((link, l) => {
                  const wait = order++ * 0.028
                  const Tag = link.href ? "a" : "button"
                  const hot = pointed === `${g}-${l}`
                  return (
                    <motion.li key={link.label} initial={false} animate={on ? { opacity: 1, y: 0, filter: "blur(0px)" } : { opacity: 0, y: calm ? 0 : 12, filter: "blur(4px)" }} transition={{ duration: 0.3, delay: on && !calm ? 0.06 + wait : 0 }}>
                      <Tag {...(link.href ? { href: link.href } : { type: "button" as const })} aria-label={group.look === "icons" ? link.label : undefined} onClick={() => onSelect?.(link)} className={cn("group block cursor-pointer rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring", group.look === "icons" ? cn("grid size-8 place-items-center transition-colors hover:text-(--hot)", hot && "text-(--hot)") : group.look === "small" ? "py-0.5 text-[14px]" : "text-[21px] font-medium tracking-[-0.03em]")}>
                        {group.look === "icons" ? link.icon : <Roll text={link.label} on={hot} />}
                      </Tag>
                    </motion.li>
                  )
                })}
              </ul>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.nav>
  )
}
