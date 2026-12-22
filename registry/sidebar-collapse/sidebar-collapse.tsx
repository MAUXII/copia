"use client"

// Rebuilt from Sidebar Collapse by DesignBookmark (https://designbookmark.com/motion/sidebar-collapse).
import { useEffect, useRef, useState, type ReactNode } from "react"
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react"
import { ChevronLeft } from "lucide-react"
import { cn } from "@/lib/utils"

export type SidebarCollapseItem = {
  /** Unique id, passed to `onValueChange`. */
  id: string
  /** Name of the page. It stays the accessible name when the sidebar is folded. */
  label: string
  /** A 22px icon, such as one from lucide-react. */
  icon: ReactNode
  /** Unread count. It rides to the icon's corner and becomes a dot when the sidebar folds. */
  badge?: number
}

export type SidebarCollapseProps = {
  /** Rows of the sidebar. */
  items: SidebarCollapseItem[]
  /** Name next to the logo. */
  title: string
  /** Logo, 28px. The toggle takes its place when the sidebar is folded. */
  logo?: ReactNode
  /** Controlled id of the current page. */
  value?: string
  /** Starting page when uncontrolled. Defaults to the first item. */
  defaultValue?: string
  /** Called with the id of the pressed item. */
  onValueChange?: (id: string) => void
  /** Controlled open state. */
  open?: boolean
  /** Starting open state when uncontrolled. */
  defaultOpen?: boolean
  /** Called when the toggle is pressed. */
  onOpenChange?: (open: boolean) => void
  /** Fill of the unread badge. Defaults to the theme's foreground. */
  badgeColor?: string
  /** Number on the unread badge. Defaults to the theme's background. */
  badgeTextColor?: string
  className?: string
}

// Springs from the reference: "stiffness damping".
const WIDTH = { type: "spring", stiffness: 260, damping: 24 } as const
const LABEL = { type: "spring", stiffness: 300, damping: 26 } as const
const TURN = { type: "spring", stiffness: 300, damping: 22 } as const // toggle arrow
const FOLLOW = { type: "spring", stiffness: 380, damping: 28 } as const // highlight
const NOW = { duration: 0 } as const
const OPEN = 212
const RAIL = 64
const ROW = 44
const GAP = 2
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))

const FOCUS = "focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-foreground/80"
const PRESS =
  "cursor-pointer [transition:color_.25s,scale_.22s_cubic-bezier(.23,1,.32,1)] active:scale-[.97] motion-reduce:active:scale-100"

/**
 * A sidebar that folds to an icon rail. Labels leave together and read back in one
 * after another, the toggle turns over into the logo's place, and an unread count
 * rides to its icon's corner and shrinks into a dot.
 */
