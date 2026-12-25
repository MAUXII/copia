"use client"

// Rebuilt from the camera in Genie (https://www.spottedinprod.com/apps/genie/793). Only the video was used.
import { useCallback, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode, type Ref, type WheelEvent } from "react"
import { X } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type GlowCameraHandle = {
  /** Pull the camera out by a share of the way, 0 to 1. Let go of it with `open` or `close`. */
  pull: (share: number) => void
  open: () => void
  close: () => void
  /** Take a picture, as the round button does. */
  shoot: () => void
}

export type GlowCameraProps = {
  /** What the camera covers, such as a chat. */
  children: ReactNode
  /** What the camera sees while `live` is off: a picture or a video. */
  view?: ReactNode
  /** Use the real camera. It asks for permission when it is first opened. */
  live?: boolean
  /** Which real camera to use. */
  facing?: "user" | "environment"
  /** Called with a picture as a data URL, or without one when `view` was on show. */
  onCapture?: (picture?: string) => void
  /** Called when the camera has opened or closed. */
  onOpenChange?: (open: boolean) => void
  /** How far you have to pull before it opens, in px. */
  distance?: number
  /** How bright the light inside is, 0 to 2. */
  glow?: number
  /** How fast the light runs, 0 to 3. */
  speed?: number
  /** First colour of the light. */
  coolColor?: string
  /** Second colour of the light. */
  warmColor?: string
  /** The body of the camera. */
  bodyColor?: string
  ref?: Ref<GlowCameraHandle>
  className?: string
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

const VERTEX = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}"
// Colour runs through a curved field in bands: dark, cool, pale, warm, dark. Near the edges it bends like in a lens.
const FRAGMENT = `precision highp float;varying vec2 v;
uniform float time,clear,power,ratio;uniform vec3 cool,warm;
vec3 ramp(float t){
  t=fract(t)*4.;
  vec3 dark=vec3(0.),pale=mix(cool,vec3(1.),.72),ember=warm*.34;
  if(t<1.)return mix(dark,cool,smoothstep(0.,1.,t));
  if(t<2.)return mix(cool,pale,smoothstep(0.,1.,t-1.));
  if(t<3.)return mix(pale,warm,smoothstep(0.,1.,t-2.));
  return mix(warm,mix(ember,dark,smoothstep(.4,1.,t-3.)),smoothstep(0.,1.,t-3.));
}
void main(){
  vec2 q=v*2.-1.;
  float side=pow(abs(q.x),3.6);
  float foot=pow(abs(q.y),2.2);
  float curve=(1.-q.x*q.x)*.3;
  float edge=max(side*.95,smoothstep(.2,1.35,-q.y+curve*-1.)*1.);
  edge=max(edge,smoothstep(.55,1.2,q.y-curve*.6));
  float t=time*.42-.2*q.y+.75*foot*sign(-q.y)*.5-.42*side;
  vec3 c=ramp(t);
  // As it opens the light leaves the middle and stays along the edge.
  float a=mix(1.,smoothstep(.05,1.,edge),smoothstep(.0,.62,clear));
  a*=1.-smoothstep(.72,1.,clear);
  c*=power;
  gl_FragColor=vec4(c*a,a);
}`

const EASE = "cubic-bezier(.2,.9,.25,1)"

/**
 * Pull the page down and a camera grows out of the top edge. Light runs inside it until it is big enough to
 * see through, and then it is the whole screen. The picture you take falls back into the page.
 */
