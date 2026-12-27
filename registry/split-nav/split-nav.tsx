"use client"

import { motion, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type ReactNode, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SplitNavItem = { id: string; label: string; icon?: ReactNode; href?: string }

export type SplitNavProps = {
  items: SplitNavItem[]
  /** Controlled page. */
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Colour of the open page. */
  color?: string
  /** Text on that colour. */
  textColor?: string
  /** Room that opens on both sides of it, in px. */
  gap?: number
  label?: string
  className?: string
}

const SPRING = { type: "spring", stiffness: 420, damping: 30, mass: 0.8 } as const

/** One bar that breaks apart around the page you are on. The pieces next to it grow round ends of their own. */
export function SplitNav({ items, value, defaultValue, onValueChange, color = "#ff3d0a", textColor = "#ffffff", gap = 8, label = "Main", className }: SplitNavProps) {
  const [own, setOwn] = useState(defaultValue ?? items[0]?.id)
  const [near, setNear] = useState<string | null>(null)
  const root = useRef<HTMLElement>(null)
  const calm = useReducedMotion()
  const current = value ?? own
  const at = items.findIndex((item) => item.id === current)
  const hover = items.findIndex((item) => item.id === near)
  const last = items.length - 1

  /** Space between piece i and i + 1: wide next to the open page, a crack next to the one under the pointer. */
  const space = (i: number) => (i < 0 || i >= last ? 0 : i === at || i + 1 === at ? gap : hover >= 0 && (i === hover || i + 1 === hover) ? gap / 3 : 0)

  const choose = (id: string) => {
    if (value === undefined) setOwn(id)
    onValueChange?.(id)
  }
  const keys = (e: KeyboardEvent) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!by) return
    e.preventDefault()
    const all = [...(root.current?.querySelectorAll<HTMLElement>("[data-item]") ?? [])]
    all[(all.indexOf(document.activeElement as HTMLElement) + by + all.length) % all.length]?.focus()
  }

  return (
    <nav ref={root} aria-label={label} onKeyDown={keys} onPointerLeave={() => setNear(null)} className={cn("flex w-fit select-none", className)}>
      {items.map((item, i) => {
        const on = i === at
        const left = i === 0 || space(i - 1) > 0
        const right = i === last || space(i) > 0
        const round = on ? 14 : 12
        const Tag = item.href ? motion.a : motion.button
        return (
          <Tag
            key={item.id}
            {...(item.href ? { href: item.href } : { type: "button" as const })}
            data-item
            aria-current={on ? "page" : undefined}
            onPointerEnter={(e: React.PointerEvent) => e.pointerType !== "touch" && setNear(item.id)}
            onClick={() => choose(item.id)}
            initial={false}
            animate={{
              marginRight: space(i),
              borderTopLeftRadius: left ? round : 0,
              borderBottomLeftRadius: left ? round : 0,
              borderTopRightRadius: right ? round : 0,
              borderBottomRightRadius: right ? round : 0,
              color: on ? textColor : i === hover ? "var(--foreground)" : "var(--muted-foreground)",
            }}
            whileTap={{ scale: 0.96 }}
            transition={calm ? { duration: 0 } : SPRING}
            // Neighbours share a pixel, so no hairline shows between them while they are one bar.
            className={cn("relative flex h-11 cursor-pointer items-center overflow-hidden bg-muted text-[14px] font-medium outline-none focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring", i > 0 && !left && "-ml-px")}
          >
            {/* The colour comes up while the piece breaks free. */}
            <motion.span aria-hidden initial={false} animate={{ opacity: on ? 1 : 0 }} transition={{ duration: calm ? 0 : 0.22 }} className="absolute inset-0" style={{ background: color }} />
            <motion.span initial={false} animate={{ paddingInline: on ? 20 : 16 }} transition={calm ? { duration: 0 } : SPRING} className="relative flex items-center gap-2 whitespace-nowrap [&_svg]:size-4">
              {item.icon}
              {item.label}
            </motion.span>
          </Tag>
        )
      })}
    </nav>
  )
}
