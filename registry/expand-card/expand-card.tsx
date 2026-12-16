"use client"

import { type ReactNode, useLayoutEffect, useRef, useState } from "react"
import { motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type ExpandCardItem = {
  id: string
  title: string
  subtitle?: string
  /** Right-hand value, e.g. a price. */
  value?: string
  /** Image URL for the thumbnail, which grows into the cover. */
  image?: string
  /** Any CSS background for the thumbnail when there is no image (a gradient). */
  art?: string
  description?: ReactNode
  chips?: string[]
  action?: { label: string; onClick?: () => void }
}

export type ExpandCardProps = {
  items: ExpandCardItem[]
  /** Controlled open item id (null for none). */
  open?: string | null
  onOpenChange?: (id: string | null) => void
  /** Thumbnail colour when an item has neither image nor art. */
  placeholderColor?: string
  className?: string
}

const ROW = 72
const GAP = 8
const COVER = 104
const BODY_TOP = 176
const GROW = { type: "spring", stiffness: 240, damping: 21 } as const
const MOVE = { type: "spring", stiffness: 300, damping: 26 } as const
const FADE = { type: "spring", stiffness: 300, damping: 30 } as const

/**
 * A short list of rows. Pick one and it rises to the top and opens into a
 * detail card (the photo grows into a cover, the title slides under it, the
 * details fade in) while the others fall away. Pick it again, or press Escape,
 * to fold it back.
 */
export function ExpandCard({ items, open: openProp, onOpenChange, placeholderColor = "#8b8b8b", className }: ExpandCardProps) {
  const reduce = useReducedMotion()
  const [own, setOwn] = useState<string | null>(null)
  const open = openProp === undefined ? own : openProp
  const listRef = useRef<HTMLDivElement>(null)
  const moreRefs = useRef<(HTMLDivElement | null)[]>([])
  const [width, setWidth] = useState(320)
  const [moreH, setMoreH] = useState<number[]>([])

  const setOpen = (id: string | null) => {
    if (openProp === undefined) setOwn(id)
    onOpenChange?.(id)
  }

  // Measure the list width (cover size) and each detail block (open height).
  useLayoutEffect(() => {
    const el = listRef.current
    if (!el) return
    const measure = () => {
      setWidth(el.offsetWidth)
      setMoreH(moreRefs.current.map((m) => m?.offsetHeight ?? 0))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [items])

  const closedH = items.length * ROW + (items.length - 1) * GAP
  const fullH = (i: number) => BODY_TOP + (moreH[i] ?? 0) + 16
  const listH = Math.max(closedH, ...items.map((_, i) => fullH(i)))
  const pad = (listH - closedH) / 2
  const openIndex = items.findIndex((it) => it.id === open)
  const t = (x: object) => (reduce ? { duration: 0 } : x)

  return (
    <div
      ref={listRef}
      className={cn("relative w-full max-w-[320px] text-foreground", className)}
      style={{ height: listH }}
      onKeyDown={(e) => e.key === "Escape" && open && setOpen(null)}
    >
      {items.map((item, i) => {
        const isOpen = i === openIndex
        const other = openIndex >= 0 && !isOpen
        const home = pad + i * (ROW + GAP)
        const y = isOpen ? 0 : other ? home + (i < openIndex ? -24 : 24) : home
        const coverW = Math.max(48, width - 24)
        return (
          <motion.div
            key={item.id}
            role="button"
            tabIndex={other ? -1 : 0}
            aria-expanded={isOpen}
            aria-hidden={other || undefined}
            onClick={() => setOpen(isOpen ? null : item.id)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault()
                setOpen(isOpen ? null : item.id)
              }
            }}
            initial={false}
            animate={{ y, height: isOpen ? fullH(i) : ROW, opacity: other ? 0 : 1, scale: other ? 0.94 : 1 }}
            transition={t({ y: MOVE, height: GROW, opacity: FADE, scale: MOVE })}
            className={cn(
              "absolute inset-x-0 top-0 cursor-pointer overflow-hidden rounded-[20px] bg-muted outline-none focus-visible:ring-2 focus-visible:ring-ring",
              other && "pointer-events-none",
            )}
            style={{ zIndex: isOpen ? 2 : 1 }}
          >
            <motion.div
              aria-hidden
              className="absolute top-3 left-3"
              style={{ background: item.image ? `center / cover no-repeat url(${item.image})` : (item.art ?? placeholderColor) }}
              initial={false}
              animate={{ width: isOpen ? coverW : 48, height: isOpen ? COVER : 48, borderRadius: isOpen ? 16 : 12 }}
              transition={t(GROW)}
            />
            <motion.div
              className="absolute top-0 left-0 whitespace-nowrap"
              initial={false}
              animate={{ x: isOpen ? 16 : 72, y: isOpen ? 128 : 16 }}
              transition={t(GROW)}
            >
              <p className="text-[15px] leading-5 font-semibold">{item.title}</p>
              {item.subtitle && <p className="text-[13px] leading-[18px] text-muted-foreground">{item.subtitle}</p>}
            </motion.div>
            {item.value && (
              <motion.span
                className="absolute top-0 right-4 text-[15px] font-semibold"
                initial={false}
                animate={{ y: isOpen ? 132 : 26 }}
                transition={t(GROW)}
              >
                {item.value}
              </motion.span>
            )}
            <motion.div
              ref={(el) => {
                moreRefs.current[i] = el
              }}
              className="absolute inset-x-4"
              style={{ top: BODY_TOP }}
              initial={false}
              animate={{ opacity: isOpen ? 1 : 0, y: isOpen ? 0 : 10 }}
              transition={t(isOpen ? { ...FADE, delay: 0.16 } : FADE)}
            >
              {item.description && <p className="text-[13px] leading-[19px] text-foreground/80">{item.description}</p>}
              {(item.chips?.length || item.action) && (
                <div className="mt-3 flex items-center gap-1.5">
                  {item.chips?.map((c) => (
                    <span key={c} className="rounded-full bg-foreground/[0.09] px-2.5 py-[5px] text-xs font-medium whitespace-nowrap text-foreground/80">
                      {c}
                    </span>
                  ))}
                  {item.action && (
                    <button
                      type="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={(e) => {
                        e.stopPropagation()
                        item.action?.onClick?.()
                      }}
                      className="ml-auto rounded-full bg-foreground px-3.5 py-[7px] text-[13px] font-semibold whitespace-nowrap text-background outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]"
                    >
                      {item.action.label}
                    </button>
                  )}
                </div>
              )}
            </motion.div>
          </motion.div>
        )
      })}
    </div>
  )
}
