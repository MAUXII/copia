"use client"

import { Check, Ellipsis, Plus } from "lucide-react"
import { AnimatePresence, motion, Reorder, useReducedMotion } from "motion/react"
import { type ReactNode, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type PickerView = { id: string; label: string; icon: ReactNode }

export type ViewPickerProps = {
  views: PickerView[]
  /** Views that have a button in the bar, in order. */
  shown?: string[]
  defaultShown?: string[]
  onShownChange?: (ids: string[]) => void
  /** View that is open. */
  value?: string
  defaultValue?: string
  onValueChange?: (id: string) => void
  /** Panel state. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Adds a plus button in front of the views. */
  onAdd?: () => void
  title?: string
  hint?: string
  className?: string
}

const SPRING = { type: "spring", bounce: 0.22, duration: 0.45 } as const

/** Tick a view and its button slides into the bar. Untick it and the tile turns into an empty seat. */
export function ViewPicker({ views, shown, defaultShown, onShownChange, value, defaultValue, onValueChange, open, defaultOpen = false, onOpenChange, onAdd, title = "Views", hint = "Drag the buttons to change their order.", className }: ViewPickerProps) {
  const [ownShown, setOwnShown] = useState(defaultShown ?? views.map((v) => v.id))
  const [ownValue, setOwnValue] = useState(defaultValue ?? defaultShown?.[0] ?? views[0]?.id)
  const [ownOpen, setOwnOpen] = useState(defaultOpen)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const more = useRef<HTMLButtonElement>(null)
  const calm = useReducedMotion()
  const spring = calm ? { duration: 0 } : SPRING
  const list = shown ?? ownShown
  const active = value ?? ownValue
  const panel = open ?? ownOpen
  const find = (key: string) => views.find((v) => v.id === key)

  const setList = (next: string[]) => {
    setOwnShown(next)
    onShownChange?.(next)
  }
  const choose = (key: string) => {
    setOwnValue(key)
    onValueChange?.(key)
  }
  const setPanel = (next: boolean) => {
    setOwnOpen(next)
    onOpenChange?.(next)
  }
  const toggle = (key: string) => {
    if (!list.includes(key)) return setList(views.map((v) => v.id).filter((v) => v === key || list.includes(v)))
    // One view always stays.
    if (list.length === 1) return
    const next = list.filter((v) => v !== key)
    setList(next)
    if (active === key) choose(next[Math.min(list.indexOf(key), next.length - 1)])
  }

  useEffect(() => {
    if (!panel || open !== undefined) return
    const away = (e: globalThis.PointerEvent) => !root.current?.contains(e.target as Node) && setOwnOpen(false)
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return
      setOwnOpen(false)
      more.current?.focus()
    }
    window.addEventListener("pointerdown", away)
    window.addEventListener("keydown", key)
    return () => {
      window.removeEventListener("pointerdown", away)
      window.removeEventListener("keydown", key)
    }
  }, [panel, open])

  const round = "grid size-10 shrink-0 cursor-pointer place-items-center rounded-full bg-background/80 text-foreground shadow-sm backdrop-blur-xl outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-95 [&_svg]:size-4.5"
  return (
    <div ref={root} className={cn("relative flex w-fit items-center justify-end gap-2", className)}>
      <AnimatePresence>
        {panel && (
          <motion.div
            role="group"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.9, y: 10, filter: "blur(6px)" }}
            animate={{ opacity: 1, scale: 1, y: 0, filter: "blur(0px)" }}
            exit={{ opacity: 0, scale: 0.94, y: 8, filter: "blur(4px)", transition: { duration: 0.16 } }}
            transition={spring}
            className="absolute right-0 bottom-[calc(100%+12px)] w-[min(372px,calc(100vw-32px))] origin-[calc(100%-20px)_100%] rounded-3xl bg-background/70 p-4 text-foreground shadow-[0_0_0_0.5px_rgb(0_0_0/0.1),0_18px_50px_-14px_rgb(0_0_0/0.4)] backdrop-blur-2xl"
          >
            <div className="flex items-baseline justify-between">
              <p className="text-[15px] font-semibold tracking-tight">{title}</p>
              <AnimatePresence initial={false}>
                {list.length < views.length && (
                  <motion.button type="button" initial={{ opacity: 0, filter: "blur(4px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(4px)" }} transition={{ duration: 0.18 }} onClick={() => setList(views.map((v) => v.id))} className="cursor-pointer rounded text-[13px] font-medium outline-none hover:opacity-70 focus-visible:ring-2 focus-visible:ring-ring">
                    Show all
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {views.map((view) => {
                const on = list.includes(view.id)
                return (
                  <button key={view.id} type="button" role="checkbox" aria-checked={on} aria-disabled={on && list.length === 1} onClick={() => toggle(view.id)} className="group relative flex aspect-[1.12] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-2xl text-[13px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[0.97]">
                    <span className={cn("absolute inset-0 rounded-2xl border border-dashed border-foreground/30 transition-opacity duration-200", on && "opacity-0")} />
                    <motion.span initial={false} animate={{ opacity: on ? 1 : 0, scale: on ? 1 : 0.88 }} transition={spring} className="absolute inset-0 rounded-2xl bg-background shadow-[0_1px_3px_rgb(0_0_0/0.14)]" />
                    <span className={cn("relative transition-opacity duration-200 [&_svg]:size-5", !on && "opacity-45 group-hover:opacity-70")}>{view.icon}</span>
                    <span className={cn("relative transition-opacity duration-200", !on && "opacity-45 group-hover:opacity-70")}>{view.label}</span>
                    <motion.span initial={false} animate={{ scale: on ? 1 : 0 }} transition={spring} className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-foreground text-background">
                      <Check className="size-3" strokeWidth={3.2} />
                    </motion.span>
                  </button>
                )
              })}
            </div>
            <p className="mt-3 text-[13px] text-muted-foreground">{hint}</p>
          </motion.div>
        )}
      </AnimatePresence>

      {onAdd && <motion.button layout transition={spring} type="button" aria-label="Add" onClick={onAdd} className={round}><Plus /></motion.button>}
      <Reorder.Group as="div" axis="x" values={list} onReorder={setList} role="radiogroup" aria-label={title} layout transition={spring} style={{ borderRadius: 999 }} className="flex h-10 items-center bg-background/80 p-1 shadow-sm backdrop-blur-xl">
        <AnimatePresence mode="popLayout" initial={false}>
          {list.map((key) => {
            const view = find(key)
            if (!view) return null
            const on = key === active
            return (
              <Reorder.Item as="div" key={key} value={key} initial={{ opacity: 0, scale: 0.4, filter: "blur(4px)" }} animate={{ opacity: 1, scale: 1, filter: "blur(0px)" }} exit={{ opacity: 0, scale: 0.4, filter: "blur(4px)" }} transition={spring} className="relative">
                <button type="button" role="radio" aria-checked={on} aria-label={view.label} title={view.label} onClick={() => choose(key)} className={cn("relative grid h-8 w-11 cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4.5", on ? "text-foreground" : "text-muted-foreground hover:text-foreground")}>
                  {on && <motion.span layoutId={`${id}-on`} transition={spring} className="absolute inset-0 rounded-full bg-foreground/12" />}
                  <span className="relative">{view.icon}</span>
                </button>
              </Reorder.Item>
            )
          })}
        </AnimatePresence>
      </Reorder.Group>
      <button ref={more} type="button" aria-label={`Choose ${title.toLowerCase()}`} aria-expanded={panel} onClick={() => setPanel(!panel)} className={round}><Ellipsis /></button>
    </div>
  )
}
