"use client"

import { ArrowUpRight } from "lucide-react"
import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react"
import { type ComponentProps, type PointerEvent, type ReactNode, useId, useState } from "react"
import { cn } from "@/lib/utils"

export type LiquidArrowButtonProps = Omit<ComponentProps<"button">, "children"> & {
  children: ReactNode
  /** Makes it a link. */
  href?: string
  /** Shows the drop apart, for example while a menu is open. */
  open?: boolean
  /** Space between the button and its drop, in px. */
  gap?: number
  /** How soft the neck is, 3 to 10. */
  goo?: number
  /** Looks for the icon. It turns by 45 degrees when the drop lets go. */
  icon?: ReactNode
}

const SPRING = { stiffness: 340, damping: 21, mass: 0.9 }

/** A button that holds its arrow like a drop. Point at it and the neck gets thin, snaps, and the arrow turns to where you go. */
export function LiquidArrowButton({ children, href, open, gap = 12, goo = 6, icon, className, onClick, disabled, ...props }: LiquidArrowButtonProps) {
  const id = useId().replace(/:/g, "")
  const calm = useReducedMotion()
  const [near, setNear] = useState(false)
  const [shots, setShots] = useState(0)
  const away = (open ?? near) && !disabled
  // The drop leans a little to the pointer.
  const leanX = useSpring(useMotionValue(0), SPRING)
  const leanY = useSpring(useMotionValue(0), SPRING)
  const lean = (e: PointerEvent<HTMLElement>) => {
    if (calm || e.pointerType === "touch") return
    const box = e.currentTarget.getBoundingClientRect()
    leanX.set(((e.clientX - box.left) / box.width - 0.5) * 7)
    leanY.set(((e.clientY - box.top) / box.height - 0.5) * 7)
  }
  const leave = () => {
    setNear(false)
    leanX.set(0)
    leanY.set(0)
  }
  const spring = calm ? { duration: 0 } : { type: "spring" as const, ...SPRING }
  // At rest the drop sits inside the end of the button, so the filter draws a neck between them.
  const x = away ? gap : -12
  const Tag = (href ? "a" : "button") as "button"

  return (
    <Tag
      {...(href ? ({ href } as object) : { type: "button" as const, disabled })}
      {...props}
      onPointerEnter={(e) => e.pointerType !== "touch" && setNear(true)}
      onPointerMove={lean}
      onPointerLeave={leave}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && setNear(true)}
      onBlur={leave}
      onClick={(e) => {
        setShots((n) => n + 1)
        onClick?.(e)
      }}
      className={cn("group relative inline-flex h-14 cursor-pointer items-center rounded-full text-[18px] font-medium tracking-[-0.02em] text-background outline-none focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-ring disabled:cursor-default disabled:opacity-45", className)}
    >
      <svg aria-hidden className="absolute size-0">
        <filter id={id} x="-20%" y="-50%" width="150%" height="200%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation={goo} />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 24 -11" />
        </filter>
      </svg>
      {/* Only the two shapes go through the filter. Text would melt too. */}
      <span aria-hidden className="absolute -inset-y-3 -right-24 -left-6" style={{ filter: `url(#${id})` }}>
        <span className="absolute inset-y-3 right-[calc(6rem+3.5rem)] left-6 rounded-full bg-foreground" />
        <motion.span className="absolute inset-y-3 right-24 w-14" initial={false} animate={{ x }} transition={spring}>
          <motion.span className="block size-full rounded-full bg-foreground" style={{ x: leanX, y: leanY }} />
        </motion.span>
      </span>
      <motion.span className="relative px-8" animate={{ scale: 1 }} whileTap={{ scale: 0.97 }}>{children}</motion.span>
      <motion.span className="relative grid size-14 place-items-center" initial={false} animate={{ x }} transition={spring}>
        <motion.span className="grid size-6 place-items-center overflow-hidden" style={{ x: leanX, y: leanY }} initial={false} animate={{ rotate: away ? 45 : 0 }} transition={spring}>
          {/* A press fires the arrow, and the next one is already on its way. */}
          <motion.span key={shots} className="relative block size-full" initial={shots && !calm ? { x: "-110%", y: "110%" } : false} animate={{ x: 0, y: 0 }} transition={{ type: "spring", stiffness: 420, damping: 26 }}>
            <span className="grid size-full place-items-center [&_svg]:size-full">{icon ?? <ArrowUpRight strokeWidth={2} />}</span>
            {shots > 0 && !calm && <span className="absolute top-0 left-0 grid size-full translate-x-[110%] -translate-y-[110%] place-items-center [&_svg]:size-full">{icon ?? <ArrowUpRight strokeWidth={2} />}</span>}
          </motion.span>
        </motion.span>
      </motion.span>
    </Tag>
  )
}
