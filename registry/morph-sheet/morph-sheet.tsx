"use client"

// Rebuilt from the tray in Family (https://60fps.design/shots/family-dynamic-sheet-morph-interaction). Only the video was used.
import { createContext, useContext, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { AnimatePresence, animate, motion, useIsPresent, useMotionValue, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type MorphSheetProps = {
  /** The page behind. It steps back while the sheet is open. */
  children: ReactNode
  open: boolean
  /** Called when the sheet asks to close: a pull, a press beside it, or Escape on the first step. */
  onClose: () => void
  /** Every step the sheet can show. Put the ones that lie deeper later. */
  steps: { id: string; label: string; content: ReactNode }[]
  /** The step on show. */
  step: string
  /** Called by Escape, to walk back. Leave it out and Escape closes the sheet. */
  onBack?: () => void
  /** How springy the change of size is, 0 to 1. */
  bounce?: number
  /** Seconds for a change. */
  duration?: number
  /** The sheet. The page background by default. */
  sheetColor?: string
  /** The shade over the page. It is laid on thin. */
  shadeColor?: string
  className?: string
}

const Shared = createContext<{ id: string; duration: number; bounce: number; still: boolean }>({ id: "", duration: 0.4, bounce: 0.16, still: false })

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** Wrap a sign or a title that two steps have in common, with the same `name`. It travels between them. */
export function MorphSheetTraveller({ name, className, children }: { name: string; className?: string; children: ReactNode }) {
  const { id, duration, bounce, still } = useContext(Shared)
  return (
    <motion.span layoutId={still ? undefined : `${id}-${name}`} transition={{ layout: { type: "spring", duration, bounce } }} className={cn("inline-block", className)}>
      {children}
    </motion.span>
  )
}

/** One step. It tells the sheet how tall it is until the next step takes over. */
function Step({ onHeight, children }: { onHeight: (height: number) => void; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null)
  const here = useIsPresent()
  const tell = useRef(onHeight)
  useEffect(() => {
    tell.current = onHeight
  })
  useLayoutEffect(() => {
    const el = box.current
    if (!here || !el) return
    tell.current(el.offsetHeight)
    const watch = new ResizeObserver(() => tell.current(el.offsetHeight))
    watch.observe(el)
    return () => watch.disconnect()
  }, [here])
  return (
    <div ref={box} inert={!here} data-leaving={here ? undefined : ""}>
      {children}
    </div>
  )
}

/**
 * A sheet at the bottom that never closes to show the next step: it takes the new size while the old words melt
 * into the new ones. Pull it down to send it away.
 */
export function MorphSheet({
  children,
  open,
  onClose,
  steps,
  step,
  onBack,
  bounce = 0.16,
  duration = 0.42,
  sheetColor = "var(--background)",
  shadeColor = "#000000",
  className,
}: MorphSheetProps) {
  const id = useId()
  const still = useStill()
  const at = Math.max(0, steps.findIndex((s) => s.id === step))
  const now = steps[at]
  const [was, setWas] = useState(at)
  const [deeper, setDeeper] = useState(true)
  if (was !== at) {
    setDeeper(at > was)
    setWas(at)
  }
  const sheet = useRef<HTMLDivElement>(null)
  const height = useMotionValue<number | "auto">("auto")
  const pull = useMotionValue(0)
  const back = useTransform(pull, [0, 260], [1, 0])
  const before = useRef<Element | null>(null)

  // The sheet follows the height of its step. The first height is taken at once.
  const fit = (next: number) => {
    const from = height.get()
    if (from === next) return
    if (still || from === "auto") height.set(next)
    else animate(height, next, { type: "spring", duration, bounce })
  }

  // Closed, it forgets its height, so the next one opens at the right size.
  useEffect(() => {
    if (!open) return
    return () => height.jump("auto")
  }, [open, height])
  // Focus moves in, and goes home when the sheet leaves.
  useEffect(() => {
    if (!open) return
    pull.set(0)
    before.current = document.activeElement
    sheet.current?.focus({ preventScroll: true })
    return () => {
      const el = before.current
      requestAnimationFrame(() => el instanceof HTMLElement && el.isConnected && el.focus({ preventScroll: true }))
    }
  }, [open, pull])
  // A button that was pressed is gone in the next step, so the sheet takes the focus itself.
  useEffect(() => {
    if (open) sheet.current?.focus({ preventScroll: true })
  }, [step, open])

  const keys = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation()
      if (at > 0 && onBack) onBack()
      else onClose()
    }
    if (e.key !== "Tab") return
    const all = [...sheet.current!.querySelectorAll<HTMLElement>("button:not([disabled]),a[href],input,textarea,select,[tabindex='0']")].filter((el) => !el.closest("[data-leaving]"))
    const [first, last] = [all[0], all[all.length - 1]]
    if (!first) return e.preventDefault()
    if (e.shiftKey && (document.activeElement === first || document.activeElement === sheet.current)) {
      e.preventDefault()
      last.focus()
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault()
      first.focus()
    }
  }
  const spring = still ? { duration: 0.15 } : { type: "spring" as const, duration: duration * 1.15, bounce: bounce * 0.8 }

  return (
    <Shared.Provider value={{ id, duration, bounce, still }}>
      <div className={cn("relative isolate overflow-clip text-[14px] text-foreground", className)} style={{ "--sheet": sheetColor, "--shade": shadeColor } as CSSProperties}>
        <motion.div inert={open} initial={false} animate={{ scale: open && !still ? 0.965 : 1, borderRadius: open && !still ? 22 : 0 }} transition={spring} className="absolute inset-0 origin-top overflow-clip">
          {children}
        </motion.div>
        <AnimatePresence>
          {open && (
            <motion.div key="shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="absolute inset-0 z-1">
              <motion.button type="button" tabIndex={-1} aria-label="Close" onClick={onClose} style={{ opacity: back }} className="absolute inset-0 size-full bg-(--shade)/22 dark:bg-(--shade)/45" />
            </motion.div>
          )}
          {open && (
            <motion.div
              key="sheet"
              initial={still ? { opacity: 0 } : { y: "115%" }}
              animate={still ? { opacity: 1 } : { y: 0 }}
              exit={still ? { opacity: 0 } : { y: "125%" }}
              transition={spring}
              className="pointer-events-none absolute inset-x-0 bottom-(--sheet-foot,1em) z-2 mx-auto w-full max-w-[27em] px-[1em]"
            >
              <motion.div
                ref={sheet}
                role="dialog"
                aria-modal
                aria-label={now.label}
                tabIndex={-1}
                drag={still ? false : "y"}
                dragConstraints={{ top: 0, bottom: 0 }}
                dragElastic={{ top: 0.06, bottom: 0.75 }}
                style={{ y: pull, height }}
                onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 650) && onClose()}
                onKeyDown={keys}
                className="pointer-events-auto relative touch-none overflow-clip rounded-[2em] bg-(--sheet) shadow-[0_1.6em_4em_-1em_rgb(0_0_0/.4)] outline-none dark:shadow-[0_0_0_1px_var(--border),0_1.6em_4em_-1em_rgb(0_0_0/.7)]"
              >
                <AnimatePresence initial={false} custom={deeper}>
                  <motion.div
                    key={now.id}
                    custom={deeper}
                    variants={{
                      // A deeper step rises from a little further away, a step back comes down from in front.
                      enter: (d: boolean) => (still ? { opacity: 0 } : { opacity: 0, scale: d ? 0.96 : 1.04 }),
                      here: { opacity: 1, scale: 1, transition: { duration, ease: [0.26, 0.08, 0.25, 1], opacity: { duration: duration * 0.72, delay: duration * 0.12 } } },
                      leave: (d: boolean) => ({ opacity: 0, ...(still ? {} : { scale: d ? 1.04 : 0.96 }), transition: { duration: duration * 0.5, ease: [0.26, 0.08, 0.25, 1] } }),
                    }}
                    initial="enter"
                    animate="here"
                    exit="leave"
                    className="absolute inset-x-0 top-0"
                  >
                    <Step onHeight={fit}>{now.content}</Step>
                  </motion.div>
                </AnimatePresence>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
        <span role="status" className="sr-only">
          {open ? now.label : ""}
        </span>
      </div>
    </Shared.Provider>
  )
}
