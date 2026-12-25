"use client"

// Rebuilt from the disk scanner by kshvbgde (https://x.com/kshvbgde/status/2120782192385355974).
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Check, RotateCcw } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type StorageItem = {
  id: string
  label: string
  /** How much it takes, in `unit`. */
  size: number
  color: string
  icon?: ReactNode
  /** One line shown while it is pointed at. */
  note?: string
  /** Places read out while it is being scanned or cleared. */
  paths?: string[]
  /** Makes it a suggestion in the footer. */
  clear?: {
    message: string
    action: string
    /** Shown while it runs. */
    busy: string
    /** What stays behind, in `unit`. */
    leaves?: number
  }
}

export type StorageScanProps = {
  items: StorageItem[]
  /** Size of the disk, in `unit`. */
  capacity: number
  unit?: string
  /** Seconds a scan takes. */
  scanTime?: number
  /** Scan as soon as it is on screen. */
  autoScan?: boolean
  /** Does the clearing. The blocks crumble until the promise settles; if it rejects they come back. */
  onClear?: (item: StorageItem) => unknown
  onScanned?: () => void
  /** The tick after something was cleared. */
  doneColor?: string
  className?: string
}

type Speck = { x: number; y: number; vx: number; vy: number; age: number; life: number; size: number; color: string }
type Job = { kind: "scan"; at: number } | { kind: "clear"; id: string; from: number; to: number; at: number; hold: boolean } | { kind: "restore"; id: string; from: number; to: number; at: number }
type Phase = { name: "waiting" | "scanning" | "idle" } | { name: "clearing"; item: StorageItem } | { name: "freed"; amount: number } | { name: "failed"; item: StorageItem }

const CELL = 4
const BAR = 60 // px
const AIR = 46 // room above the bar for the dust
const CLEAR_TIME = 2.3 // seconds
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

const hash = (x: number, y: number) => {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return n - Math.floor(n)
}
function noise(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const u = (x - i) ** 2 * (3 - 2 * (x - i))
  const v = (y - j) ** 2 * (3 - 2 * (y - j))
  const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * u
  const low = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * u
  return top + (low - top) * v
}
const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2)

/**
 * A disk drawn as a bar of living dots. A scan sweeps in and counts every kind of file, pointing at one
 * lights it up, and clearing it makes its blocks crumble and drift away while the rest close the gap.
 */
