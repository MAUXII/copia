"use client"

// Rebuilt from Splitting Actions by Nitish Khagwal (https://x.com/nitishkmrk/status/2104845688052031566). Only the video was used.
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { AnimatePresence, motion, useAnimationFrame, useReducedMotion } from "motion/react"
import { Check, X } from "lucide-react"
import { cn } from "@/lib/utils"

export type SplitAction = {
  label: string
  /** Icon, drawn at 1.25em. */
  icon?: ReactNode
  /** Puts the icon on a disc of this colour. */
  color?: string
  /** A picture in place of the icon. */
  image?: string
  /** What the button splits into. Leave it out on the last step. */
  options?: SplitAction[]
  /** Said once it is picked. Defaults to the label. */
  done?: string
  onSelect?: () => void
}

export type SplittingActionsProps = {
  /** The buttons at rest. One to three work best. */
  actions: SplitAction[]
  /** Called with every step that led to the choice, first to last. */
  onSelect?: (path: SplitAction[]) => void
  /** How long the answer stays before the buttons come back, in ms. */
  doneDuration?: number
  /** Springiness: 0 glides, 1 overshoots a lot. */
  bounce?: number
  /** How far two buttons still pull at each other, in em. */
  goo?: number
  /** Accessible name of the round button that goes one step back. */
  backLabel?: string
  /** The buttons. A light grey on a light page and a dark one on a dark page when left out. */
  color?: string
  /** Words and icons. Follows the theme when left out. */
  textColor?: string
  /** Icons on a coloured disc. */
  iconColor?: string
  /** The disc behind the tick when something is picked. */
  doneColor?: string
  className?: string
}

type Face = { key: string; kind: "action" | "back" | "done"; action?: SplitAction }
type Slot = { id: number; face: Face; from?: number }
type View = { live: Slot[]; dying: (Slot & { into: number })[]; path: number[]; right: boolean }
type Spring = { v: number; vel: number }
type Body = { x: Spring; w: Spring; h: Spring }
type Pill = { x0: number; x1: number; h: number }

const HEIGHT = 3
const GAP = 0.45

const at = (actions: SplitAction[], path: number[]) => path.reduce<SplitAction[]>((list, i) => list[i]?.options ?? [], actions)
const steps = (actions: SplitAction[], path: number[]) => path.map((i, n) => at(actions, path.slice(0, n))[i])

function faces(actions: SplitAction[], path: number[], right: boolean): Face[] {
  const list: Face[] = at(actions, path).map((action, i) => ({ key: `${path.join(".")}/${i}`, kind: "action", action }))
  if (!path.length) return list
  const back: Face = { key: "back", kind: "back" }
  return right ? [...list, back] : [back, ...list]
}

/** Distance from (x, y) to a lying pill centred on y = 0. */
function reach({ x0, x1, h }: Pill, x: number, y: number) {
  const r = Math.min(h, (x1 - x0) / 2)
  const qx = Math.abs(x - (x0 + x1) / 2) - (x1 - x0) / 2 + r
  const qy = y - h + r
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r
}

/**
 * All pills sit on one line, so their liquid outline is one height for every x. This finds that height
 * by halving, and returns the outline as a path: no blur, so the edge stays sharp and can carry a line.
 */
