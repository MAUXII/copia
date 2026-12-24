"use client"

import { useEffect, useRef, useState } from "react"
import { ResizeGrip, type ResizeGripProps } from "./resize-grip"

const NOTE = `Hi all, the new boathouse opens on Friday at nine.

Bring the blue kayaks round to the north dock first. The paint on the red ones is still wet, so leave them on the rack until Sunday.

Mina has the keys and the spare paddles. If the wind turns, we meet in the shed and start with the coffee.

Two more pairs of hands would help with the ramp.`

/** One pull, in shares of the free room: down, out past the limit, and back. Times are in ms. */
const PATH = [[0, 0, 0], [500, 0, 0], [1150, 0.1, 0.95], [1500, 0.1, 1], [2300, 1, 0.55], [2650, 1.12, 1.45], [3500, 1.14, 1.5], [3560, 1.14, 1.5]]

/** A note for the team. It is pulled bigger and let go by itself until you take the corner. */
export default function Demo({ color, axis = "both", ...props }: Pick<ResizeGripProps, "axis" | "dot" | "stretch" | "color">) {
  const stage = useRef<HTMLDivElement>(null)
  const taken = useRef(false)
  const [room, setRoom] = useState({ w: 480, h: 300, line: 26 })
  const { w, h, line } = room

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const read = () => {
      const box = el.getBoundingClientRect()
      setRoom({ w: el.clientWidth, h: box.height, line: parseFloat(getComputedStyle(el).fontSize) * 1.55 })
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // Under the last line there is a free strip for the grip and its label.
  const pad = line * 2.7
  const lines = (n: number) => Math.round(line * n + pad)
  const most = Math.max(4, Math.floor((h - pad - line * 3.2 - (h > 500 ? 128 : 26)) / line))
  const small = { width: Math.round(Math.min(w * 0.7, line * 15)), height: lines(h > 500 ? 3 : 2) }
  // Room at the side for the pull past the limit.
  const big = { width: Math.min(w - line * 1.2, line * 26), height: lines(Math.min(most, w > 600 ? 10 : 13)) }

  useEffect(() => {
    let timer = 0
    let raf = 0
    if (taken.current) return
    const grip = stage.current?.querySelector<HTMLElement>("button")
    const send = (type: string, x: number, y: number) => grip?.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 77, clientX: x, clientY: y }))
    const run = (back: boolean) => {
      const from = performance.now()
      const span = { x: big.width - small.width, y: big.height - small.height }
      const frame = (now: number) => {
        const t = now - from
        let i = PATH.findIndex((p) => p[0] > t)
        if (i < 0) i = PATH.length - 1
        const [a, b] = [PATH[Math.max(0, i - 1)], PATH[i]]
        const f = Math.min(1, Math.max(0, (t - a[0]) / Math.max(1, b[0] - a[0])))
        const e = f * f * (3 - 2 * f)
        const [x, y] = [a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]
        // The box is centred, so its corner only goes half as far as the box grows.
        const way = (v: number, all: number) => (Math.min(1, v) / 2 + (back ? 0 : Math.max(0, v - 1))) * all * (back ? -1 : 1)
        send("pointermove", way(x, span.x), way(y, span.y))
        if (t < PATH[PATH.length - 1][0]) raf = requestAnimationFrame(frame)
        else {
          send("pointerup", 0, 0)
          timer = window.setTimeout(() => start(!back), 1300)
        }
      }
      raf = requestAnimationFrame(frame)
    }
    const start = (back: boolean) => {
      if (taken.current) return
      send("pointerdown", 0, 0)
      grip?.blur()
      run(back)
    }
    timer = window.setTimeout(() => start(false), 500)
    const stop = (e: Event) => {
      if (!e.isTrusted) return
      taken.current = true
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      send("pointerup", 0, 0)
    }
    addEventListener("pointerdown", stop, true)
    addEventListener("keydown", stop, true)
    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      removeEventListener("pointerdown", stop, true)
      removeEventListener("keydown", stop, true)
    }
  }, [big.width, big.height, small.width, small.height])

  return (
    <div className="flex flex-1 flex-col items-center overflow-clip px-[1.2em] text-[clamp(14px,2.1vw,25px)] [@media(min-height:520px)]:pb-28">
      <div ref={stage} className="flex w-full min-h-0 flex-1 flex-col items-center justify-center">
        <ResizeGrip
          axis={axis}
          {...props}
          color={color === "#000000" ? undefined : color}
          defaultWidth={small.width}
          defaultHeight={small.height}
          minWidth={line * 8}
          minHeight={lines(1)}
          maxWidth={big.width}
          maxHeight={big.height}
          step={line}
          readout={({ height }) => {
            const n = Math.round((height - pad) / line)
            return `${n} ${n === 1 ? "line" : "lines"}`
          }}
        >
          <span className="absolute bottom-[calc(100%+.8em)] left-[.4em] text-[.86em] leading-none font-medium">Note to the team</span>
          <span className="absolute top-[calc(100%+.9em)] left-[.4em] text-[.78em] leading-none whitespace-nowrap text-muted-foreground">Markdown works here.</span>
          <div className="size-full px-[1.1em]" style={{ paddingTop: line * 0.8, paddingBottom: line * 1.3 }}>
            <textarea aria-label="Note to the team" defaultValue={NOTE} spellCheck={false} className="block size-full resize-none [mask-image:linear-gradient(#000_calc(100%_-_.9em),transparent)] overflow-hidden bg-transparent outline-none" style={{ lineHeight: `${line}px` }} />
          </div>
        </ResizeGrip>
      </div>
    </div>
  )
}
