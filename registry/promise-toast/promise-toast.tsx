"use client"

// Based on Promise Toast by Kokonut UI (https://kokonutui.com/docs/feedback/promise-toast), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type Ref } from "react"
import {
  animate,
  AnimatePresence,
  motion,
  MotionConfig,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react"
import { X } from "lucide-react"
import { cn } from "@/lib/utils"

type Status = "loading" | "success" | "error"

/** A title, or a title and a second line. */
export type ToastLines = string | [string, string]

/** Counted work, shown as "Building 12 of 24 pages" while the toast fills up behind it. */
export type ToastCount = { total: number; unit: string; verb: string }

export type ToastOptions<T> = {
  /** The title while it works. */
  loading: string
  /** A second line while it works, e.g. who the invite is going to. */
  waiting?: string
  /** The title while it works after a Retry. */
  retrying?: string
  /** Counted work. The task reports how far it is with `report(done)`. */
  count?: ToastCount
  /** What it says when the task resolves, from what it resolved with. */
  success: ToastLines | ((value: T) => ToastLines)
  /** What it says when the task throws. Retry runs the task again. */
  error: ToastLines | ((error: unknown) => ToastLines)
  /** Offers Undo once it lands, running this. */
  undo?: { run: () => Promise<unknown>; loading?: ToastLines; success?: ToastLines; error?: ToastLines }
}

/** The work behind a toast. `report` moves a counted toast along. */
export type ToastTask<T> = (report: (done: number) => void) => Promise<T>

export type ToastState = {
  id: number
  status: Status
  title: string
  body: string
  /** How many times something has run in this toast. */
  attempt: number
  /** Counted work done so far, while a counted task runs. */
  done?: number
  /** Undo has been pressed: Retry now repeats the undo, not the task. */
  undone?: boolean
  task: ToastTask<unknown>
  options: ToastOptions<unknown>
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const
const STACK = { type: "spring", stiffness: 380, damping: 34 } as const
const SHAPE = { type: "spring", stiffness: 380, damping: 27 } as const // the stack's spring, let loose a little
const NOW = { duration: 0 } as const
const GAP = 8
const VISIBLE = 3

const split = (lines: ToastLines): [string, string] => (typeof lines === "string" ? [lines, ""] : lines)
const linesFor = <V,>(lines: ToastLines | ((value: V) => ToastLines), value: V) =>
  split(typeof lines === "function" ? lines(value) : lines)

/**
 * The toasts and what to do with them. `show` takes the work as a function, so Retry can
 * run it again, and returns the toast's id.
 */
export function usePromiseToast() {
  const [toasts, setToasts] = useState<ToastState[]>([])
  const nextId = useRef(1)

  const update = useCallback(
    (id: number, patch: Partial<ToastState>) =>
      setToasts((all) => all.map((t) => (t.id === id ? { ...t, ...patch } : t))),
    [],
  )
  const dismiss = useCallback((id: number) => setToasts((all) => all.filter((t) => t.id !== id)), [])

  const settle = useCallback(
    (id: number, task: ToastTask<unknown>, options: ToastOptions<unknown>) => {
      let open = true // a report that arrives after the end is ignored
      const land = (status: Status, [title, body]: [string, string]) => {
        open = false
        update(id, { status, title, body, done: undefined })
      }
      // Inside `then`, a task that throws before its first await fails like any other.
      Promise.resolve()
        .then(() => task((done) => open && update(id, { done })))
        .then(
          (value) => land("success", linesFor(options.success, value)),
          (error: unknown) => land("error", linesFor(options.error, error)),
        )
    },
    [update],
  )

  const show = useCallback(
    <T,>(task: ToastTask<T>, options: ToastOptions<T>) => {
      const id = nextId.current++
      const state: ToastState = {
        id,
        status: "loading",
        title: options.loading,
        body: options.waiting ?? "",
        attempt: 1,
        done: options.count ? 0 : undefined,
        task: task as ToastTask<unknown>,
        options: options as ToastOptions<unknown>,
      }
      setToasts((all) => [...all, state])
      settle(id, state.task, state.options)
      return id
    },
    [settle],
  )

  const undo = useCallback(
    (toast: ToastState) => {
      const back = toast.options.undo
      if (!back) return
      const [title, body] = split(back.loading ?? "Reverting")
      update(toast.id, { status: "loading", title, body, undone: true, done: undefined, attempt: toast.attempt + 1 })
      Promise.resolve()
        .then(back.run)
        .then(
          () => {
            const [title, body] = split(back.success ?? "Reverted")
            update(toast.id, { status: "success", title, body })
          },
          () => {
            const [title, body] = split(back.error ?? "Couldn’t undo")
            update(toast.id, { status: "error", title, body })
          },
        )
    },
    [update],
  )

  const retry = useCallback(
    (toast: ToastState) => {
      if (toast.undone) return undo(toast)
      update(toast.id, {
        status: "loading",
        title: toast.options.retrying ?? "Trying again",
        body: toast.options.waiting ?? "",
        attempt: toast.attempt + 1,
        done: toast.options.count ? 0 : undefined,
      })
      settle(toast.id, toast.task, toast.options)
    },
    [settle, undo, update],
  )

  return { toasts, show, dismiss, retry, undo }
}

export type PromiseToaster = ReturnType<typeof usePromiseToast>

export type PromiseToastProps = {
  /** What `usePromiseToast()` returned. */
  toaster: PromiseToaster
  /** How long a finished toast stays, in ms. Hovering, focus or a hidden tab pauses it. */
  duration?: number
  /** Text of the button that runs a failed task again. */
  retryLabel?: string
  /** Text of the button that takes a finished task back. */
  undoLabel?: string
  /** Accessible name of the close button. */
  dismissLabel?: string
  /** Ring and check once the task is done. */
  successColor?: string
  /** Ring and mark when the task failed. */
  errorColor?: string
  className?: string
}

type Size = { width: number; height: number }

/**
 * Where the toasts land: stacked when idle, fanned out while the pointer or focus is on
 * them. Each toast hugs what it says, so it springs into a new shape as its task goes on.
 * Put it once, near the bottom of your layout; it takes the height of the front toast.
 */
export function PromiseToast({
  toaster,
  duration = 5000,
  retryLabel = "Try again",
  undoLabel = "Undo",
  dismissLabel = "Dismiss",
  successColor = "#00bc7d",
  errorColor = "#ff2056",
  className,
}: PromiseToastProps) {
  const { toasts, dismiss, retry, undo } = toaster
  const reduce = !!useReducedMotion()
  const [expanded, setExpanded] = useState(false)
  const [tabHidden, setTabHidden] = useState(false)
  const [room, setRoom] = useState(0)
  const [sizes, setSizes] = useState<Record<number, Size>>({})
  const root = useRef<HTMLElement>(null)

  useEffect(() => {
    // Timers stop while the tab is in the background, so nothing is missed.
    const onVisibility = () => setTabHidden(document.hidden)
    document.addEventListener("visibilitychange", onVisibility)
    return () => document.removeEventListener("visibilitychange", onVisibility)
  }, [])

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => setRoom(el.offsetWidth)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const measured = useCallback(
    (id: number, size: Size) =>
      setSizes((all) => (all[id]?.width === size.width && all[id]?.height === size.height ? all : { ...all, [id]: size })),
    [],
  )

  // Newest first, so index 0 sits in front.
  const ordered = [...toasts].reverse()
  const front = ordered[0] && sizes[ordered[0].id]
  const height = useMotionValue(0)
  const frontHeight = front?.height
  useEffect(() => {
    if (!frontHeight) return
    const run = animate(height, frontHeight, reduce || !height.get() ? NOW : SHAPE)
    return () => run.stop()
  }, [frontHeight, height, reduce])

  // When its button goes away the toast keeps the focus, so Escape still works.
  const keepFocus = (id: number) => {
    const item = root.current?.querySelector<HTMLElement>(`[data-toast="${id}"]`)
    if (item?.contains(document.activeElement)) item.focus({ preventScroll: true })
  }
  const close = (id: number) => {
    const next = ordered.find((t) => t.id !== id)
    const had = root.current?.contains(document.activeElement)
    if (!next) setExpanded(false)
    else if (had) root.current?.querySelector<HTMLElement>(`[data-toast="${next.id}"]`)?.focus({ preventScroll: true })
    dismiss(id)
  }

  const latest = ordered[0]

  return (
    <MotionConfig reducedMotion="user">
      <motion.section
        ref={root}
        aria-label="Notifications"
        className={cn("pointer-events-none relative w-full text-foreground", className)}
        style={{ height }}
        data-state={toasts.some((t) => t.status === "loading") ? "busy" : "idle"}
        onBlur={(event) => !event.currentTarget.contains(event.relatedTarget) && setExpanded(false)}
        onFocus={() => setExpanded(true)}
        onPointerEnter={(event) => event.pointerType === "mouse" && setExpanded(true)}
        onPointerLeave={() => setExpanded(false)}
      >
        {/* Keeps the stack open over its gaps, and when a toast shrinks away from the pointer. */}
        {expanded && (
          <span
            aria-hidden
            className="pointer-events-auto absolute inset-x-0 bottom-0"
            style={{ height: ordered.slice(0, VISIBLE).reduce((sum, t) => sum + (sizes[t.id]?.height ?? 0) + GAP, -GAP) }}
          />
        )}
        <ol>
          <AnimatePresence initial={false}>
            {ordered.map((toast, index) => (
              <Toast
                key={toast.id}
                toast={toast}
                index={index}
                room={room}
                expanded={expanded}
                paused={expanded || tabHidden}
                duration={duration}
                labels={{ retry: retryLabel, undo: undoLabel, dismiss: dismissLabel }}
                colors={{ loading: "var(--muted-foreground)", success: successColor, error: errorColor }}
                // Behind the front toast, a toast takes its shape until the stack fans out.
                shape={expanded || index === 0 ? sizes[toast.id] : front}
                lift={ordered.slice(0, index).reduce((sum, t) => sum + (sizes[t.id]?.height ?? 0) + GAP, 0)}
                reduce={reduce}
                onSize={measured}
                onDismiss={() => close(toast.id)}
                onRetry={() => {
                  keepFocus(toast.id)
                  retry(toast)
                }}
                onUndo={() => {
                  keepFocus(toast.id)
                  undo(toast)
                }}
              />
            ))}
          </AnimatePresence>
        </ol>
        {/* Read out once per change, without every step of a count. */}
        <span className="sr-only" role="status">
          {latest && [latest.title, latest.body].filter(Boolean).join(". ")}
        </span>
      </motion.section>
    </MotionConfig>
  )
}

type ToastProps = {
  toast: ToastState
  index: number
  room: number
  expanded: boolean
  paused: boolean
  duration: number
  labels: { retry: string; undo: string; dismiss: string }
  colors: Record<Status, string>
  shape?: Size
  lift: number
  reduce: boolean
  onSize: (id: number, size: Size) => void
  onDismiss: () => void
  onRetry: () => void
  onUndo: () => void
  ref?: Ref<HTMLLIElement>
}

function Toast({
  toast,
  index,
  room,
  expanded,
  paused,
  duration,
  labels,
  colors,
  shape,
  lift,
  reduce,
  onSize,
  onDismiss,
  onRetry,
  onUndo,
  ref,
}: ToastProps) {
  const { id, status, options } = toast
  const [swiped, setSwiped] = useState(false)
  const content = useRef<HTMLDivElement>(null)
  const life = useMotionValue(1)
  const work = useMotionValue(0)
  const x = useMotionValue(0)
  const width = useMotionValue(0)
  const height = useMotionValue(0)
  // The further it's swiped, the more it fades.
  const fade = useTransform(x, [0, 160], [1, 0])
  const { count } = options
  const settled = status === "success"
  const counted = status === "loading" && !!count && toast.done !== undefined
  const progress = counted ? toast.done! / count.total : 0
  const dismiss = useRef(onDismiss)
  useEffect(() => {
    dismiss.current = onDismiss
  })

  // The content is laid out at its own size; the card around it springs to that size.
  useLayoutEffect(() => {
    const el = content.current
    if (!el) return
    const measure = () => {
      const size = { width: el.offsetWidth, height: el.offsetHeight }
      if (!width.get()) {
        width.jump(size.width)
        height.jump(size.height)
      }
      onSize(id, size)
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [id, onSize, width, height])

  const toWidth = shape?.width
  const toHeight = shape?.height
  useEffect(() => {
    if (!toWidth || !toHeight) return
    const runs = [
      animate(width, toWidth, reduce ? NOW : SHAPE),
      animate(height, toHeight, reduce ? NOW : SHAPE),
    ]
    return () => runs.forEach((run) => run.stop())
  }, [toWidth, toHeight, width, height, reduce])

  // Counted work fills the toast from the left as the task reports.
  useEffect(() => {
    if (!counted) return
    if (!progress) return work.jump(0)
    const run = animate(work, progress, reduce ? NOW : { duration: 0.3, ease: "easeOut" })
    return () => run.stop()
  }, [counted, progress, work, reduce])

  // A settled toast drains, then leaves. Hovering or hiding the tab pauses it.
  useEffect(() => {
    if (!settled) return life.set(1)
    const run = animate(life, 0, {
      duration: (life.get() * duration) / 1000,
      ease: "linear",
      onComplete: () => dismiss.current(),
    })
    if (paused) run.pause()
    return () => run.stop()
  }, [settled, paused, duration, life])

  const front = index === 0
  const hidden = index >= VISIBLE
  const y = expanded ? -lift : -index * 12
  const scale = expanded ? 1 : 1 - index * 0.05

  return (
    <motion.li
      ref={ref}
      data-toast={id}
      tabIndex={-1}
      // Behind the front one and out of sight: nothing to tab to until the stack fans out.
      inert={hidden || (!front && !expanded)}
      className="group absolute inset-x-0 bottom-0 mx-auto w-fit origin-top touch-pan-y rounded-[28px] outline-hidden select-none"
      initial={{ y: 64, opacity: 0, scale: 1 }}
      animate={{ y, scale, opacity: hidden ? 0 : 1 }}
      exit={
        swiped
          ? { x: "110%", opacity: 0, transition: { duration: 0.2 } }
          : { y: y + 10, opacity: 0, scale: scale * 0.97, transition: { duration: 0.15, ease: EASE_OUT } }
      }
      transition={STACK}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0.05, right: 0.9 }}
      onDragEnd={(_, info) => {
        // A quick flick is enough; a slow drag has to go most of the way.
        if (info.offset.x > 100 || info.velocity.x > 400) {
          setSwiped(true)
          onDismiss()
        }
      }}
      onKeyDown={(event) => event.key === "Escape" && onDismiss()}
      style={{ x, zIndex: 100 - index, pointerEvents: hidden ? "none" : "auto" }}
    >
      <motion.div
        // The gap around it, in the page's colour, keeps the toasts apart without a border or a shadow.
        className="relative overflow-hidden rounded-[28px] bg-muted ring-[3px] ring-background group-focus-visible:ring-foreground/80"
        style={{ width, height, opacity: fade }}
      >
        <AnimatePresence>
          {counted && (
            <motion.span
              aria-hidden
              className="absolute inset-0 origin-left bg-foreground/[.06]"
              exit={{ opacity: 0, transition: { duration: 0.3 } }}
              style={{ scaleX: work }}
            />
          )}
        </AnimatePresence>
        {/* Toasts behind the front one stay quiet until the stack fans out. */}
        <motion.div
          ref={content}
          className="relative w-max p-5"
          style={{ maxWidth: room || undefined }}
          initial={false}
          animate={{ opacity: front || expanded ? 1 : 0 }}
          transition={{ duration: 0.2 }}
        >
          <div className="flex items-center gap-3.5">
            <StatusIcon status={status} color={colors[status]} reduce={reduce} />
            <div className="relative min-w-0 flex-1">
              <AnimatePresence initial={false} mode="popLayout">
                <Lines key={`${toast.attempt}${status}${toast.title}`} title={toast.title}>
                  {counted ? <Counted count={count} work={work} /> : toast.body}
                </Lines>
              </AnimatePresence>
            </div>
            <AnimatePresence initial={false} mode="popLayout">
              {settled && options.undo && !toast.undone && (
                <Action key="undo" onClick={onUndo} className="ml-1.5 h-10 bg-foreground/[.09] pr-4 pl-3 text-[14px]">
                  <svg aria-hidden className="size-4 -rotate-90" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={2}>
                    <circle cx={8} cy={8} r={6} opacity={0.2} />
                    <motion.circle cx={8} cy={8} r={6} strokeLinecap="round" style={{ pathLength: life }} />
                  </svg>
                  {labels.undo}
                </Action>
              )}
            </AnimatePresence>
          </div>
          <AnimatePresence initial={false} mode="popLayout">
            {status === "error" && (
              <Action key="retry" onClick={onRetry} className="mt-[18px] h-11 w-full bg-foreground text-[15px] text-background">
                {labels.retry}
              </Action>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
      <button
        type="button"
        aria-label={labels.dismiss}
        onClick={onDismiss}
        className={cn(
          "absolute -top-2 -right-2 grid size-7 cursor-pointer place-items-center rounded-full bg-muted text-muted-foreground ring-[3px] ring-background",
          "[transition:opacity_.15s,color_.15s,scale_.22s_cubic-bezier(.23,1,.32,1)] hover:text-foreground active:scale-[.92] motion-reduce:active:scale-100",
          "focus-visible:opacity-100 focus-visible:ring-foreground/80 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100",
          !front && !expanded && "hidden",
        )}
      >
        <X aria-hidden className="size-3.5" />
      </button>
    </motion.li>
  )
}

/** Title and second line. The new pair rolls in from below, the second line 45 ms behind. */
function Lines({ title, children, ref }: { title: string; children: ReactNode; ref?: Ref<HTMLDivElement> }) {
  const line = {
    in: { opacity: 0, y: 6, filter: "blur(2px)" },
    here: { opacity: 1, y: 0, filter: "blur(0px)" },
    out: { opacity: 0, y: -6, filter: "blur(2px)" },
  }
  return (
    <motion.div ref={ref} initial="in" animate="here" exit="out" transition={{ duration: 0.22, ease: EASE_OUT }}>
      <motion.p variants={line} transition={{ duration: 0.22, ease: EASE_OUT }} className="truncate text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">
        {title}
      </motion.p>
      {children && (
        <motion.div
          variants={line}
          transition={{ duration: 0.22, delay: 0.045, ease: EASE_OUT }}
          className="mt-0.5 truncate text-[13px] leading-[18px] text-muted-foreground tabular-nums"
        >
          {children}
        </motion.div>
      )}
    </motion.div>
  )
}

function Counted({ work, count }: { work: MotionValue<number>; count: ToastCount }) {
  const say = (n: number) =>
    `${count.verb} ${n.toLocaleString("en-US")} of ${count.total.toLocaleString("en-US")} ${count.unit}`
  const text = useTransform(work, (v) => say(Math.round(v * count.total)))
  return (
    // The longest line holds the width, so the toast does not grow with every digit.
    <span className="grid *:[grid-area:1/1]">
      <span aria-hidden className="invisible">
        {say(count.total)}
      </span>
      <motion.span>{text}</motion.span>
    </span>
  )
}

function Action({ onClick, className, children, ref }: { onClick: () => void; className: string; children: ReactNode; ref?: Ref<HTMLButtonElement> }) {
  return (
    <motion.button
      ref={ref}
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, filter: "blur(2px)", scale: 0.9 }}
      animate={{ opacity: 1, filter: "blur(0px)", scale: 1 }}
      exit={{ opacity: 0, filter: "blur(2px)", transition: { duration: 0.12 } }}
      whileTap={{ scale: 0.97, transition: { duration: 0.12, ease: EASE_OUT } }}
      transition={{ duration: 0.2, delay: 0.1, ease: EASE_OUT, scale: { ...SHAPE, delay: 0.09 } }}
      className={cn(
        "flex shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full font-semibold tracking-[-0.01em] whitespace-nowrap",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
        className,
      )}
    >
      {children}
    </motion.button>
  )
}

/** One ring: it spins while working, closes when done, then draws the mark. */
function StatusIcon({ status, color, reduce }: { status: Status; color: string; reduce: boolean }) {
  const working = status === "loading"
  const kick = useMotionValue(1)
  const was = useRef(status)
  useEffect(() => {
    if (was.current === status) return
    was.current = status
    if (status === "loading" || reduce) return kick.jump(1)
    // The result lands with a small knock.
    kick.jump(1.16)
    const run = animate(kick, 1, SHAPE)
    return () => run.stop()
  }, [status, kick, reduce])
  return (
    <motion.span className="relative size-10 shrink-0 transition-colors duration-300" style={{ color, scale: kick }}>
      <svg aria-hidden className="absolute inset-0 size-full opacity-20" fill="none" viewBox="0 0 32 32">
        <circle cx={16} cy={16} r={13} stroke="currentColor" strokeWidth={2.5} />
      </svg>
      <motion.svg
        aria-hidden
        className="absolute inset-0 size-full"
        fill="none"
        viewBox="0 0 32 32"
        animate={working ? { rotate: 360 } : { rotate: 0 }}
        transition={working ? { duration: 0.9, ease: "linear", repeat: Infinity } : NOW}
      >
        <motion.circle
          cx={16}
          cy={16}
          r={13}
          stroke="currentColor"
          strokeLinecap="round"
          strokeWidth={2.5}
          style={{ rotate: -90, transformOrigin: "16px 16px" }}
          initial={false}
          animate={{ pathLength: working ? 0.3 : 1 }}
          transition={{ duration: 0.35, ease: EASE_OUT }}
        />
      </motion.svg>
      <svg
        aria-hidden
        className="absolute inset-0 size-full"
        fill="none"
        viewBox="0 0 32 32"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={2.5}
      >
        <AnimatePresence initial={false}>
          {!working && (
            <motion.path
              key={status}
              d={status === "success" ? "M10.5 16.5l3.6 3.5 7.4-7.6" : "M16 10v7.5M16 21.6v.1"}
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.1 } }}
              transition={{ duration: status === "success" ? 0.25 : 0.2, delay: 0.2, ease: EASE_OUT }}
            />
          )}
        </AnimatePresence>
      </svg>
    </motion.span>
  )
}