function outline(pills: Pill[], goo: number) {
  const top = Math.max(...pills.map((p) => p.h)) * 1.4
  const field = (x: number, y: number) => {
    let d = 1e9
    for (const p of pills) {
      const e = reach(p, x, y)
      const k = goo * Math.min(1, p.h / (top * 0.6))
      const m = Math.max(k - Math.abs(d - e), 0) / k
      d = Math.min(d, e) - (m * m * k) / 4
    }
    return d
  }
  const height = (x: number) => {
    if (field(x, 0) >= 0) return 0
    let [a, b] = [0, top]
    for (let i = 0; i < 11; i++) {
      const y = (a + b) / 2
      if (field(x, y) < 0) a = y
      else b = y
    }
    return a
  }
  const xs: number[] = []
  const [from, to] = [Math.min(...pills.map((p) => p.x0)) - goo, Math.max(...pills.map((p) => p.x1)) + goo]
  for (let x = from; x <= to; x += 2) xs.push(x)
  for (const { x0, x1, h } of pills)
    for (let i = 0; i <= 10; i++) {
      const inset = h * (1 - Math.cos((i / 10) * 1.3))
      xs.push(x0 + inset, x1 - inset)
    }
  xs.sort((a, b) => a - b)
  let d = ""
  let run: [number, number][] = []
  /** The exact end of a run, between a point outside and one inside, with a few points round it. */
  const edge = (out: number, inside: number) => {
    for (let i = 0; i < 12; i++) {
      const mid = (out + inside) / 2
      if (field(mid, 0) < 0) inside = mid
      else out = mid
    }
    return inside
  }
  const close = () => {
    if (run.length > 1) d += `M${run.map(([x, h]) => `${x.toFixed(2)} ${(-h).toFixed(2)}`).join("L")}L${run.reverse().map(([x, h]) => `${x.toFixed(2)} ${h.toFixed(2)}`).join("L")}Z`
    run = []
  }
  let last = xs[0]
  for (const x of xs) {
    const h = height(x)
    if (h && !run.length) {
      const e = edge(last, x)
      run.push([e, 0])
      for (const f of [0.03, 0.12, 0.3, 0.6]) run.push([e + (x - e) * f, height(e + (x - e) * f)])
    }
    if (h) run.push([x, h])
    else if (run.length) {
      const e = edge(x, last)
      for (const f of [0.4, 0.7, 0.88, 0.97]) run.push([last + (e - last) * f, height(last + (e - last) * f)])
      run.push([e, 0])
      close()
    }
    last = x
  }
  close()
  return d
}

/** The reader's wish for less motion, known only after the first paint so server and browser agree. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/**
 * Buttons that split into their next choices in place, like drops, and run back together. The far one
 * turns into the way back, so nothing ever opens over the page.
 */