export function StorageScan({
  items,
  capacity,
  unit = "GB",
  scanTime = 3.4,
  autoScan = true,
  onClear,
  onScanned,
  doneColor = "#34c759",
  className,
}: StorageScanProps) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<Phase>({ name: "waiting" })
  const [focus, setFocus] = useState<string | null>(null)
  const [sizes, setSizes] = useState<Record<string, number>>({}) // after clearing
  const canvas = useRef<HTMLCanvasElement>(null)
  const bar = useRef<HTMLDivElement>(null)
  const totalText = useRef<HTMLSpanElement>(null)
  const pathText = useRef<HTMLSpanElement>(null)
  const sizeTexts = useRef(new Map<string, HTMLElement>())
  const job = useRef<Job | null>(null)
  const specks = useRef<Speck[]>([])
  const glow = useRef(new Map<string, number>()) // how lit each part is

  const real = useMemo(() => Object.fromEntries(items.map((item) => [item.id, sizes[item.id] ?? item.size])), [items, sizes])
  const used = items.reduce((sum, item) => sum + real[item.id], 0)
  const format = (n: number) => `${n.toFixed(1)} ${unit}`

  const latest = useRef({ items, capacity, unit, real, focus, scanTime, reduce, phase, onScanned })
  useEffect(() => {
    latest.current = { items, capacity, unit, real, focus, scanTime, reduce, phase, onScanned }
  })

  const scan = useCallback(() => {
    specks.current = []
    job.current = { kind: "scan", at: performance.now() }
    setFocus(null)
    setSizes({})
    setPhase({ name: "scanning" })
  }, [])

  const clear = async (item: StorageItem) => {
    const from = real[item.id]
    const to = Math.min(from, item.clear?.leaves ?? 0)
    const mine: Job = { kind: "clear", id: item.id, from, to, at: performance.now(), hold: true }
    job.current = mine
    setFocus(null)
    setPhase({ name: "clearing", item })
    try {
      const work = Promise.resolve(onClear?.(item))
      await Promise.all([work, new Promise((done) => setTimeout(done, reduce ? 0 : CLEAR_TIME * 1000))])
      if (job.current !== mine) return
      job.current = null
      setSizes((all) => ({ ...all, [item.id]: to }))
      setPhase({ name: "freed", amount: from - to })
    } catch {
      if (job.current !== mine) return
      job.current = { kind: "restore", id: item.id, from: shown.current[item.id] ?? to, to: from, at: performance.now() }
      setPhase({ name: "failed", item })
    }
  }

  const shown = useRef<Record<string, number>>({})

  // Start once it is on screen, and only draw while it is.
  const started = useRef(false)
  const visible = useRef(false)
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    const el = bar.current
    if (!el) return
    const watch = new IntersectionObserver(([entry]) => {
      visible.current = entry.isIntersecting
      if (!entry.isIntersecting) return
      if (!started.current) {
        started.current = true
        if (autoScan) scan()
        else setPhase({ name: "idle" })
      }
      wake.current()
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [autoScan, scan])

  useEffect(() => {
    const el = canvas.current
    const g = el?.getContext("2d")
    if (!el || !g) return
    let frame = 0
    let last = 0
    let width = 0

    const draw = (now: number) => {
      frame = visible.current ? requestAnimationFrame(draw) : 0
      const o = latest.current
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016)
      last = now
      const time = o.reduce ? 0 : now / 1000
      const j = job.current
      const all = o.items.reduce((sum, item) => sum + o.real[item.id], 0)

      // What each part measures in this frame.
      let front = Infinity
      const now_: Record<string, number> = { ...o.real }
      let path = ""
      if (o.phase.name === "waiting") front = 0
      if (j?.kind === "scan") {
        const p = o.reduce ? 1 : Math.min(1, (now - j.at) / 1000 / o.scanTime)
        // Uneven, like a real disk: it stalls and catches up.
        front = Math.min(1, easeInOut(p) * 0.65 + p * 0.35 + Math.sin(p * 21) * 0.012 * (1 - p)) * all
        if (p === 1) {
          front = Infinity
          job.current = null
          setPhase({ name: "idle" })
          o.onScanned?.()
        }
      }
      let crumbling: string | null = null
      if (j && j.kind !== "scan") {
        const p = o.reduce ? 1 : Math.min(1, (now - j.at) / 1000 / (j.kind === "clear" ? CLEAR_TIME : 0.7))
        now_[j.id] = j.from + (j.to - j.from) * (1 - (1 - p) ** 1.8)
        if (j.kind === "clear") crumbling = j.id
        else if (p === 1) job.current = null
      }
      let sum = 0
      let reading: StorageItem | undefined
      for (const item of o.items) {
        const size = now_[item.id]
        const seen = Math.max(0, Math.min(size, front - sum))
        if (front !== Infinity && front >= sum) reading = item
        sum += size
        now_[item.id] = seen
      }
      if (crumbling) reading = o.items.find((item) => item.id === crumbling)
      shown.current = now_
      const total = o.items.reduce((n, item) => n + now_[item.id], 0)
      if (totalText.current) totalText.current.textContent = `${total.toFixed(1)} ${o.unit}`
      sizeTexts.current.forEach((node, id) => (node.textContent = `${(now_[id] ?? 0).toFixed(1)} ${o.unit}`))
      if (reading?.paths?.length) path = reading.paths[Math.floor(now / 260) % reading.paths.length]
      if (pathText.current && pathText.current.textContent !== path) pathText.current.textContent = path

      // Theme: light text means a dark card.
      const ink = getComputedStyle(el).color
      const channel = Number(/[\d.]+/.exec(ink)?.[0] ?? 0)
      const dark = ink.startsWith("rgb") ? channel > 128 : channel > (ink.startsWith("lab") ? 50 : 0.5)
      const scale = width / o.capacity
      g.clearRect(0, 0, width, AIR + BAR + AIR)
      g.save()
      g.translate(0, AIR)

      // Free space
      g.fillStyle = ink
      g.globalAlpha = dark ? 0.09 : 0.13
      for (let x = Math.ceil((total * scale) / CELL) * CELL + 1; x < width - 2; x += CELL) for (let y = 2; y < BAR - 1; y += CELL) g.fillRect(x, y, 1.2, 1.2)

      let x = 0
      const sweeping = front !== Infinity
      const end = total * scale
      o.items.forEach((item, n) => {
        const w = now_[item.id] * scale
        const want = o.focus ? (o.focus === item.id ? 1.35 : 0.28) : 1
        const level = (glow.current.get(item.id) ?? 1) + (want - (glow.current.get(item.id) ?? 1)) * (o.reduce ? 1 : 1 - Math.exp(-13 * dt))
        glow.current.set(item.id, level)
        if (w < 0.4) return
        const lit = Math.min(1, level)
        g.fillStyle = item.color
        g.globalAlpha = (dark ? 0.17 : 0.14) * lit + Math.max(0, level - 1) * 0.35
        g.fillRect(x, 0, w, BAR)

        const c0 = Math.ceil(x / CELL)
        const c1 = Math.floor((x + w) / CELL)
        for (let c = c0; c < c1; c++) {
          const edge = Math.min(c - c0, c1 - 1 - c)
          for (let r = 0; r < BAR / CELL; r++) {
            const px = c * CELL + 1
            const py = r * CELL + 1
            // A slow field, cut into dots by an ordered dither.
            const field = noise(c * 0.075 + n * 9, r * 0.16 + time * 0.22 + n * 3) * 1.25 - 0.12
            const on = field * 16 > BAYER[(r % 4) * 4 + (c & 3)] || r === 0 || r === BAR / CELL - 1 || (edge === 0 && w > 14)
            const spark = !o.reduce && hash(c * 3.1 + Math.floor(time * 1.4 + hash(c, r) * 9), r * 7.7) > 0.992
            // Fresh behind the sweep the dots are still hot.
            const heat = sweeping ? Math.max(0, 1 - (end - px) / 34) : 0
            g.fillStyle = dark && (spark || heat > hash(c, r) * 0.9) ? "#fff" : item.color
            g.globalAlpha = (on || spark ? 0.95 : dark ? 0.26 : 0.3) * lit
            const side = on || spark ? 2.2 : 1.2
            g.fillRect(px + (2.2 - side) / 2, py + (2.2 - side) / 2, side, side)
            if (heat > 0.05 && !on) {
              g.globalAlpha = heat * lit * 0.8
              g.fillRect(px, py, 2.2, 2.2)
            }
          }
        }
        // Rim, with a little light around it
        g.globalAlpha = 0.9 * lit
        g.strokeStyle = item.color
        g.lineWidth = 1
        g.shadowColor = item.color
        g.shadowBlur = dark ? 5 + Math.max(0, level - 1) * 34 : Math.max(0, level - 1) * 22
        g.strokeRect(x + 0.5, 0.5, Math.max(0, w - 1), BAR - 1)
        g.shadowBlur = 0

        if (crumbling === item.id) {
          const at = x + w
          // The face that is breaking off
          g.fillStyle = dark ? "#fff" : item.color
          for (let y = 0; y < BAR; y += 2) {
            const bite = hash(y, Math.floor(now / 50)) * 7
            g.globalAlpha = 0.95
            g.fillRect(at - bite * 0.5, y, 1.8, 1.8)
            g.globalAlpha = 0.5
            g.fillRect(at - 3 - bite * 2, y, 1.6, 1.6)
          }
          const made = Math.min(9, dt * 300)
          for (let k = 0; k < made; k++)
            specks.current.push({
              x: at + Math.random() * 5,
              y: Math.random() * BAR,
              vx: 4 + Math.random() * 26,
              vy: -8 - Math.random() * 34,
              age: 0,
              life: 0.7 + Math.random() * 1.3,
              size: 1 + Math.random() * 1.3,
              color: dark && Math.random() < 0.45 ? "#fff" : item.color,
            })
        }
        x += w
      })

      // The front of the sweep
      if (sweeping && end > 1) {
        const light = g.createLinearGradient(end - 26, 0, end + 12, 0)
        const tint = dark ? "255,255,255" : "0,0,0"
        light.addColorStop(0, `rgba(${tint},0)`)
        light.addColorStop(0.68, `rgba(${tint},${dark ? 0.75 : 0.2})`)
        light.addColorStop(0.7, `rgba(${tint},${dark ? 0.22 : 0.06})`)
        light.addColorStop(1, `rgba(${tint},0)`)
        g.globalAlpha = 1
        g.fillStyle = light
        g.fillRect(Math.max(0, end - 26), 0, 38, BAR)
      }

      // Dust: rises, sways and burns out
      specks.current = specks.current.filter((p) => (p.age += dt) < p.life)
      for (const p of specks.current) {
        p.vy -= 26 * dt
        p.vx += Math.sin(p.y * 0.12 + p.life * 9) * 46 * dt - p.vx * 0.9 * dt
        p.x += p.vx * dt
        p.y += p.vy * dt
        g.globalAlpha = (1 - p.age / p.life) ** 1.3 * 0.95
        g.fillStyle = p.color
        g.fillRect(p.x, p.y, p.size, p.size)
      }
      g.restore()
    }
    const start = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 3)
      width = el.offsetWidth
      el.width = Math.round(width * dpr)
      el.height = Math.round((AIR + BAR + AIR) * dpr)
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      if (visible.current) start()
    })
    watch.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      frame = 0
      watch.disconnect()
      wake.current = () => {}
    }
  }, [])

  const busy = phase.name === "scanning" || phase.name === "clearing" || phase.name === "waiting"
  const pointed = busy ? undefined : items.find((item) => item.id === focus)
  const advice = items.find((item) => item.clear && real[item.id] > (item.clear.leaves ?? 0) + 0.05)
  const footer = phase.name === "clearing" ? phase.item : advice

  const pointAt = (clientX: number) => {
    const box = bar.current?.getBoundingClientRect()
    if (!box || busy) return
    let at = ((clientX - box.left) / box.width) * capacity
    setFocus(items.find((item) => (at -= real[item.id]) < 0)?.id ?? null)
  }

  return (
    <section
      aria-label="Storage"
      aria-busy={busy}
      className={cn("@container w-[460px] max-w-full rounded-2xl bg-card text-[11.5px] leading-tight text-card-foreground shadow-[0_0_0_1px_var(--border),0_10px_30px_-12px_rgb(0_0_0/.25)] select-none", className)}
    >
      <div className="px-4 pt-3.5">
        <div className="flex items-baseline gap-1.5">
          <span ref={totalText} className="text-[17px] font-medium tracking-[-.02em] tabular-nums">
            {format(used)}
          </span>
          <span className="text-muted-foreground">
            of {capacity} {unit} used
          </span>
          <button
            type="button"
            onClick={scan}
            disabled={busy}
            className="-mr-1.5 ml-auto flex cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-muted-foreground outline-ring transition-[color,opacity] hover:text-foreground focus-visible:outline-2 disabled:cursor-default disabled:opacity-40"
          >
            <RotateCcw className={cn("size-3", phase.name === "scanning" && "motion-safe:[animation:spin_1s_linear_infinite_reverse]")} />
            Rescan
          </button>
        </div>
        <div className="mt-1 flex h-4 items-center gap-1.5 overflow-hidden whitespace-nowrap">
          {phase.name === "clearing" || phase.name === "scanning" ? (
            <>
              <span key="job" className="font-medium">{phase.name === "clearing" ? phase.item.clear?.busy : "Calculating"}</span>
              <span key="path" ref={pathText} aria-hidden className="truncate font-mono text-[10px] text-muted-foreground opacity-70" />
            </>
          ) : pointed ? (
            <>
              <Glyph item={pointed} />
              <span className="font-medium">{pointed.label}</span>
              <span className="text-muted-foreground tabular-nums">{format(real[pointed.id])}</span>
              <span className="truncate text-muted-foreground">{pointed.note}</span>
            </>
          ) : phase.name === "freed" ? (
            <>
              <Check className="size-3" strokeWidth={2.5} style={{ color: doneColor }} />
              <span className="font-medium">Freed {format(phase.amount)}.</span>
              <span className="text-muted-foreground">{format(capacity - used)} available</span>
            </>
          ) : phase.name === "failed" ? (
            <span className="font-medium">{phase.item.label} could not be cleared. Nothing was removed.</span>
          ) : (
            <span className="text-muted-foreground">{phase.name === "idle" ? `${format(capacity - used)} available` : ""}</span>
          )}
        </div>
      </div>

      <div className="mx-4 mt-3">
        <div ref={bar} onPointerMove={(e) => pointAt(e.clientX)} onPointerLeave={() => setFocus(null)} className="relative rounded-[5px] shadow-[0_0_0_1px_color-mix(in_oklab,var(--border)_60%,transparent)]" style={{ height: BAR }}>
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute left-0 z-10 w-full" style={{ top: -AIR, height: AIR + BAR + AIR }} />
        </div>
      </div>

      <ul className="mt-3 grid grid-cols-2 px-2.5 @[400px]:grid-cols-3" onPointerLeave={() => setFocus(null)}>
        {items.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              disabled={busy}
              onPointerEnter={() => setFocus(item.id)}
              onFocus={(e) => e.currentTarget.matches(":focus-visible") && setFocus(item.id)}
              onBlur={() => setFocus(null)}
              className={cn(
                "flex w-full cursor-default items-center gap-1.5 rounded-md px-1.5 py-[5px] text-left outline-ring transition-[background-color,opacity] duration-200 focus-visible:outline-2",
                pointed && (pointed.id === item.id ? "bg-muted" : "opacity-45"),
              )}
            >
              <Glyph item={item} />
              <span className="truncate font-medium">{item.label}</span>
              <span
                ref={(el) => {
                  if (el) sizeTexts.current.set(item.id, el)
                  else sizeTexts.current.delete(item.id)
                }}
                className="ml-auto pl-1 whitespace-nowrap text-muted-foreground tabular-nums"
              >
                {format(real[item.id])}
              </span>
            </button>
          </li>
        ))}
      </ul>

      <div className="mt-2.5 flex h-11 items-center gap-2 border-t border-border px-4">
        {phase.name === "scanning" || phase.name === "waiting" ? (
          <span className="text-muted-foreground">Looking for things you can clear</span>
        ) : footer?.clear ? (
          <>
            <Glyph item={footer} />
            <span className="truncate">{footer.clear.message}</span>
            <button
              type="button"
              disabled={busy}
              onClick={() => void clear(footer)}
              className="-mr-1.5 ml-auto cursor-pointer rounded-lg bg-muted px-2.5 py-1.5 font-medium whitespace-nowrap outline-offset-2 outline-ring transition-[opacity,scale] focus-visible:outline-2 active:scale-[.97] disabled:cursor-default disabled:opacity-40"
            >
              {footer.clear.action}
            </button>
          </>
        ) : (
          <>
            <Check className="size-3" strokeWidth={2.5} style={{ color: doneColor }} />
            <span>Nothing else is worth clearing right now.</span>
          </>
        )}
      </div>
      <span role="status" className="sr-only">
        {phase.name === "freed" ? `Freed ${format(phase.amount)}` : phase.name === "idle" ? `${format(used)} used` : phase.name === "failed" ? `${phase.item.label} could not be cleared` : ""}
      </span>
    </section>
  )
}

function Glyph({ item }: { item: StorageItem }) {
  return (
    <span aria-hidden className="grid size-3.5 flex-none place-items-center text-[var(--tone)] [&>svg]:size-full" style={{ "--tone": item.color } as CSSProperties}>
      {item.icon ?? <span className="size-2 rounded-[2px] bg-current" />}
    </span>
  )
}
