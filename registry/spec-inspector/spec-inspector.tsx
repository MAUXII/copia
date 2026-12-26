"use client"

import { type KeyboardEvent, type PointerEvent, type ReactNode, useCallback, useEffect, useId, useRef, useState } from "react"
import { cn } from "@/lib/utils"

export type SpecArea = { x: number; y: number; width: number; height: number }

export type SpecInspectorProps = {
  /** Any interface. It is measured as it stands on the page. */
  children: ReactNode
  /** Colour of the plan. */
  color?: string
  /** Turns it off, so the interface under it can be used. */
  disabled?: boolean
  /** Controlled area, in px from the top left. */
  value?: SpecArea | null
  onValueChange?: (area: SpecArea | null) => void
  className?: string
}

type Box = { x: number; y: number; w: number; h: number }
type Plan = { frames: Box[]; pieces: (Box & { round: number })[]; words: Box[]; gaps: { x: number; y: number; to: number; tall: boolean; size: number }[]; sizes: Box[] }

const NONE: Plan = { frames: [], pieces: [], words: [], gaps: [], sizes: [] }
const meets = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y

/** Reads the real boxes: what has a surface, where the words are, and the space between them. */
function measure(root: HTMLElement): Plan {
  const base = root.getBoundingClientRect()
  const plan: Plan = { frames: [], pieces: [], words: [], gaps: [], sizes: [] }
  const box = (r: DOMRect): Box => ({ x: r.left - base.left, y: r.top - base.top, w: r.width, h: r.height })
  const seen = new Set<string>()
  const gap = (x: number, y: number, to: number, tall: boolean) => {
    const size = Math.round(to - (tall ? y : x))
    const key = `${Math.round(x)}/${Math.round(y)}/${size}/${tall}`
    if (size < 2 || seen.has(key)) return
    seen.add(key)
    plan.gaps.push({ x, y, to, tall, size })
  }
  const visit = (el: Element, inside = false): Box | null => {
    const look = getComputedStyle(el)
    if (look.display === "none" || look.visibility === "hidden" || Number(look.opacity) === 0) return null
    const own = box(el.getBoundingClientRect())
    if (own.w < 1 || own.h < 1) return null
    const picture = /^(svg|img|canvas|video|input|textarea)$/i.test(el.tagName)
    const surface = picture || (look.backgroundColor !== "rgba(0, 0, 0, 0)" && look.backgroundColor !== "transparent") || look.backgroundImage !== "none" || parseFloat(look.borderTopWidth) > 0
    const parts: Box[] = []
    if (!picture)
      for (const node of el.childNodes) {
        if (node.nodeType === 3 && node.textContent?.trim()) {
          const range = document.createRange()
          range.selectNodeContents(node)
          for (const r of range.getClientRects()) if (r.width > 1) {
            const line = box(r)
            plan.words.push(line)
            parts.push(line)
          }
        } else if (node.nodeType === 1) {
          const inner = visit(node as Element, inside || (surface && own.h <= 40 && el !== root))
          if (inner) parts.push(inner)
        }
      }
    if (el === root) return own
    // Small surfaces are pieces and carry their size. Big ones with parts are frames.
    if (surface) {
      if (parts.length > 1 && own.h > 56) plan.frames.push(own)
      else plan.pieces.push({ ...own, round: parseFloat(look.borderTopLeftRadius) || 0 })
      if (!inside && own.w > 12 && own.h > 12) plan.sizes.push(own)
    }
    if (parts.length) {
      const [l, t] = [Math.min(...parts.map((p) => p.x)), Math.min(...parts.map((p) => p.y))]
      const [r, b] = [Math.max(...parts.map((p) => p.x + p.w)), Math.max(...parts.map((p) => p.y + p.h))]
      const pad = [look.paddingLeft, look.paddingRight, look.paddingTop, look.paddingBottom].map(parseFloat)
      const mid = (l + r) / 2
      if (own.w > 90) {
        if (pad[0] > 1) gap(own.x, (t + b) / 2, own.x + pad[0], false)
        if (pad[1] > 1) gap(own.x + own.w - pad[1], (t + b) / 2, own.x + own.w, false)
        if (pad[2] > 1) gap(own.x + own.w * 0.42, own.y, own.y + pad[2], true)
        if (pad[3] > 1) gap(own.x + own.w * 0.5, own.y + own.h - pad[3], own.y + own.h, true)
      }
      for (let i = 1; i < parts.length; i++) {
        const [a, c] = [parts[i - 1], parts[i]]
        if (c.x >= a.x + a.w) gap(a.x + a.w, (Math.max(a.y, c.y) + Math.min(a.y + a.h, c.y + c.h)) / 2, c.x, false)
        else if (c.y >= a.y + a.h) gap(Math.min(mid, Math.max(a.x, c.x) + 24), a.y + a.h, c.y, true)
      }
      return surface ? own : { x: l, y: t, w: r - l, h: b - t }
    }
    return own
  }
  visit(root)
  return plan
}