export function GlowCamera({
  children,
  view,
  live = false,
  facing = "environment",
  onCapture,
  onOpenChange,
  distance = 230,
  glow = 1,
  speed = 1,
  coolColor = "#3357ff",
  warmColor = "#f08a66",
  bodyColor = "#000000",
  ref,
  className,
}: GlowCameraProps) {
  const still = useStill()
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(false)
  const [denied, setDenied] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const page = useRef<HTMLDivElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const glass = useRef<HTMLDivElement>(null)
  const scene = useRef<HTMLDivElement>(null)
  const tools = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const flash = useRef<HTMLSpanElement>(null)
  const shutter = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ id: number; y: number; x: number; from: number; on: boolean; at: number; time: number; speed: number } | null>(null)
  /** 0 is put away, 1 fills the screen. */
  const move = useRef({ value: 0, speed: 0, goal: 0, held: false, open: false, fill: 1 })
  const wake = useRef<() => void>(() => {})
  const wheel = useRef<ReturnType<typeof setTimeout>>(undefined)
  const latest = useRef({ glow, speed, coolColor, warmColor, still })
  useEffect(() => {
    latest.current = { glow, speed, coolColor, warmColor, still }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const box = root.current!
    const gl = el.getContext("webgl", { premultipliedAlpha: true, antialias: false })
    const u: Record<string, WebGLUniformLocation | null> = {}
    if (gl) {
      const program = gl.createProgram()!
      for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
        const shader = gl.createShader(type)!
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        gl.attachShader(program, shader)
      }
      gl.linkProgram(program)
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      gl.enableVertexAttribArray(0)
      gl.bindAttribLocation(program, 0, "p")
      gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0)
      for (const n of ["time", "clear", "power", "ratio", "cool", "warm"]) u[n] = gl.getUniformLocation(program, n)
    }
    let frame = 0
    let last = 0
    let time = 0
    let [w, h, em] = [1, 1, 14]
    const draw = (now: number) => {
      const o = latest.current
      const m = move.current
      const dt = Math.min(0.032, Math.max(0, now - last) / 1000)
      last = now
      time += dt * o.speed
      if (!m.held) {
        if (o.still) m.value = m.goal
        else for (let i = 0; i < 2; i++) {
          m.speed += ((m.goal - m.value) * 150 - m.speed * 23) * (dt / 2)
          m.value += m.speed * (dt / 2)
        }
        if (Math.abs(m.goal - m.value) < 0.0006 && Math.abs(m.speed) < 0.004) {
          m.value = m.goal
          m.speed = 0
        }
      }
      const v = Math.max(0, m.value)
      // First a small case under the top edge, then wider and wider.
      const small = Math.min(em * 11, w * 0.5)
      const grow = smooth(0.24, 1, v)
      const wide = mix(small * mix(0.62, 1, smooth(0, 0.16, v)), w, grow)
      const tall = mix(em * 0.2 + v * h * 0.86, h, smooth(0.3, 1, v))
      const chin = mix(em * 3.4, 0, smooth(0.45, 0.98, v)) * smooth(0, 0.18, v)
      const rim = mix(em * 0.42, 0, smooth(0.55, 1, v))
      const round = mix(em * 1.7, 0, smooth(0.8, 1, v))
      const b = body.current!.style
      b.visibility = v > 0.002 ? "visible" : "hidden"
      b.width = `${wide}px`
      b.height = `${tall}px`
      b.top = `${mix(em * 0.5, 0, smooth(0.4, 0.95, v)) - (1 - smooth(0, 0.07, v)) * em * 2}px`
      b.borderRadius = `${round}px`
      const g = glass.current!.style
      g.inset = `${chin}px ${rim}px ${rim}px`
      g.borderRadius = `${Math.max(0, mix(round - rim, round, grow))}px`
      const clear = smooth(0.28, 0.98, v)
      scene.current!.style.opacity = `${smooth(0.3, 0.75, v)}`
      // The scene keeps its place on the screen: the case is a window onto it.
      scene.current!.style.width = `${w}px`
      scene.current!.style.height = `${h}px`
      scene.current!.style.transform = `translate(${(-w + wide - rim * 2) / 2}px,${-chin}px) scale(${mix(1.16, 1, clear)})`
      tools.current!.style.opacity = `${smooth(0.72, 0.97, v)}`
      tools.current!.style.transform = `translateY(${(1 - smooth(0.7, 1, v)) * em * 1.6}px)`
      page.current!.style.filter = v > 0.02 && !o.still ? `blur(${(smooth(0.04, 0.7, v) * em * 0.5).toFixed(2)}px)` : ""
      page.current!.style.transform = v > 0.002 && !o.still ? `translateY(${smooth(0, 0.5, v) * em * 1.4}px)` : ""
      if (gl && clear < 1 && v > 0.002) {
        const k = 0.5
        const [cw, ch] = [Math.max(2, Math.round(wide * k)), Math.max(2, Math.round((tall - chin) * k))]
        if (el.width !== cw || el.height !== ch) {
          el.width = cw
          el.height = ch
        }
        gl.viewport(0, 0, cw, ch)
        gl.uniform1f(u.time, o.still ? 0.9 : time)
        gl.uniform1f(u.clear, clear)
        gl.uniform1f(u.power, o.glow)
        gl.uniform1f(u.ratio, cw / ch)
        gl.uniform3fv(u.cool, rgb(o.coolColor))
        gl.uniform3fv(u.warm, rgb(o.warmColor))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
      }
      el.style.opacity = clear < 1 ? "1" : "0"
      frame = m.held || m.value !== m.goal || (v > 0.002 && clear < 1) ? requestAnimationFrame(draw) : 0
      if (!frame && m.goal === 0) setShown(false)
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    const watch = new ResizeObserver(() => {
      w = box.offsetWidth
      h = box.offsetHeight
      em = parseFloat(getComputedStyle(box).fontSize)
      wake.current()
    })
    watch.observe(box)
    return () => {
      watch.disconnect()
      cancelAnimationFrame(frame)
      clearTimeout(wheel.current)
      wake.current = () => {}
    }
  }, [])

  const go = useCallback((next: boolean) => {
    const m = move.current
    m.held = false
    m.goal = next ? 1 : 0
    if (next) setShown(true)
    if (m.open !== next) {
      m.open = next
      setOpen(next)
      onOpenChange?.(next)
    }
    wake.current()
  }, [onOpenChange])

  const pull = useCallback((share: number) => {
    const m = move.current
    m.held = true
    m.speed = 0
    m.value = Math.max(0, share)
    if (share > 0) setShown(true)
    wake.current()
  }, [])

  // The real camera runs only while it can be seen.
  useEffect(() => {
    if (!live || !shown) return
    let stream: MediaStream | undefined
    let over = false
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: facing } })
      .then((s) => {
        stream = s
        if (over) return s.getTracks().forEach((t) => t.stop())
        setDenied(false)
        if (video.current) video.current.srcObject = s
      })
      .catch(() => !over && setDenied(true))
    return () => {
      over = true
      stream?.getTracks().forEach((t) => t.stop())
    }
  }, [live, shown, facing])

  const shoot = useCallback(() => {
    if (!move.current.open) return
    flash.current?.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.2 }, { opacity: 0 }], { duration: 320 })
    const v = video.current
    let picture: string | undefined
    if (v?.videoWidth) {
      const c = Object.assign(document.createElement("canvas"), { width: v.videoWidth, height: v.videoHeight })
      c.getContext("2d")!.drawImage(v, 0, 0)
      picture = c.toDataURL("image/jpeg", 0.86)
    }
    // A print of what was on show drops out of the bottom while the camera goes home.
    const from = scene.current
    if (from && !latest.current.still) {
      const box = root.current!
      const print = document.createElement("div")
      print.setAttribute("aria-hidden", "true")
      print.style.cssText = `position:absolute;inset:0;overflow:clip;z-index:6;pointer-events:none;border-radius:0`
      const copy = from.cloneNode(true) as HTMLElement
      copy.style.transform = "none"
      copy.style.opacity = "1"
      if (picture) copy.innerHTML = `<img src="${picture}" alt="" style="width:100%;height:100%;object-fit:cover">`
      print.append(copy)
      box.append(print)
      print.animate(
        [
          { transform: "none", borderRadius: "0", opacity: 1 },
          { transform: "translateY(6%) scale(.42) rotate(-3deg)", borderRadius: "3em", opacity: 1, offset: 0.62, easing: "ease-in" },
          { transform: "translateY(34%) scale(.16) rotate(2deg)", borderRadius: "6em", opacity: 0 },
        ],
        { duration: 720, easing: EASE, fill: "forwards" },
      ).onfinish = () => print.remove()
    }
    setTimeout(() => {
      onCapture?.(picture)
      go(false)
    }, 90)
  }, [go, onCapture])
  useImperativeHandle(ref, () => ({ pull, open: () => go(true), close: () => go(false), shoot }), [pull, go, shoot])

  useEffect(() => {
    if (open) shutter.current?.focus({ preventScroll: true })
  }, [open])

  /** True while whatever is under the finger can still scroll the way it is dragged. */
  const scrolled = (target: Element) => {
    for (let el: Element | null = target; el && el !== root.current; el = el.parentElement) if (el.scrollTop > 0) return true
    return false
  }
  const down = (e: PointerEvent) => {
    const el = e.target as Element
    if (e.button || drag.current || el.closest("input,textarea,button,a")) return
    if (!move.current.open && scrolled(el)) return
    drag.current = { id: e.pointerId, y: e.clientY, x: e.clientX, from: move.current.value, on: false, at: e.clientY, time: e.timeStamp, speed: 0 }
  }
  const moved = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    const [dx, dy] = [e.clientX - d.x, e.clientY - d.y]
    if (!d.on) {
      if (Math.abs(dy) < 6 || Math.abs(dx) > Math.abs(dy) || (move.current.open ? dy > 0 : dy < 0)) {
        if (Math.abs(dx) > 12) drag.current = null
        return
      }
      d.on = true
      root.current!.setPointerCapture(e.pointerId)
    }
    d.speed = mix(d.speed, (e.clientY - d.at) / Math.max(1, e.timeStamp - d.time), 0.5)
    d.at = e.clientY
    d.time = e.timeStamp
    // It gives a little less the further it is out.
    const way = d.from + (dy / distance) * (d.from > 0.5 ? 0.5 : 0.42)
    pull(Math.min(1, d.from > 0.5 ? way : way < 0.42 ? way : 0.42 + (way - 0.42) * 0.6))
  }
  const up = (e: PointerEvent) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    if (!d.on) return
    const far = move.current.value + d.speed * 0.16
    go(move.current.open ? far > 0.86 : far > 0.4)
  }
  const roll = (e: WheelEvent) => {
    if (move.current.open || e.ctrlKey || (e.deltaY < 0 ? scrolled(e.target as Element) : !move.current.held)) return
    const next = Math.max(0, move.current.value - (e.deltaY / distance) * 0.3)
    clearTimeout(wheel.current)
    if (next > 0.46) return go(true)
    pull(next)
    wheel.current = setTimeout(() => go(false), 170)
  }

  return (
    <div
      ref={root}
      onPointerDown={down}
      onPointerMove={moved}
      onPointerUp={up}
      onPointerCancel={up}
      onWheel={roll}
      onKeyDown={(e) => {
        if (e.key === "Escape" && move.current.open) {
          e.stopPropagation()
          go(false)
        }
      }}
      className={cn("relative isolate touch-pan-x overflow-clip text-[14px] select-none", className)}
      style={{ "--body": bodyColor } as CSSProperties}
    >
      <div ref={page} inert={open} className="absolute inset-0">
        {children}
      </div>
      {!open && (
        <button
          type="button"
          onClick={() => go(true)}
          className="absolute top-0 left-1/2 z-4 h-[1.4em] w-[6em] -translate-x-1/2 cursor-pointer rounded-b-[1em] outline-ring focus-visible:outline-2"
        >
          <span aria-hidden className="absolute top-[.45em] left-1/2 h-[.26em] w-[2.6em] -translate-x-1/2 rounded-full bg-foreground/20" />
          <span className="sr-only">Open the camera</span>
        </button>
      )}
      <div ref={body} inert={!open} role="dialog" aria-label="Camera" className="invisible absolute left-1/2 z-5 -translate-x-1/2 overflow-clip bg-(--body) shadow-[0_1.4em_3em_-1em_rgb(0_0_0/.45)]">
        <span aria-hidden className="absolute top-[.85em] left-1/2 z-2 size-[.38em] rounded-full bg-emerald-400" />
        <div ref={glass} className="absolute overflow-clip bg-(--body)">
          <div ref={scene} className="absolute top-0 left-0 origin-center">
            {shown && (live && !denied ? <video ref={video} autoPlay muted playsInline className={cn("size-full object-cover", facing === "user" && "-scale-x-100")} /> : view)}
          </div>
          <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />
        </div>
        <div ref={tools} className="absolute inset-x-0 bottom-0 grid place-items-center pb-(--camera-foot,2em) opacity-0">
          <button
            ref={shutter}
            type="button"
            aria-label="Take a picture"
            onClick={shoot}
            className="grid size-[4.6em] cursor-pointer place-items-center rounded-full border-[.22em] border-white/90 outline-white transition-transform duration-150 focus-visible:outline-2 focus-visible:outline-offset-4 active:scale-90"
          >
            <span className="size-[3.7em] rounded-full bg-white" />
          </button>
          <button
            type="button"
            aria-label="Close the camera"
            onClick={() => go(false)}
            className="absolute left-[calc(50%+4.4em)] grid size-[2.8em] cursor-pointer place-items-center rounded-full bg-black/35 text-white outline-white backdrop-blur-md transition-colors hover:bg-black/55 focus-visible:outline-2"
          >
            <X className="size-[1.2em]" strokeWidth={2.2} />
          </button>
        </div>
        <span ref={flash} aria-hidden className="pointer-events-none absolute inset-0 z-3 bg-white opacity-0" />
      </div>
      <span role="status" className="sr-only">
        {open ? (live && denied ? "The camera is not allowed" : "Camera open") : ""}
      </span>
    </div>
  )
}
