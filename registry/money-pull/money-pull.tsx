"use client"

// Rebuilt from a money drag by Martin Strba (https://x.com/m_strba/status/2103104160472129847). Only the video was used.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { AnimatePresence, animate, motion, useReducedMotion } from "motion/react"
import { Check, ChevronDown, ChevronRight } from "lucide-react"
import { cn } from "@/lib/utils"

export type MoneyPerson = {
  id: string
  name: string
  photo: string
  /** What they have at the start. */
  balance: number
}

export type MoneyPullProps = {
  /** The person who pays. */
  me: MoneyPerson
  /** One to three people who can be paid. */
  people: MoneyPerson[]
  /** The sums to choose from. */
  amounts?: number[]
  /** The sum that is picked at first. */
  startAmount?: number
  /** Sign in front of every sum. */
  currency?: string
  /** Let go between two people and the drop splits in two. */
  split?: boolean
  /** How far the drop can be pulled before its neck breaks. 100 is where it rests. */
  stretch?: number
  /** How close to a face the drop has to be, on the same scale. */
  reach?: number
  /** Called when money lands: who got it, and how much each. */
  onSend?: (ids: string[], each: number) => void
  /** Called when a payment is taken back. */
  onUndo?: (id: string, amount: number) => void
  /** The liquid. Light grey on a light page and dark grey on a dark one when left out. */
  color?: string
  /** The small sign with what somebody got. The text colour of the theme when left out. */
  gotColor?: string
  /** The sum when you do not have that much. */
  errorColor?: string
  className?: string
}

// Everything is drawn on a stage of 460 by 300 units, and 1em is 10 units.
const W = 460
const H = 300
const ME = { x: 80, y: 136, r: 54 }
const REST = 106
const SPOTS: Record<number, [number, number][]> = { 1: [[372, 136]], 2: [[376, 58], [376, 204]], 3: [[380, 42], [380, 140], [380, 238]] }

type Drop = { x: number; y: number; vx: number; vy: number; r: number; vr: number; to: string; from?: string; sum: number; label: number }

const melt = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - (h * h * k) / 4
}

/** The edge of a distance field as a path: marching squares, then the crossings are joined into loops. */
function outline(field: (x: number, y: number) => number, w: number, h: number, step: number) {
  const cols = Math.ceil(w / step) + 1
  const rows = Math.ceil(h / step) + 1
  const v = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) v[j * cols + i] = field(i * step, j * step)
  const next = new Map<number, number>()
  const points = new Map<number, [number, number]>()
  // An edge is known by its first corner, times two, plus one when it goes down.
  const cross = (id: number) => {
    if (!points.has(id)) {
      const at = id >> 1
      const down = id & 1
      const t = (v[at] / (v[at] - v[at + (down ? cols : 1)])) * step
      points.set(id, [(at % cols) * step + (down ? 0 : t), Math.floor(at / cols) * step + (down ? t : 0)])
    }
    return id
  }
  for (let j = 0; j < rows - 1; j++)
    for (let i = 0; i < cols - 1; i++) {
      const n = j * cols + i
      const code = (v[n] < 0 ? 1 : 0) | (v[n + 1] < 0 ? 2 : 0) | (v[n + cols + 1] < 0 ? 4 : 0) | (v[n + cols] < 0 ? 8 : 0)
      if (!code || code === 15) continue
      const [T, R, B, L] = [n * 2, (n + 1) * 2 + 1, (n + cols) * 2, n * 2 + 1]
      const go = (a: number, b: number) => next.set(cross(a), cross(b))
      if (code === 1 || code === 5) go(T, L)
      if (code === 4 || code === 5) go(B, R)
      if (code === 2 || code === 10) go(R, T)
      if (code === 8 || code === 10) go(L, B)
      if (code === 14) go(L, T)
      if (code === 13) go(T, R)
      if (code === 11) go(R, B)
      if (code === 7) go(B, L)
      if (code === 3) go(R, L)
      if (code === 12) go(L, R)
      if (code === 6) go(B, T)
      if (code === 9) go(T, B)
    }
  let d = ""
  while (next.size) {
    const loop: [number, number][] = []
    let at = next.keys().next().value as number
    for (let to = next.get(at); to !== undefined; to = next.get(at)) {
      loop.push(points.get(at)!)
      next.delete(at)
      at = to
    }
    // Curves through the middle of each piece hide the grid.
    const mid = (i: number) => `${((loop[i][0] + loop[(i + 1) % loop.length][0]) / 2).toFixed(2)} ${((loop[i][1] + loop[(i + 1) % loop.length][1]) / 2).toFixed(2)}`
    d += `M${mid(loop.length - 1)}${loop.map((p, i) => `Q${p[0].toFixed(2)} ${p[1].toFixed(2)} ${mid(i)}`).join("")}Z`
  }
  return d
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** A number that counts to its next value. */
function Count({ value, sign }: { value: number; sign: string }) {
  const el = useRef<HTMLSpanElement>(null)
  const shown = useRef(value)
  const reduce = useStill()
  useEffect(() => {
    const run = animate(shown.current, value, {
      duration: reduce ? 0 : 0.5,
      ease: "easeOut",
      onUpdate: (n) => {
        shown.current = n
        if (el.current) el.current.textContent = sign + (n === value ? n : Math.round(n)).toLocaleString("en-US")
      },
    })
    return () => run.stop()
  }, [value, sign, reduce])
  return (
    <span ref={el} className="tabular-nums">
      {sign + value.toLocaleString("en-US")}
    </span>
  )
}