function Tag({ x, y, children, color, dark }: { x: number; y: number; children: string; color: string; dark?: boolean }) {
  const w = children.length * 5.7 + 7
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-w / 2} y={-6.5} width={w} height={13} rx={2.5} fill={dark ? "var(--foreground)" : color} />
      <text textAnchor="middle" y={3.3} fontSize="9" fontWeight="600" className="tabular-nums" fill={dark ? "var(--background)" : "#fff"}>{children}</text>
    </g>
  )
}

/** Pull a frame over any interface and it turns into its plan: every size and every space, measured live. */
export function SpecInspector({ children, color = "#1e9bf0", disabled, value, onValueChange, className }: SpecInspectorProps) {
  const id = useId()
  const [own, setOwn] = useState<SpecArea | null>(null)
  const area = value === undefined ? own : value
  const [plan, setPlan] = useState<Plan>(NONE)
  const root = useRef<HTMLDivElement>(null)
  const inner = useRef<HTMLDivElement>(null)
  const held = useRef<{ x: number; y: number; moved: boolean } | null>(null)

  const read = useCallback(() => inner.current && setPlan(measure(inner.current)), [])
  const set = (next: SpecArea | null) => {
    setOwn(next)
    onValueChange?.(next)
  }
  const on = !!area && !disabled
  // While the plan is open, a new size or new words are measured again.
  useEffect(() => {
    const el = inner.current
    if (!on || !el) return
    read()
    const sizes = new ResizeObserver(read)
    sizes.observe(el)
    const changes = new MutationObserver(read)
    changes.observe(el, { childList: true, subtree: true, characterData: true })
    return () => {
      sizes.disconnect()
      changes.disconnect()
    }
  }, [on, read])

  const at = (e: PointerEvent) => {
    const box = root.current!.getBoundingClientRect()
    return { x: Math.min(box.width, Math.max(0, e.clientX - box.left)), y: Math.min(box.height, Math.max(0, e.clientY - box.top)) }
  }
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (disabled || e.button) return
    e.preventDefault()
    e.currentTarget.focus({ preventScroll: true })
    e.currentTarget.setPointerCapture(e.pointerId)
    held.current = { ...at(e), moved: false }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const h = held.current
    if (!h) return
    const p = at(e)
    if (!h.moved && Math.hypot(p.x - h.x, p.y - h.y) < 4) return
    h.moved = true
    set({ x: Math.min(h.x, p.x), y: Math.min(h.y, p.y), width: Math.abs(p.x - h.x), height: Math.abs(p.y - h.y) })
  }
  const up = () => {
    const h = held.current
    held.current = null
    if (!h || h.moved || !inner.current) return
    // A press without a pull takes the smallest surface under the pointer.
    const now = measure(inner.current)
    const hit = [...now.pieces, ...now.frames].filter((b) => meets(b, { x: h.x, y: h.y, w: 1, h: 1 })).sort((a, b) => a.w * a.h - b.w * b.h)[0]
    const same = hit && area && Math.abs(area.x - (hit.x - 6)) < 1 && Math.abs(area.width - (hit.w + 12)) < 1
    set(hit && !same ? { x: hit.x - 6, y: hit.y - 6, width: hit.w + 12, height: hit.h + 12 } : null)
  }
  const key = (e: KeyboardEvent) => {
    if (disabled || e.target !== e.currentTarget) return
    if (e.key === "Escape") set(null)
    else if (e.key === "Enter" && root.current) set(area ? null : { x: 0, y: 0, width: root.current.clientWidth, height: root.current.clientHeight })
  }
  const view = area ? { x: area.x, y: area.y, w: area.width, h: area.height } : null
  const within = <T extends Box>(list: T[]) => (view ? list.filter((b) => meets(b, view)) : [])

  return (
    <div
      ref={root}
      tabIndex={disabled ? undefined : 0}
      aria-label="Pull a frame to measure. Enter measures all, Escape closes."
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onKeyDown={key}
      className={cn("relative text-foreground outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", !disabled && "cursor-crosshair touch-none select-none *:pointer-events-none", className)}
    >
      <div ref={inner} className="size-full">{children}</div>
      {on && view && (
        <svg aria-hidden className="absolute inset-0 size-full overflow-visible">
          <defs>
            <clipPath id={`${id}-area`}><rect x={view.x} y={view.y} width={view.w} height={view.h} /></clipPath>
            <pattern id={`${id}-lines`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1" height="5" fill={color} opacity="0.34" /></pattern>
          </defs>
          <g clipPath={`url(#${id}-area)`}>
            <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="var(--background)" />
            <rect x={view.x} y={view.y} width={view.w} height={view.h} fill={color} opacity="0.16" />
            {within(plan.frames).map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill={color} opacity="0.13" />
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="10" fill={`url(#${id}-lines)`} stroke={color} strokeOpacity="0.5" strokeWidth="0.8" />
              </g>
            ))}
            {within(plan.pieces).map((b, i) => (
              <g key={i}>
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={Math.min(b.round, b.h / 2)} fill="var(--background)" />
                <rect x={b.x} y={b.y} width={b.w} height={b.h} rx={Math.min(b.round, b.h / 2)} fill={color} fillOpacity="0.3" stroke={color} strokeOpacity="0.8" strokeWidth="0.8" />
              </g>
            ))}
            {within(plan.words).map((b, i) => <rect key={i} x={b.x} y={b.y + b.h * 0.22} width={b.w} height={b.h * 0.56} rx={b.h * 0.18} fill={color} opacity="0.5" />)}
            {plan.gaps.map((g, i) => (g.tall ? <path key={i} d={`M${g.x} ${g.y}V${g.to}M${g.x - 3} ${g.y}h6M${g.x - 3} ${g.to}h6`} stroke={color} strokeWidth="1" /> : <path key={i} d={`M${g.x} ${g.y}H${g.to}M${g.x} ${g.y - 3}v6M${g.to} ${g.y - 3}v6`} stroke={color} strokeWidth="1" />))}
            {within(plan.sizes).map((b, i) => <Tag key={i} x={b.x + b.w * (b.w > 90 ? 0.74 : 0.5)} y={b.y + b.h} color={color}>{`${Math.round(b.w)} × ${Math.round(b.h)}`}</Tag>)}
            {plan.gaps.map((g, i) => <Tag key={i} dark x={g.tall ? g.x : (g.x + g.to) / 2} y={g.tall ? (g.y + g.to) / 2 : g.y} color={color}>{String(g.size)}</Tag>)}
          </g>
          <rect x={view.x} y={view.y} width={view.w} height={view.h} fill="none" stroke={color} strokeWidth="1.2" />
          <Tag x={view.x + view.w / 2} y={view.y + view.h + 12} color={color}>{`${Math.round(view.w)} × ${Math.round(view.h)}`}</Tag>
        </svg>
      )}
    </div>
  )
}