export function SplittingActions({
  actions,
  onSelect,
  doneDuration = 1900,
  bounce = 0.35,
  goo = 0.7,
  backLabel = "Back",
  color,
  textColor,
  iconColor = "#0a0a0b",
  doneColor = "#1ee36b",
  className,
}: SplittingActionsProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const paths = useRef<(SVGPathElement | null)[]>([])
  const els = useRef(new Map<number, HTMLElement>())
  const inner = useRef(new Map<number, HTMLElement>())
  const bodies = useRef(new Map<number, Body>())
  const aim = useRef(new Map<number, { x: number; w: number }>())
  const ids = useRef(actions.length)
  const held = useRef<number | null>(null)
  const turned = useRef(0)
  const awake = useRef(true)
  /** False until the first outline is there. Plain pills stand in, so the row is never empty. */
  const [drawn, setDrawn] = useState(false)
  const em = useRef(16)
  const [view, setView] = useState<View>(() => ({ live: faces(actions, [], true).map((face, id) => ({ id, face })), dying: [], path: [], right: true }))
  const done = view.live[0]?.face.kind === "done" ? view.live[0].face.action : undefined

  /** Turns the row into `next`. `keep` says which slot becomes which new one; the rest bud or run back in. */
  const turn = useCallback((next: Face[], keep: Map<number, Slot>, path: number[], right: boolean) => {
    setView((v) => {
      const kept = new Set([...keep.values()].map((s) => s.id))
      const near = (order: number, list: [number, Slot][]) => list.reduce((a, b) => (Math.abs(b[0] - order) < Math.abs(a[0] - order) ? b : a))[1].id
      const target = [...keep.entries()]
      const back = next.findIndex((f) => f.kind === "back")
      const live = next.map((face, i): Slot => {
        const slot = keep.get(i)
        return slot ? { id: slot.id, face } : { id: ids.current++, face, from: keep.get(back)?.id ?? near(i, target) }
      })
      const dying = v.live.flatMap((s, i) => (kept.has(s.id) ? [] : [{ ...s, into: near(i, target.map(([, slot]) => [v.live.findIndex((l) => l.id === slot.id), slot])) }]))
      // Whoever was running into a pill that leaves now follows it.
      const went = new Map(dying.map((s) => [s.id, s.into]))
      return { live, dying: [...v.dying.map((s) => ({ ...s, into: went.get(s.into) ?? s.into })), ...dying], path, right }
    })
  }, [])

  const goBack = useCallback(() => {
    const { live, path, right } = view
    if (!path.length || done) return
    const up = path.slice(0, -1)
    const next = faces(actions, up, right)
    const shift = up.length && !right ? 1 : 0
    const from = path[path.length - 1] + shift
    const [anchor, round] = right ? [live[0], live[live.length - 1]] : [live[live.length - 1], live[0]]
    const keep = new Map([[from, anchor]])
    // The round button turns back into the neighbour it came from, or stays round one step up.
    const other = up.length ? next.findIndex((f) => f.kind === "back") : from + (right ? 1 : -1)
    if (next[other]) keep.set(other, round)
    turn(next, keep, up, right)
  }, [view, actions, done, turn])

  const press = (slot: Slot) => {
    turned.current = performance.now()
    const { live, path } = view
    if (slot.face.kind === "back") return goBack()
    const action = slot.face.action
    if (slot.face.kind === "done" || !action) return
    const deep = path.length > 0
    const index = live.indexOf(slot) - (deep && !view.right ? 1 : 0)
    const trail = [...path, index]
    if (!action.options?.length) {
      action.onSelect?.()
      onSelect?.(steps(actions, trail))
      return turn([{ key: `done${trail}`, kind: "done", action }], new Map([[0, slot]]), trail, view.right)
    }
    const right = deep ? view.right : index < actions.length / 2
    const next = faces(actions, trail, right)
    const keep = new Map([[right ? 0 : next.length - 1, slot]])
    const round = deep ? live.find((s) => s.face.kind === "back") : live[index + (right ? 1 : -1)]
    if (round) keep.set(right ? next.length - 1 : 0, round)
    turn(next, keep, trail, right)
  }

  // The answer stays for a moment, then the same pill splits into the first buttons again.
  useEffect(() => {
    if (!done) return
    const timer = setTimeout(() => turn(faces(actions, [], true), new Map([[view.path[0], view.live[0]]]), [], true), doneDuration)
    return () => clearTimeout(timer)
  }, [done, view, actions, doneDuration, turn])

  const layout = useCallback(() => {
    const el = root.current
    if (!el) return
    const unit = (em.current = parseFloat(getComputedStyle(el).fontSize))
    const widths = view.live.map((s) => inner.current.get(s.id)?.offsetWidth ?? HEIGHT * unit)
    const total = widths.reduce((a, b) => a + b, 0) + GAP * unit * (widths.length - 1)
    el.style.width = `${total}px`
    let x = -total / 2
    aim.current.clear()
    view.live.forEach((slot, i) => {
      const goal = { x: x + widths[i] / 2, w: widths[i] }
      aim.current.set(slot.id, goal)
      x += widths[i] + GAP * unit
      if (bodies.current.has(slot.id)) return
      const mother = slot.from === undefined ? undefined : bodies.current.get(slot.from)
      const start = (v: number): Spring => ({ v, vel: 0 })
      bodies.current.set(slot.id, mother ? { x: start(mother.x.v), w: start(unit * 2), h: start(unit * 0.5) } : { x: start(goal.x), w: start(goal.w), h: start((HEIGHT * unit) / 2) })
    })
    awake.current = true
  }, [view])

  useLayoutEffect(() => {
    layout()
    const el = root.current
    if (!el) return
    const watch = new ResizeObserver(layout)
    watch.observe(el)
    inner.current.forEach((node) => watch.observe(node))
    return () => watch.disconnect()
  }, [layout])

  useAnimationFrame((_, delta) => {
    if (!awake.current) return
    const unit = em.current
    const dt = Math.min(delta, 34) / 1000
    const k = 330
    const c = 2 * Math.sqrt(k) * (1 - 0.72 * bounce)
    let moving = false
    const move = (s: Spring, to: number) => {
      if (reduce) return void Object.assign(s, { v: to, vel: 0 })
      for (let i = 0; i < 4; i++) {
        s.vel += ((to - s.v) * k - s.vel * c) * (dt / 4)
        s.v += s.vel * (dt / 4)
      }
      if (Math.abs(to - s.v) > 0.04 || Math.abs(s.vel) > 1) moving = true
      else Object.assign(s, { v: to, vel: 0 })
    }
    const pills: Pill[] = []
    const gone: number[] = []
    const place = (id: number, x: number, w: number, h: number) => {
      const body = bodies.current.get(id)
      if (!body) return
      move(body.x, x)
      move(body.w, w)
      move(body.h, h)
      const [half, tall] = [Math.max(body.w.v, unit * 0.4) / 2, Math.max(body.h.v, 0.5)]
      if (tall > unit * 0.12) pills.push({ x0: body.x.v - half, x1: body.x.v + half, h: tall })
      const el = els.current.get(id)
      if (!el) return
      el.style.width = `${half * 2}px`
      el.style.height = `${tall * 2}px`
      el.style.transform = `translate(${body.x.v - half}px, -50%)`
    }
    for (const s of view.live) {
      const goal = aim.current.get(s.id)
      const push = held.current === s.id ? unit * 0.09 : 0
      if (goal) place(s.id, goal.x, goal.w + push * 2, (HEIGHT * unit) / 2 + push)
    }
    for (const s of view.dying) {
      const home = bodies.current.get(s.into)
      if (home) place(s.id, home.x.v, unit, 0)
      if (!home || reduce || (bodies.current.get(s.id)?.h.v ?? 0) < unit * 0.14) gone.push(s.id)
    }
    if (gone.length) {
      gone.forEach((id) => bodies.current.delete(id))
      setView((v) => ({ ...v, dying: v.dying.filter((s) => !gone.includes(s.id)) }))
    }
    if (!pills.length) return
    const d = outline(pills, Math.max(goo, 0.05) * unit)
    paths.current.forEach((p) => p?.setAttribute("d", d))
    if (!drawn) setDrawn(true)
    if (!moving && !gone.length) awake.current = false
  })

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape" && view.path.length) {
      e.stopPropagation()
      goBack()
    }
    const way = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (!way) return
    e.preventDefault()
    const order = view.live.map((s) => els.current.get(s.id))
    order[(order.indexOf(document.activeElement as HTMLElement) + way + order.length) % order.length]?.focus()
  }

  const soft = { opacity: 0, filter: "blur(.35em)", scale: 0.9 }
  const id = `split${useId().replace(/\W/g, "")}`
  const line = (i: number) => (el: SVGPathElement | null) => void (paths.current[i] = el)
  const says = (face: Face) => (face.kind === "back" ? backLabel : face.kind === "done" ? (face.action?.done ?? face.action?.label) : face.action?.label)
  const shape = (face: Face) =>
    cn(
      "flex h-[3em] items-center gap-[.55em] whitespace-nowrap [&_svg]:size-[1.25em] [&_svg]:shrink-0",
      face.kind === "back" ? "w-[3em] justify-center" : face.action?.color || face.action?.image || face.kind === "done" ? "pr-[1.2em] pl-[.3em]" : "pr-[1.15em] pl-[.85em]",
    )
  const look = (face: Face) => (
    <>
      {face.kind === "back" ? (
        <X strokeWidth={2.6} />
      ) : face.kind === "done" ? (
        <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 420, damping: 16 }} className="grid size-[2.4em] place-items-center rounded-full" style={{ background: doneColor, color: iconColor }}>
          <Check strokeWidth={2.8} />
        </motion.span>
      ) : face.action?.image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={face.action.image} alt="" draggable={false} className="size-[2.4em] rounded-full object-cover" />
      ) : face.action?.color ? (
        <span className="grid size-[2.4em] place-items-center rounded-full" style={{ background: face.action.color, color: iconColor }}>
          {face.action.icon}
        </span>
      ) : (
        face.action?.icon
      )}
      {face.kind !== "back" && says(face)}
    </>
  )
  const slots: (Slot & { into?: number })[] = [...view.dying, ...view.live]
  return (
    <div
      ref={root}
      role="group"
      onKeyDown={onKeyDown}
      className={cn(
        "relative h-[3em] max-w-none shrink-0 [line-height:1] text-[16px] font-medium tracking-[-.01em] text-foreground select-none [--pill:#f8f8f9] [--rim:rgb(0_0_0/.14)] [--shine:#fff] [--under:rgb(0_0_0/.07)] dark:[--pill:#232327] dark:[--rim:rgb(255_255_255/.13)] dark:[--shine:rgb(255_255_255/.16)] dark:[--under:rgb(0_0_0/.4)]",
        className,
      )}
      style={{ ...(color && { "--pill": color }), ...(textColor && { color: textColor }) } as CSSProperties}
    >
      {!drawn && (
        <div aria-hidden className="absolute inset-0 flex justify-center gap-[.45em]">
          {view.live.map((slot) => (
            <span key={slot.id} className={cn("shrink-0 rounded-full bg-(--pill) shadow-[0_0_0_.5px_var(--rim)]", shape(slot.face))}>
              {look(slot.face)}
            </span>
          ))}
        </div>
      )}
      <svg aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 size-px overflow-visible [filter:drop-shadow(0_.12em_.2em_var(--under))]">
        <clipPath id={id}>
          <path ref={line(0)} />
        </clipPath>
        <path ref={line(1)} fill="var(--pill)" stroke="var(--rim)" strokeWidth="1" strokeLinejoin="round" />
        {/* Light on the upper lip and a little shade on the lower one, kept inside the outline */}
        <g clipPath={`url(#${id})`}>
          <path ref={line(2)} fill="none" stroke="var(--under)" strokeWidth="5" strokeLinejoin="round" transform="translate(0 -2.5)" style={{ filter: "blur(3px)" }} />
          <path ref={line(3)} fill="none" stroke="var(--shine)" strokeWidth="2.5" strokeLinejoin="round" transform="translate(0 1.2)" style={{ filter: "blur(.6px)" }} />
        </g>
      </svg>
      <div className="absolute top-1/2 left-1/2">
        {slots.map((slot) => {
          const { face, into } = slot
          const { action } = face
          const label = says(face)
          return (
            <button
              key={slot.id}
              ref={(el) => void (el ? els.current.set(slot.id, el) : els.current.delete(slot.id))}
              type="button"
              inert={into !== undefined}
              aria-label={label}
              aria-expanded={action?.options && face.kind === "action" ? false : undefined}
              // The second half of a double click would land on a choice nobody has read yet.
              onClick={(e) => (e.detail < 2 || performance.now() - turned.current > 260) && press(slot)}
              onPointerDown={() => {
                held.current = slot.id
                awake.current = true
                const free = () => {
                  held.current = null
                  awake.current = true
                }
                addEventListener("pointerup", free, { once: true })
                addEventListener("pointercancel", free, { once: true })
              }}
              className={cn(
                "absolute top-0 left-0 cursor-pointer touch-manipulation overflow-hidden rounded-full outline-offset-2 outline-ring [-webkit-tap-highlight-color:transparent] focus-visible:outline-2",
                into !== undefined ? "z-0" : slot.from !== undefined ? "z-[1]" : "z-[2]",
              )}
              style={{ height: "3em" }}
            >
              <AnimatePresence initial={slot.from !== undefined}>
                {into === undefined && (
                  <motion.span
                    key={face.key}
                    ref={(el) => {
                      if (el) inner.current.set(slot.id, el)
                    }}
                    initial={reduce ? { opacity: 0 } : soft}
                    animate={{ opacity: 1, filter: "blur(0em)", scale: 1 }}
                    exit={reduce ? { opacity: 0 } : soft}
                    transition={{ duration: reduce ? 0.12 : 0.24, ease: "easeOut" }}
                    className={cn("absolute top-1/2 left-0 -mt-[1.5em] w-max origin-[1.5em_50%]", shape(face))}
                  >
                    {look(face)}
                  </motion.span>
                )}
              </AnimatePresence>
            </button>
          )
        })}
      </div>
      <span role="status" className="sr-only">
        {done ? (done.done ?? done.label) : ""}
      </span>
    </div>
  )
}