/**
 * Pay a friend by pulling a drop of money out of your own face. The drop hangs on a neck that gets thin and
 * breaks, then melts into whoever is close. Between two friends it reaches for both, and splits.
 */
export function MoneyPull({
  me,
  people: all,
  amounts = [20, 56, 120, 300],
  startAmount = 56,
  currency = "$",
  split = true,
  stretch = 190,
  reach = 30,
  onSend,
  onUndo,
  color,
  gotColor,
  errorColor = "#ff5a4f",
  className,
}: MoneyPullProps) {
  const reduce = useStill()
  const people = useMemo(() => all.slice(0, 3), [all])
  const spots = SPOTS[people.length] ?? SPOTS[1]
  const face = people.length === 1 ? 58 : people.length === 2 ? 50 : 35
  const [amount, setAmount] = useState(startAmount)
  const [menu, setMenu] = useState(false)
  const [got, setGot] = useState<Record<string, number[]>>({})
  const [held, setHeld] = useState(false)
  const [near, setNear] = useState<string[]>([])
  const [said, setSaid] = useState("")
  const paid = Object.values(got).flat().reduce((a, b) => a + b, 0)
  const short = amount > me.balance - paid

  const root = useRef<HTMLDivElement>(null)
  const path = useRef<SVGPathElement>(null)
  const grip = useRef<HTMLButtonElement>(null)
  const chip = useRef<HTMLDivElement>(null)
  const faces = useRef<(HTMLDivElement | null)[]>([])
  const labels = useRef<(HTMLSpanElement | null)[]>([])
  const size = 26 + 12 * Math.sqrt(amount / Math.max(...amounts))
  const sim = useRef({
    main: { x: ME.x + REST, y: ME.y, vx: 0, vy: 0, r: size, vr: 0 },
    wait: 0,
    tied: true,
    tail: 0,
    hand: null as { x: number; y: number; dx: number; dy: number } | null,
    fly: [] as Drop[],
    swell: people.map(() => ({ x: 0, v: 0 })),
    near: [] as number[],
    // How far the drop reaches out for two friends at once, 0 to 1
    arms: 0,
    frame: 0,
    last: 0,
    clock: 0,
    // Money that is on its way counts as gone.
    flying: 0,
  })
  const live = useRef({ size, short, onSend, onUndo, amount, left: 0 })
  useLayoutEffect(() => {
    live.current = { size, short, onSend, onUndo, amount, left: me.balance - paid }
  })

  const spot = useCallback(
    (i: number, clock: number) => ({ x: spots[i][0], y: spots[i][1] + (reduce ? 0 : Math.sin(clock * 1.3 + i * 2.1) * 2.6), r: face + sim.current.swell[i].x }),
    [spots, face, reduce],
  )

  const land = useCallback((drop: { to: string; from?: string; sum: number }) => {
    if (drop.from) return setGot((g) => ({ ...g, [drop.from!]: (g[drop.from!] ?? []).slice(0, -1) }))
    sim.current.flying -= drop.sum
    setGot((g) => ({ ...g, [drop.to]: [...(g[drop.to] ?? []), drop.sum] }))
  }, [])

  const paint = useCallback(() => {
    const s = sim.current
    const { main: m } = s
    const dx = m.x - ME.x
    const dy = m.y - ME.y
    const far = Math.hypot(dx, dy) || 1
    const [ux, uy] = [dx / far, dy / far]
    const pulled = Math.min(1, Math.max(0, (far - REST) / (stretch - REST)))
    const thick = 22
    const thin = s.tied ? thick * (1 - pulled) ** 0.75 + 1 : 0
    const friends = people.map((_, i) => spot(i, s.clock))
    const field = (x: number, y: number) => {
      const px = x - ME.x
      const py = y - ME.y
      let d = Math.hypot(px, py) - ME.r
      if (s.tied && m.r > 6) {
        const along = Math.min(far, Math.max(0, px * ux + py * uy))
        const u = Math.abs((along / far) * 2 - 1) ** 3
        d = melt(d, Math.hypot(px - along * ux, py - along * uy) - (thin + (thick - thin) * u) * Math.min(1, m.r / 20), 26)
      } else if (s.tail > 0.02) {
        // What is left of the neck: a tip on each side, and a bead between them
        const tip = 46 + 22 * s.tail
        d = melt(d, Math.hypot(px - ux * tip, py - uy * tip) - 9 * s.tail, 22)
        d = Math.min(d, Math.hypot(px - ux * far * 0.56, py - uy * far * 0.56) - 4.5 * s.tail)
      }
      if (m.r > 1) d = melt(d, Math.hypot(x - m.x, y - m.y) - m.r, 24)
      let e = 1e3
      for (const f of friends) e = Math.min(e, Math.hypot(x - f.x, y - f.y) - f.r)
      if (e < 90) {
        if (m.r > 1 && !s.tied) e = melt(e, Math.hypot(x - m.x, y - m.y) - m.r, 34 + 46 * s.arms)
        for (const o of s.fly) e = melt(e, Math.hypot(x - o.x, y - o.y) - o.r, 34)
      } else for (const o of s.fly) e = Math.min(e, Math.hypot(x - o.x, y - o.y) - o.r)
      return Math.min(d, e)
    }
    path.current?.setAttribute("d", outline(field, W, H, 4))
    const put = (el: HTMLElement | null, x: number, y: number, scale = 1) => el && (el.style.transform = `translate(${x / 10}em, ${y / 10}em) translate(-50%, -50%) scale(${scale})`)
    put(grip.current, m.x, m.y, Math.max(0.01, m.r / 34))
    friends.forEach((f, i) => put(faces.current[i], f.x, f.y, f.r / face))
    labels.current.forEach((el, i) => {
      const o = s.fly.find((f) => f.label === i)
      if (!el) return
      el.style.opacity = o ? "1" : "0"
      if (o) {
        el.textContent = currency + o.sum
        put(el, o.x, o.y)
      }
    })
  }, [people, spot, stretch, face, currency])

  useLayoutEffect(() => {
    paint()
    root.current!.style.visibility = "visible"
  }, [paint])

  useEffect(() => {
    const s = sim.current
    const pull = (o: { x: number; y: number; vx: number; vy: number }, x: number, y: number, k: number, c: number, dt: number) => {
      for (let i = 0; i < 2; i++) {
        o.vx += ((x - o.x) * k - o.vx * c) * (dt / 2)
        o.vy += ((y - o.y) * k - o.vy * c) * (dt / 2)
        o.x += o.vx * (dt / 2)
        o.y += o.vy * (dt / 2)
      }
    }
    const step = (now: number) => {
      s.frame = requestAnimationFrame(step)
      const dt = Math.min(0.032, (now - (s.last || now - 16)) / 1000)
      s.last = now
      s.clock += dt
      const { main: m } = s
      const { size: big } = live.current
      if (s.wait > 0) {
        s.wait -= dt
        Object.assign(m, { x: ME.x + 10, y: ME.y, vx: 0, vy: 0, r: 0, vr: 0 })
        s.tied = true
        s.tail *= Math.exp(-dt * 9)
      } else {
        // Between two friends it waits beside them, so its words stay in the open
        const beside = s.near.length > 1 ? Math.min(...s.near.map((i) => spots[i][0])) - face - 35 : W
        if (s.hand) pull(m, Math.min(s.hand.x, beside), s.hand.y, 900, 48, dt)
        else pull(m, ME.x + REST, ME.y, 190, 15, dt)
        m.vr += ((big - m.r) * 240 - m.vr * 18) * dt
        m.r = Math.max(0, m.r + m.vr * dt)
        const far = Math.hypot(m.x - ME.x, m.y - ME.y)
        if (s.tied && far > stretch) {
          s.tied = false
          s.tail = 1
        } else if (!s.tied && far < REST * 1.25) s.tied = true
        s.tail *= Math.exp(-dt * 8)
      }
      s.arms += ((s.near.length > 1 ? 1 : 0) - s.arms) * Math.min(1, dt * 10)
      s.swell.forEach((w, i) => {
        const to = s.near.includes(i) ? 3 : 0
        w.v += ((to - w.x) * 320 - w.v * 17) * dt
        w.x += w.v * dt
      })
      s.fly = s.fly.filter((o) => {
        const i = people.findIndex((p) => p.id === o.to)
        const goal = i < 0 ? ME : spot(i, s.clock)
        pull(o, goal.x, goal.y, 210, 25, dt)
        const left = Math.hypot(goal.x - o.x, goal.y - o.y)
        if (left < goal.r) o.r += (Math.min(o.r, goal.r - 12) - o.r) * Math.min(1, dt * 14)
        if (left > 12) return true
        if (i >= 0) s.swell[i].v += 130
        land(o)
        return false
      })
      paint()
    }
    s.frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(s.frame)
  }, [paint, people, spot, spots, face, stretch, land])

  /** Everybody the drop could go to from here. Two when it sits between them. */
  const around = () => {
    const s = sim.current
    if (live.current.short) return []
    // Where the hand is, not the drop: that one may still be on its way
    const at = s.hand ?? s.main
    const list = people
      .map((_, i) => ({ i, gap: Math.hypot(at.x - spots[i][0], at.y - spots[i][1]) - face - s.main.r }))
      .filter((p) => p.gap < reach)
      .sort((a, b) => a.gap - b.gap)
    return split && list.length > 1 && list[1].gap - list[0].gap < 30 ? [list[0].i, list[1].i] : list.slice(0, 1).map((p) => p.i)
  }
  const refuse = () => {
    setSaid("You do not have that much")
    if (chip.current) animate(chip.current, { x: reduce ? 0 : [0, -5, 5, -3, 3, 0] }, { duration: 0.4 })
  }
  const send = (to: number[]) => {
    const s = sim.current
    const now = live.current
    if (s.wait > 0) return
    if (now.amount > now.left - s.flying) return refuse()
    const each = now.amount / to.length
    const used = new Set(s.fly.map((f) => f.label))
    const free = [0, 1, 2, 3, 4, 5].filter((n) => !used.has(n))
    to.forEach((i, n) => {
      s.flying += each
      const drop = { x: s.main.x, y: s.main.y, vx: s.main.vx, vy: s.main.vy, r: s.main.r / Math.sqrt(to.length), vr: 0, to: people[i].id, sum: each, label: free[n] ?? 0 }
      if (reduce) land(drop)
      else s.fly.push(drop)
    })
    setSaid(`${currency}${each} sent to ${to.map((i) => people[i].name).join(" and ")}`)
    now.onSend?.(to.map((i) => people[i].id), each)
    if (reduce) Object.assign(s.main, { x: ME.x + REST, y: ME.y, vx: 0, vy: 0 })
    else s.wait = 0.42
  }
  const undo = (i: number) => {
    const { id, name } = people[i]
    const sum = got[id]?.at(-1)
    // One at a time: the list is only shortened when the drop is back
    if (!sum || sim.current.fly.some((f) => f.from === id)) return
    const drop = { x: spots[i][0], y: spots[i][1], vx: 0, vy: 0, r: size * 0.9, vr: 0, to: "", from: id, sum, label: 5 }
    if (reduce) land(drop)
    else sim.current.fly.push(drop)
    setSaid(`Took ${currency}${sum} back from ${name}`)
    onUndo?.(id, sum)
  }

  const grab = (e: PointerEvent<HTMLButtonElement>) => {
    const s = sim.current
    if (e.button || s.hand || s.wait > 0) return
    const id = e.pointerId
    const place = (p: { clientX: number; clientY: number }) => {
      const r = root.current!.getBoundingClientRect()
      return { x: ((p.clientX - r.left) / r.width) * W, y: ((p.clientY - r.top) / r.height) * H }
    }
    const at = place(e)
    s.hand = { x: s.main.x, y: s.main.y, dx: s.main.x - at.x, dy: s.main.y - at.y }
    setHeld(true)
    setMenu(false)
    let moved = false
    const move = (p: globalThis.PointerEvent) => {
      if (p.pointerId !== id || !s.hand) return
      const to = place(p)
      s.hand.x = Math.min(W - 36, Math.max(36, to.x + s.hand.dx))
      s.hand.y = Math.min(H - 36, Math.max(36, to.y + s.hand.dy))
      moved ||= Math.hypot(to.x - at.x, to.y - at.y) > 4
      const list = around()
      if (list.join() !== s.near.join()) {
        s.near = list
        setNear(list.map((i) => people[i].id))
      }
    }
    const end = (p: globalThis.PointerEvent | globalThis.KeyboardEvent) => {
      if ("key" in p ? p.key !== "Escape" : p.pointerId !== id) return
      const to = p.type === "pointerup" && moved ? around() : []
      s.hand = null
      s.near = []
      setNear([])
      setHeld(false)
      if (to.length) send(to)
      else if (p.type === "pointerup" && live.current.short && moved) refuse()
      else if (!moved) s.main.vx += 260
      window.removeEventListener("pointermove", move)
      for (const name of ["pointerup", "pointercancel", "keydown"] as const) window.removeEventListener(name, end)
    }
    window.addEventListener("pointermove", move)
    for (const name of ["pointerup", "pointercancel", "keydown"] as const) window.addEventListener(name, end)
  }
  const keys = (e: KeyboardEvent) => {
    const by = e.key === "ArrowUp" ? 1 : e.key === "ArrowDown" ? -1 : 0
    if (!by) return
    e.preventDefault()
    setAmount(amounts[Math.min(amounts.length - 1, Math.max(0, amounts.indexOf(amount) + by))])
  }

  useEffect(() => {
    if (!menu) return
    const close = (e: Event) => {
      if (e instanceof globalThis.KeyboardEvent ? e.key === "Escape" : !chip.current?.contains(e.target as Node)) setMenu(false)
    }
    addEventListener("pointerdown", close)
    addEventListener("keydown", close)
    return () => {
      removeEventListener("pointerdown", close)
      removeEventListener("keydown", close)
    }
  }, [menu])

  const put = (x: number, y: number) => ({ transform: `translate(${x / 10}em, ${y / 10}em) translate(-50%, -50%)` })
  const at = "absolute top-0 left-0"
  const pill = "flex h-[2.4em] items-center gap-[.55em] rounded-full bg-[var(--liquid)] pr-[.35em] pl-[.85em] whitespace-nowrap"
  const ring = "outline-offset-2 outline-ring focus-visible:outline-2"
  return (
    <div className={cn("grid size-full place-content-center [--liquid:#eaeaed] [container-type:size] dark:[--liquid:#202024]", className)} style={{ "--got": gotColor ?? "var(--foreground)", ...(color && { "--liquid": color }) } as CSSProperties}>
      <div ref={root} className="invisible relative h-[30em] w-[46em] text-[min(calc(100cqw/42),calc(100cqh/30))] leading-none text-foreground select-none">
        <svg aria-hidden viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible">
          <path ref={path} className="fill-[var(--liquid)]" />
        </svg>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} ref={(el) => void (labels.current[i] = el)} aria-hidden className={cn(at, "font-semibold opacity-0")} />
        ))}
        <button
          ref={grip}
          type="button"
          data-drop
          aria-label={`Drag ${currency}${amount} to a person. Arrow up and down change the sum`}
          onPointerDown={grab}
          onKeyDown={keys}
          className={cn(at, ring, "grid size-[7em] cursor-grab touch-none place-items-center rounded-full active:cursor-grabbing")}
          style={put(ME.x + REST, ME.y)}
        >
          <span className={cn("text-[1.4em] font-semibold tabular-nums transition-opacity duration-150", !held && "opacity-0")} style={{ color: short ? errorColor : undefined }}>
            {near.length > 1 ? `2 × ${currency}${amount / 2}` : currency + amount}
          </span>
          <span className={cn("absolute flex transition-opacity duration-150", held && "opacity-0")}>
            {[0, 1, 2].map((i) => (
              <motion.span key={i} animate={reduce ? { opacity: 0.3 + i * 0.3 } : { opacity: [0.15, 0.95, 0.15] }} transition={{ duration: 1.5, repeat: reduce ? 0 : Infinity, delay: i * 0.18, times: [0, 0.35, 1] }} className="-ml-[.75em] first:ml-0">
                <ChevronRight className="size-[1.7em]" strokeWidth={2.4} />
              </motion.span>
            ))}
          </span>
        </button>
        <div className={at} style={put(ME.x, ME.y)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={me.photo} alt={me.name} draggable={false} className="size-[9.2em] rounded-full object-cover" />
        </div>
        <div className={cn(at, "z-20")} style={put(ME.x, ME.y + ME.r + 19)}>
          <div ref={chip} className={pill}>
            <span className="text-[1.5em]">
              <Count value={me.balance - paid} sign={currency} />
            </span>
            <button type="button" aria-haspopup="listbox" aria-expanded={menu} aria-label={`Sum to send: ${currency}${amount}`} onClick={() => setMenu(!menu)} className={cn(ring, "flex h-[1.75em] cursor-pointer items-center gap-[.25em] rounded-full bg-foreground/10 pr-[.5em] pl-[.65em] transition-colors hover:bg-foreground/20")}>
              <span className="text-[1.15em] font-medium tabular-nums" style={{ color: short ? errorColor : undefined }}>
                −{amount}
              </span>
              <ChevronDown className={cn("size-[1.2em] transition-transform", menu && "rotate-180")} />
            </button>
            <AnimatePresence>
              {menu && (
                <motion.div
                  role="listbox"
                  aria-label="Sum to send"
                  initial={{ opacity: 0, y: reduce ? 0 : -6, scale: reduce ? 1 : 0.94 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: reduce ? 1 : 0.96, transition: { duration: 0.12 } }}
                  transition={{ type: "spring", stiffness: 520, damping: 34 }}
                  className="absolute top-[calc(100%+.4em)] left-0 flex origin-top-left gap-[.2em] rounded-[1.2em] bg-[var(--liquid)] p-[.4em] shadow-[0_1em_2em_-.8em_rgb(0_0_0/.45)]"
                >
                  {amounts.map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="option"
                      aria-selected={n === amount}
                      autoFocus={n === amount}
                      onClick={() => {
                        setAmount(n)
                        setMenu(false)
                      }}
                      className={cn(ring, "flex h-[2.3em] cursor-pointer items-center gap-[.3em] rounded-[.85em] px-[.75em] transition-colors hover:bg-foreground/10", n === amount && "bg-foreground/10")}
                    >
                      {n === amount && <Check className="size-[1.1em]" strokeWidth={3} />}
                      <span className="text-[1.25em] tabular-nums">{currency + n}</span>
                    </button>
                  ))}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        {people.map((p, i) => {
          const sum = (got[p.id] ?? []).reduce((a, b) => a + b, 0)
          return (
            <div key={p.id} ref={(el) => void (faces.current[i] = el)} className={cn(at, "pointer-events-none")} style={put(...spots[i])}>
              <button type="button" data-person aria-label={`Send ${currency}${amount} to ${p.name}`} onClick={() => send([i])} className={cn(ring, "pointer-events-auto block cursor-pointer rounded-full")} style={{ width: `${face / 5 - 1.5}em`, height: `${face / 5 - 1.5}em` }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.photo} alt="" draggable={false} className="size-full rounded-full object-cover" />
              </button>
              <div className={cn(pill, "pointer-events-auto absolute top-[calc(100%+1.2em)] left-1/2 -translate-x-1/2", !sum && "pr-[.85em]")}>
                <span className="text-[1.5em]">
                  <Count value={p.balance + sum} sign={currency} />
                </span>
                <AnimatePresence initial={false}>
                  {sum > 0 && (
                    <motion.button
                      type="button"
                      aria-label={`Take ${currency}${got[p.id].at(-1)} back from ${p.name}`}
                      title="Take it back"
                      onClick={() => undo(i)}
                      initial={{ scale: reduce ? 1 : 0.3, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ opacity: 0, scale: reduce ? 1 : 0.5 }}
                      transition={{ type: "spring", stiffness: 480, damping: 24 }}
                      className={cn(ring, "h-[1.75em] cursor-pointer rounded-full bg-[var(--got)] px-[.7em] text-background transition-opacity hover:opacity-80")}
                    >
                      <span className="text-[1.15em] font-medium">
                        <Count value={sum} sign="+" />
                      </span>
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            </div>
          )
        })}
      </div>
      <span role="status" className="sr-only">
        {said}
      </span>
    </div>
  )
}