export function SidebarCollapse({
  items,
  title,
  logo,
  value,
  defaultValue,
  onValueChange,
  open,
  defaultOpen = true,
  onOpenChange,
  badgeColor = "var(--foreground)",
  badgeTextColor = "var(--background)",
  className,
}: SidebarCollapseProps) {
  const reduce = useReducedMotion()
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const isOpen = open ?? ownOpen
  const [ownValue, setOwnValue] = useState(defaultValue ?? items[0]?.id)
  const picked = value ?? ownValue
  const index = items.findIndex((item) => item.id === picked)

  const width = useMotionValue(isOpen ? OPEN : RAIL)
  const turn = useMotionValue(isOpen ? 0 : 1)
  const y = useMotionValue(Math.max(0, index) * (ROW + GAP))

  useEffect(() => {
    animate(width, isOpen ? OPEN : RAIL, reduce ? NOW : WIDTH)
    animate(turn, isOpen ? 0 : 1, reduce ? NOW : TURN)
  }, [isOpen, reduce, width, turn])

  useEffect(() => {
    if (index >= 0) animate(y, index * (ROW + GAP), reduce ? NOW : FOLLOW)
  }, [index, reduce, y])

  const rotate = useTransform(turn, (r) => 180 * r)
  const right = useTransform(turn, (r) => clamp(r) * 4)
  const logoOpacity = useTransform(turn, (r) => clamp(1 - r * 2))
  const spread = useTransform(width, (w) => clamp((w - RAIL) / (OPEN - RAIL))) // 0 folded, 1 open

  return (
    <motion.aside
      className={cn("overflow-hidden rounded-3xl bg-muted p-2.5 text-foreground", className)}
      style={{ width }}
    >
      <div className="relative mb-1.5 flex h-11 items-center px-2">
        <motion.span aria-hidden className="size-7 shrink-0" style={{ opacity: logoOpacity }}>
          {logo}
        </motion.span>
        <Label open={isOpen} order={0} reduce={!!reduce} className="ml-2.5 text-base font-semibold tracking-[-0.02em]">
          {title}
        </Label>
        <motion.button
          type="button"
          aria-label={isOpen ? "Collapse sidebar" : "Expand sidebar"}
          aria-expanded={isOpen}
          onClick={() => {
            setOwnOpen(!isOpen)
            onOpenChange?.(!isOpen)
          }}
          className={cn("absolute top-1 grid size-9 place-items-center rounded-xl bg-foreground/[.09]", PRESS, FOCUS)}
          style={{ right }}
        >
          <motion.span className="block" style={{ rotate }}>
            <ChevronLeft aria-hidden className="size-[18px]" strokeWidth={2.2} />
          </motion.span>
        </motion.button>
      </div>

      <nav aria-label={title} className="relative flex flex-col gap-0.5">
        {index >= 0 && (
          <motion.span
            aria-hidden
            className="absolute inset-x-0 top-0 h-11 rounded-[14px] bg-foreground/[.09]"
            style={{ y }}
          />
        )}
        {items.map((item, i) => (
          <button
            key={item.id}
            type="button"
            aria-current={i === index ? "page" : undefined}
            title={isOpen ? undefined : item.label}
            onClick={() => {
              setOwnValue(item.id)
              onValueChange?.(item.id)
            }}
            className={cn(
              "relative flex h-11 items-center rounded-[14px] px-[11px] text-[15px] font-medium tracking-[-0.01em] whitespace-nowrap",
              PRESS,
              FOCUS,
              i === index ? "text-foreground" : "text-muted-foreground",
            )}
          >
            <span aria-hidden className="grid size-[22px] shrink-0 place-items-center [&>svg]:size-[22px]">
              {item.icon}
            </span>
            <Label open={isOpen} order={i + 1} reduce={!!reduce} className="ml-3">
              {item.label}
            </Label>
            {!!item.badge && (
              <Badge count={item.badge} spread={spread} color={badgeColor} textColor={badgeTextColor} />
            )}
          </button>
        ))}
      </nav>
    </motion.aside>
  )
}

type LabelProps = { open: boolean; order: number; reduce: boolean; className?: string; children: ReactNode }

/** A name. Opening, each one starts 40ms after the one above; closing, all leave at once. */
function Label({ open, order, reduce, className, children }: LabelProps) {
  const shown = useMotionValue(open ? 1 : 0)
  const was = useRef(open)
  useEffect(() => {
    if (was.current === open) return
    const timer = setTimeout(
      () => {
        was.current = open
        animate(shown, open ? 1 : 0, reduce ? NOW : LABEL)
      },
      open && !reduce ? 60 + order * 40 : 0,
    )
    return () => clearTimeout(timer)
  }, [open, order, reduce, shown])
  const opacity = useTransform(shown, (s) => clamp(s))
  const x = useTransform(shown, (s) => (1 - clamp(s)) * -10)
  return (
    <motion.span className={cn("inline-block whitespace-nowrap", className)} style={{ opacity, x }}>
      {children}
    </motion.span>
  )
}

type BadgeProps = { count: number; spread: MotionValue<number>; color: string; textColor: string }

/** Tied to the width itself, so it lands on the icon exactly when the sidebar closes. */
function Badge({ count, spread, color, textColor }: BadgeProps) {
  const x = useTransform(spread, [0, 1], [8, 0])
  const y = useTransform(spread, [0, 1], [-11, 0])
  const scale = useTransform(spread, [0, 1], [0.42, 1])
  const opacity = useTransform(spread, [0.35, 0.75], [0, 1])
  return (
    <motion.span
      className="absolute top-3 right-3 grid h-5 min-w-5 origin-right place-items-center rounded-full px-1.5 text-xs font-semibold tabular-nums"
      style={{ x, y, scale, background: color, color: textColor }}
    >
      <motion.span style={{ opacity }}>
        {count}
        <span className="sr-only"> unread</span>
      </motion.span>
    </motion.span>
  )
}
