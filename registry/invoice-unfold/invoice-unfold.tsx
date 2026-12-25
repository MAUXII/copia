"use client"

// Rebuilt from an invoice that unfolds by MovinDesign (https://x.com/movindesign_/status/2101688131854483939). Only the video was used.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react"
import { AnimatePresence, animate, motion, useMotionValue, useReducedMotion, useSpring, useTransform, type MotionValue } from "motion/react"
import { Check, ChevronRight, Download, ReceiptText } from "lucide-react"
import { cn } from "@/lib/utils"

export type InvoiceRow = {
  label: string
  icon?: ReactNode
  /** Shown at the end of the row. A row without one gets an arrow. */
  value?: ReactNode
  onPress?: () => void
}

export type Invoice = {
  number: string
  issued: string
  due: string
  from: { name: string; lines: string[] }
  to: { name: string; email: string }
  /** A price with `old` is crossed out in pen. Three lines fit. */
  lines: { label: string; amount: string; old?: boolean }[]
  /** The pen draws a ring round this one. */
  total: { label: string; amount: string }
}

export type InvoiceUnfoldProps = {
  /** What is on the paper. */
  invoice: Invoice
  /** Name of the list. */
  title?: string
  /** The other rows of the list. */
  rows?: InvoiceRow[]
  /** The row that holds the slip. */
  label?: string
  /** Where that row goes among the others. */
  position?: number
  /** Unfolds the slip. Leave it out and a press does. */
  open?: boolean
  /** Called when the invoice unfolds or folds. */
  onOpenChange?: (open: boolean) => void
  /** Called instead of making a PDF in the browser. */
  onDownload?: (invoice: Invoice) => void
  /** Called when the name or the email on the invoice was changed. */
  onEdit?: (to: Invoice["to"]) => void
  /** Your mark in the corner of the paper. */
  logo?: ReactNode
  /** Time to unfold, in ms. */
  duration?: number
  /** The paper. */
  paperColor?: string
  /** What is printed on the paper. */
  inkColor?: string
  /** The pen that crosses out and rings. */
  penColor?: string
  className?: string
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const soft = (t: number) => 1 - (1 - clamp(t)) ** 3
const both = (t: number) => clamp(t) ** 2 * (3 - 2 * clamp(t))
// One number runs the whole show: the slip flies out, the top flap goes up, the bottom flap comes down.
const fly = (p: number) => both(p / 0.46)
const top = (p: number) => soft((p - 0.36) / 0.4)
const bottom = (p: number) => soft((p - 0.6) / 0.4)

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** A one page PDF, written by hand: a few objects, a table with their places, and the text. */
function pdf(invoice: Invoice, to: Invoice["to"]) {
  const plain = (s: string) => s.replace(/−/g, "-").replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, "\\$&")
  const text = (x: number, y: number, size: number, s: string, font = 1) => `BT /F${font} ${size} Tf ${x} ${y} Td (${plain(s)}) Tj ET`
  const wide = (s: string) => s.length * 5.6
  const page = [text(56, 740, 30, "Invoice", 3), text(56, 706, 10, `Invoice number ${invoice.number}`), text(56, 690, 10, `Date of issue ${invoice.issued}`), text(56, 674, 10, `Date due ${invoice.due}`), text(56, 630, 11, invoice.from.name, 2), text(320, 630, 11, "Bill to", 2), text(320, 614, 10, to.name), text(320, 598, 10, to.email)]
  invoice.from.lines.forEach((line, i) => page.push(text(56, 614 - i * 16, 10, line)))
  let y = 500
  for (const line of invoice.lines) {
    page.push(text(56, y, 11, line.label), text(540 - wide(line.amount), y, 11, line.amount))
    if (line.old) page.push(`.8 .15 .1 RG 1.4 w ${536 - wide(line.amount)} ${y + 2} m 544 ${y + 6} l S`)
    y -= 24
  }
  page.push(`.8 .8 .8 RG .7 w 56 ${y + 12} m 540 ${y + 12} l S`, text(56, y - 10, 12, invoice.total.label, 2), text(540 - wide(invoice.total.amount) * 1.1, y - 10, 12, invoice.total.amount, 2))
  const body = page.join("\n")
  const parts = ["<</Type/Catalog/Pages 2 0 R>>", "<</Type/Pages/Kids[3 0 R]/Count 1>>", "<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R/Resources<</Font<</F1 5 0 R/F2 6 0 R/F3 7 0 R>>>>>>", `<</Length ${body.length}>>stream\n${body}\nendstream`, ...["Helvetica", "Helvetica-Bold", "Times-Roman"].map((f) => `<</Type/Font/Subtype/Type1/BaseFont/${f}>>`)]
  let file = "%PDF-1.4\n"
  const places = parts.map((part, i) => {
    const at = file.length
    file += `${i + 1} 0 obj${part}endobj\n`
    return String(at).padStart(10, "0") + " 00000 n \n"
  })
  file += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n${places.join("")}trailer<</Size ${parts.length + 1}/Root 1 0 R>>\nstartxref\n${file.length}\n%%EOF`
  return new Blob([file], { type: "application/pdf" })
}

/** A third of the paper that turns on its fold. The back is a little darker, and light leaves it as it turns. */
function Flap({ angle, edge, children }: { angle: MotionValue<number>; edge: "top" | "bottom"; children: ReactNode }) {
  const shade = useTransform(angle, (a) => Math.sin((Math.min(90, Math.abs(a)) * Math.PI) / 180) * 0.3)
  const back = useTransform(angle, (a) => Math.max(0, Math.sin((Math.abs(a) * Math.PI) / 180)) * 0.12)
  const side = "absolute inset-0 bg-[var(--paper)] [backface-visibility:hidden]"
  return (
    <motion.div className={cn("absolute inset-x-0 h-1/3 [transform-style:preserve-3d]", edge === "top" ? "top-0 origin-bottom" : "bottom-0 origin-top")} style={{ rotateX: angle }}>
      <div className={side}>
        {children}
        <motion.span aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: shade }} />
      </div>
      <div aria-hidden className={cn(side, "[transform:rotateX(180deg)]")}>
        <span className="absolute inset-0 bg-linear-to-b from-black/[.05] to-black/[.02]" />
        <motion.span className="absolute inset-0 bg-black" style={{ opacity: back }} />
      </div>
    </motion.div>
  )
}

/**
 * A settings list with a tiny folded slip in one row. Press the row and the slip flies out, unfolds in thirds
 * into the invoice, and a pen crosses out the old price and rings the total. Pull the paper down to fold it.
 */
export function InvoiceUnfold({
  invoice,
  title = "Membership",
  rows = [],
  label = "Get invoice",
  position = 3,
  open: openProp,
  onOpenChange,
  onDownload,
  onEdit,
  logo,
  duration = 850,
  paperColor = "#f9f5ed",
  inkColor = "#1c1a17",
  penColor = "#c8321f",
  className,
}: InvoiceUnfoldProps) {
  const reduce = useStill()
  const [own, setOwn] = useState(false)
  const open = openProp ?? own
  const [flat, setFlat] = useState(false)
  const [saved, setSaved] = useState(false)
  const [editing, setEditing] = useState(false)
  const [to, setTo] = useState(invoice.to)
  const root = useRef<HTMLDivElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const row = useRef<HTMLButtonElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const mine = useRef(false)
  const p = useMotionValue(0)
  const from = useMotionValue({ x: 0, y: 0, scale: 0.155 })
  const lift = useSpring(0, { stiffness: 420, damping: 22 })

  const x = useTransform(() => from.get().x * (1 - fly(p.get())))
  const y = useTransform(() => from.get().y * (1 - fly(p.get())) - Math.sin(fly(p.get()) * Math.PI) * 14 - lift.get() * 3)
  const scale = useTransform(() => from.get().scale + (1 - from.get().scale) * fly(p.get()))
  const rotate = useTransform(() => Math.sin(fly(p.get()) * Math.PI) * -3 - lift.get() * 5)
  // Closed, the bottom flap lies under the top one, so it stops a hair before it
  const up = useTransform(() => -179.6 * (1 - top(p.get())) + (p.get() < 0.02 ? lift.get() * 24 : 0))
  const down = useTransform(() => 179 * (1 - bottom(p.get())))
  const veil = useTransform(p, (v) => fly(v) * 0.74)
  // Small and closed it needs a wide shade to be seen at all, and open the shade follows the flaps
  const shadow = useTransform(p, (v) => `0 ${2.4 - fly(v)}em ${5 - 2 * fly(v)}em -${fly(v)}em rgb(0 0 0 / ${0.36 + 0.06 * fly(v)}), 0 0 ${0.6 - 0.53 * fly(v)}em rgb(0 0 0 / ${0.3 - 0.2 * fly(v)})`)
  const above = useTransform(p, (v) => `${(1 - Math.max(0, top(v) * 2 - 1)) * 33.3}%`)
  const below = useTransform(p, (v) => `${(1 - Math.max(0, bottom(v) * 2 - 1)) * 33.3}%`)
  const middle = useTransform(p, (v) => 0.14 * (1 - bottom(v)))

  useLayoutEffect(() => {
    const read = () => {
      const [a, b, c] = [root.current!, slot.current!, sheet.current!]
      const r = a.getBoundingClientRect()
      const s = b.getBoundingClientRect()
      const zoom = r.width / a.offsetWidth || 1
      from.set({ x: (s.left + s.width / 2 - r.left) / zoom - a.offsetWidth / 2, y: (s.top + s.height / 2 - r.top) / zoom - (c.offsetTop + c.offsetHeight / 2), scale: s.width / zoom / c.offsetWidth })
    }
    read()
    sheet.current!.style.visibility = "visible"
    const watch = new ResizeObserver(read)
    watch.observe(root.current!)
    return () => watch.disconnect()
  }, [from, rows.length])

  const settle = useCallback(
    (on: boolean) => {
      if (reduce) p.set(on ? 1 : 0)
      const far = Math.abs((on ? 1 : 0) - p.get())
      const run = animate(p, on ? 1 : 0, { duration: reduce ? 0 : ((on ? duration : duration * 0.62) / 1000) * far, ease: "linear", onComplete: () => on && setFlat(true) })
      return () => run.stop()
    },
    [p, duration, reduce],
  )
  useEffect(() => settle(open), [open, settle])
  useEffect(() => {
    if (!open) return
    const key = (e: globalThis.KeyboardEvent) => e.key === "Escape" && show(false)
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const show = (on: boolean) => {
    if (!on) {
      setFlat(false)
      setEditing(false)
    }
    mine.current = true
    setSaved(false)
    lift.set(0)
    setOwn(on)
    onOpenChange?.(on)
  }
  // The focus goes into the paper and back to the row, but only when somebody pressed something here
  useEffect(() => {
    if (!mine.current) return
    mine.current = false
    ;(open ? sheet : row).current?.focus({ preventScroll: true })
  }, [open])

  /** Pulling the paper down folds it, as far as the hand goes. */
  const pull = (e: PointerEvent<HTMLElement>) => {
    if (e.button || !flat || (e.target as Element).closest("button, input")) return
    const id = e.pointerId
    const start = e.clientY
    const long = e.currentTarget.getBoundingClientRect().height * 0.8
    let last = { y: e.clientY, t: e.timeStamp }
    let speed = 0
    const move = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== id) return
      p.set(Math.min(1, Math.max(0.12, 1 - (m.clientY - start) / long)))
      speed = (m.clientY - last.y) / Math.max(1, m.timeStamp - last.t)
      last = { y: m.clientY, t: m.timeStamp }
    }
    const end = (m: globalThis.PointerEvent) => {
      if (m.pointerId !== id) return
      window.removeEventListener("pointermove", move)
      window.removeEventListener("pointerup", end)
      window.removeEventListener("pointercancel", end)
      if (p.get() < 0.72 || (speed > 0.6 && p.get() < 0.97)) show(false)
      else settle(true)
    }
    window.addEventListener("pointermove", move)
    window.addEventListener("pointerup", end)
    window.addEventListener("pointercancel", end)
  }
  const download = () => {
    setSaved(true)
    if (onDownload) return onDownload({ ...invoice, to })
    const link = document.createElement("a")
    link.href = URL.createObjectURL(pdf(invoice, to))
    link.download = `invoice-${invoice.number}.pdf`
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 1000)
  }
  const edit = () => {
    if (editing) onEdit?.(to)
    setEditing(!editing)
  }

  const pen = (d: string, delay: number, time: number, box: string, place: string) => (
    <svg aria-hidden viewBox={box} preserveAspectRatio="none" className={cn("pointer-events-none absolute overflow-visible", place)} fill="none" stroke="var(--pen)" strokeLinecap="round">
      <motion.path d={d} vectorEffect="non-scaling-stroke" className="[stroke-width:.14em]" initial={{ pathLength: 0, opacity: 0 }} animate={flat ? { pathLength: 1, opacity: 1 } : { pathLength: 0, opacity: 0 }} transition={flat && !reduce ? { pathLength: { duration: time, delay, ease: [0.4, 0.1, 0.3, 1] }, opacity: { duration: 0.01, delay } } : { duration: 0 }} />
    </svg>
  )
  const focus = "outline-ring focus-visible:outline-2"
  const line = "flex h-[3.35em] w-full items-center gap-[.85em] border-b border-border/70 text-left"
  const list = rows.map((r) => {
    const inner = (
      <>
        <span className="grid size-[1.75em] shrink-0 place-items-center rounded-[.45em] bg-muted text-muted-foreground [&_svg]:size-[.95em]">{r.icon}</span>
        <span className="truncate">{r.label}</span>
        <span className="ml-auto shrink-0 text-muted-foreground">{r.value ?? <ChevronRight className="size-[1.05em] opacity-60" />}</span>
      </>
    )
    return r.onPress ? (
      <button key={r.label} type="button" onClick={r.onPress} className={cn(line, focus, "cursor-pointer transition-opacity hover:opacity-70")}>
        {inner}
      </button>
    ) : (
      <div key={r.label} className={line}>
        {inner}
      </div>
    )
  })
  list.splice(
    position,
    0,
    <button
      key="invoice"
      ref={row}
      type="button"
      data-slip
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={() => show(true)}
      onPointerEnter={() => lift.set(1)}
      onPointerLeave={() => lift.set(0)}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && lift.set(1)}
      onBlur={() => lift.set(0)}
      className={cn(line, "relative cursor-pointer outline-none before:absolute before:inset-x-[-.9em] before:inset-y-[.15em] before:rounded-[.9em] before:bg-foreground/5 before:opacity-0 before:transition-opacity hover:before:opacity-100 focus-visible:before:opacity-100 focus-visible:before:outline-2 focus-visible:before:outline-ring")}
    >
      <span className="grid size-[1.75em] shrink-0 place-items-center rounded-[.45em] bg-muted text-muted-foreground">
        <ReceiptText className="size-[.95em]" />
      </span>
      {label}
      <span ref={slot} aria-hidden className="ml-auto h-[1.33em] w-[3.7em] shrink-0" />
    </button>,
  )

  return (
    <div ref={root} className={cn("relative size-full text-foreground select-none [container-type:size]", className)} style={{ "--paper": paperColor, "--ink": inkColor, "--pen": penColor } as CSSProperties}>
      <div className="absolute inset-0 grid place-items-center text-[min(calc(100cqw/27),calc(100cqh/30),24px)]">
        <div inert={open} className="w-[24em]">
          <h2 className="mb-[.55em] font-serif text-[2.3em] leading-none tracking-[-.01em]">{title}</h2>
          {list}
        </div>
        {/* The second half of a double click on the row lands here too, so it waits until the slip has flown */}
        <motion.div aria-hidden onClick={() => p.get() > 0.4 && show(false)} className={cn("absolute -inset-[50vmax] bg-background", !open && "pointer-events-none")} style={{ opacity: veil }} />
        <motion.div
          ref={sheet}
          role="dialog"
          aria-modal
          aria-label={`Invoice ${invoice.number}`}
          tabIndex={-1}
          inert={!open}
          onPointerDown={pull}
          className={cn("invisible absolute top-[calc(50%-13em-1.9em)] left-[calc(50%-11.95em)] h-[26em] w-[23.9em] text-[var(--ink)] outline-none [perspective:62em] select-none", open ? "cursor-grab touch-none active:cursor-grabbing" : "pointer-events-none")}
          style={{ x, y, scale, rotate }}
        >
          <motion.span aria-hidden className="absolute inset-x-0" style={{ boxShadow: shadow, top: above, bottom: below }} />
          <div className="absolute inset-0 [transform-style:preserve-3d]">
            <div className="absolute inset-x-0 top-1/3 h-[calc(100%/3+.5px)] bg-[var(--paper)] px-[1.7em]">
              <div className="flex pt-[.35em] text-[.86em] leading-[1.6]">
                <div className="w-[54%]">
                  <p className="font-semibold">{invoice.from.name}</p>
                  {invoice.from.lines.map((l) => (
                    <p key={l} className="opacity-65">
                      {l}
                    </p>
                  ))}
                </div>
                <div className="flex-1">
                  <p className="flex items-center justify-between font-semibold">
                    Bill to
                    <button type="button" onClick={edit} className={cn(focus, "cursor-pointer rounded-[.4em] bg-[color-mix(in_oklab,var(--ink)_9%,transparent)] px-[.65em] text-[.9em] font-normal transition-colors hover:bg-[color-mix(in_oklab,var(--ink)_16%,transparent)]")}>
                      {editing ? "Save" : "Edit"}
                    </button>
                  </p>
                  {(["name", "email"] as const).map((key) =>
                    editing ? (
                      <input key={key} aria-label={key === "name" ? "Name" : "Email"} autoFocus={key === "name"} value={to[key]} maxLength={26} onChange={(e) => setTo({ ...to, [key]: e.target.value })} onKeyDown={(e) => e.key === "Enter" && edit()} className="block w-full border-b border-dashed border-[color-mix(in_oklab,var(--ink)_35%,transparent)] bg-transparent outline-none focus:border-[var(--pen)]" />
                    ) : (
                      <p key={key} className="truncate border-b border-transparent opacity-65">
                        {to[key]}
                      </p>
                    ),
                  )}
                </div>
              </div>
              <motion.span aria-hidden className="pointer-events-none absolute inset-0 bg-black" style={{ opacity: middle }} />
            </div>
            <Flap angle={down} edge="bottom">
              <div className="flex h-full flex-col justify-end px-[1.7em] pb-[1.5em] text-[.95em] leading-none">
                <div className="border-t border-[color-mix(in_oklab,var(--ink)_14%,transparent)] py-[.45em]">
                  {invoice.lines.slice(0, 3).map((l) => (
                    <p key={l.label} className="flex justify-between py-[.4em]">
                      <span>{l.label}</span>
                      <span className="relative tabular-nums">
                        {l.amount}
                        {l.old && pen("M0 6C14 3 26 7 40 4S58 6 62 3", 0.3, 0.28, "0 0 62 10", "-inset-x-[.25em] inset-y-0 h-full w-[calc(100%+.5em)]")}
                      </span>
                    </p>
                  ))}
                </div>
                <p className="flex justify-between border-t border-[color-mix(in_oklab,var(--ink)_14%,transparent)] pt-[1em] font-semibold">
                  <span>{invoice.total.label}</span>
                  <span className="relative tabular-nums">
                    {invoice.total.amount}
                    {pen("M30 3C62 -1 97 4 98 15C99 27 70 32 46 31C20 30 1 25 2 15C3 5 32 1 58 3C82 5 95 9 94 17C93 25 70 29 52 29", 0.85, 0.75, "0 0 100 33", "-inset-x-[.75em] -inset-y-[.6em] h-[calc(100%+1.2em)] w-[calc(100%+1.5em)]")}
                  </span>
                </p>
              </div>
            </Flap>
            <Flap angle={up} edge="top">
              <div className="px-[1.7em] pt-[1.55em]">
                <div className="flex items-start justify-between">
                  <span className="font-serif text-[1.95em] leading-none tracking-[-.01em]">Invoice</span>
                  <span className="-mt-[.25em] block size-[2.7em]">{logo}</span>
                </div>
                <dl className="mt-[.35em] text-[.82em] leading-[1.6]">
                  {[["Invoice number", invoice.number], ["Date of issue", invoice.issued], ["Date due", invoice.due]].map(([k, v]) => (
                    <div key={k} className="flex gap-[.4em]">
                      <dt className="opacity-60">{k}</dt>
                      <dd>{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </Flap>
          </div>
        </motion.div>
        <AnimatePresence>
          {open && flat && (
            <motion.button
              type="button"
              onClick={download}
              initial={{ opacity: 0, y: reduce ? 0 : "-.8em" }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ type: "spring", stiffness: 380, damping: 30 }}
              className={cn(focus, "absolute flex h-[2.6em] cursor-pointer items-center gap-[.5em] rounded-full bg-foreground px-[1.2em] leading-none font-medium text-background outline-offset-2 transition-opacity hover:opacity-85")}
              style={{ top: "calc(50% + 12.05em)" }}
            >
              {saved ? <Check className="size-[1.05em]" strokeWidth={2.6} /> : <Download className="size-[1.05em]" />}
              {saved ? "Saved" : "Download PDF"}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
