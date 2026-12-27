"use client"

import { AnimatePresence, motion, MotionConfig, useReducedMotion } from "motion/react"
import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type WirePhoto = { id: string; src: string; alt: string; name: string; kind?: string; year?: string }

export type WireCarouselProps = {
  /** Three to sixteen. They repeat without an end. */
  photos: WirePhoto[]
  /** Words in the ring at the start. Without them there is no ring. */
  title?: string
  /** Width of the photo in the middle, in parts of the box. */
  size?: number
  /** Thickness of the wire. 0 takes it away. */
  wire?: number
  /** Round corners, 0 to 1. */
  radius?: number
  /** The wheel goes from photo to photo. */
  wheel?: boolean
  /** Text of the small label at the pointer. */
  action?: string
  onChange?: (index: number) => void
  onSelect?: (index: number) => void
  className?: string
}

const MAX = 16
const VERTEX = `varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const FRAGMENT = `precision highp float;
uniform sampler2D map;uniform vec2 area,cells,pointer;uniform vec4 seat[${MAX}];uniform vec2 half_[${MAX}];uniform float wires[${MAX}];uniform int count;
uniform float radius,shake,time;varying vec2 v;
float box(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
vec2 turn(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x+s*p.y,-s*p.x+c*p.y);}
vec3 photo(int i,vec2 local,vec2 b){
  // Past the edge the last pixels go on: that is what the wire is made of.
  vec2 u=clamp(local/b*.5+.5,.02,.98);float n=float(i);
  vec2 cell=vec2(mod(n,cells.x),floor(n/cells.x));
  return texture2D(map,(cell+u)/cells).rgb;
}
void main(){
  vec2 p=(v-.5)*area;
  // Fast photos lose their straight edges.
  p+=vec2(sin(p.y*.09+time*9.),cos(p.x*.07-time*7.))*shake;
  float d=1e5;vec3 o=vec3(0.);float sum=0.;
  for(int i=0;i<${MAX};i++){
    if(i>=count)break;
    vec4 s=seat[i];if(s.w<.01)continue;
    vec2 l=turn(p-s.xy,s.z);vec2 b=half_[i];
    float e=box(l,b,radius*b.y);
    float k=wires[i]>.05?b.y*.16:.001;
    float h=max(k-abs(d-e),0.)/k;d=min(d,e)-h*h*k*.25;
    float w=1./(1.+exp(clamp(e*.5,-20.,20.)));w=pow(w,3.)+1e-9*exp(-max(e,0.)*.05);
    o+=photo(i,l,b)*w;sum+=w;
  }
  for(int i=0;i<${MAX};i++){
    if(i>=count)break;
    float w=wires[i];if(w<.05)continue;
    int j=i+1;if(j>=count)j=0;
    vec4 a,c;vec2 ab,cb;
    a=seat[i];ab=half_[i];
    for(int n=0;n<${MAX};n++){if(n==j){c=seat[n];cb=half_[n];}}
    // From the middle of one lower edge to the middle of the next upper edge.
    vec2 A=a.xy-turn(vec2(0.,ab.y*.94),-a.z),B=c.xy+turn(vec2(0.,cb.y*.94),-c.z);
    vec2 m=B-A;float t=clamp(dot(p-A,m)/dot(m,m),0.,1.);
    vec2 at=A+m*t;at.x+=pointer.x*sin(t*3.14159)*exp(-pow((t-pointer.y)*3.,2.))*step(.5,1.-abs(at.y-p.y)/area.y);
    float f=abs(t*2.-1.);
    float r=w*(.32+2.6*pow(f,5.)+5.*pow(f,22.));
    float e=length(p-at)-r;
    float k=ab.y*.12;float h=max(k-abs(d-e),0.)/k;d=min(d,e)-h*h*k*.25;
    if(e<1.5){
      vec2 l1=turn(p-a.xy,a.z),l2=turn(p-c.xy,c.z);
      vec3 x=mix(photo(i,l1,ab),photo(j,l2,cb),smoothstep(.2,.8,t));
      float g=smoothstep(1.5,-1.,e)*smoothstep(-2.,6.,min(box(l1,ab,radius*ab.y),box(l2,cb,radius*cb.y)));
      o=mix(o/max(sum,1e-9),x,g);sum=1.;
    }
  }
  float a=1.-smoothstep(-.7,.7,d);
  if(a<.004)discard;
  gl_FragColor=vec4(o/max(sum,1e-9),a);
  #include <colorspace_fragment>
}`
const wrap = (v: number, n: number) => ((((v + n / 2) % n) + n) % n) - n / 2
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * (3 - 2 * t)

/** Photos hang under each other on an elastic wire that is drawn out of their own pixels. */
export function WireCarousel({ photos, title, size = 0.3, wire = 1, radius = 0.16, wheel = true, action = "View", onChange, onSelect, className }: WireCarouselProps) {
  const calm = useReducedMotion()
  const n = Math.min(MAX, photos.length)
  const root = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLSpanElement>(null)
  const pos = useRef({ now: 0, goal: 0 })
  const drag = useRef<{ y: number; from: number; moved: boolean; time: number; speed: number } | null>(null)
  const mouse = useRef({ x: 0, y: 0, on: false })
  const look = useRef({ size, wire, radius, calm })
  const told = useRef(onChange)
  const [at, setAt] = useState(0)
  const [ring, setRing] = useState(!!title && !calm)
  const [over, setOver] = useState(false)
  const sources = photos.slice(0, n).map((p) => p.src).join("\n")
  useEffect(() => {
    look.current = { size, wire, radius, calm }
    told.current = onChange
  }, [size, wire, radius, calm, onChange])

  useEffect(() => {
    const el = root.current
    const files = sources.split("\n").filter(Boolean)
    if (!el || !files.length) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false })
    } catch {
      return
    }
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%"
    renderer.domElement.setAttribute("aria-hidden", "true")
    el.prepend(renderer.domElement)
    // All photos on one sheet, so the shader needs one texture only.
    const cols = Math.ceil(Math.sqrt(files.length))
    const rows = Math.ceil(files.length / cols)
    const sheet = document.createElement("canvas")
    sheet.width = cols * 600
    sheet.height = rows * 400
    const pen = sheet.getContext("2d")!
    const map = new THREE.CanvasTexture(sheet)
    map.colorSpace = THREE.SRGBColorSpace
    let ready = 0
    let gone = false
    files.forEach((src, i) => {
      const img = new Image()
      img.crossOrigin = "anonymous"
      img.onload = () => {
        const s = Math.max(600 / img.width, 400 / img.height)
        const [w, h] = [600 / s, 400 / s]
        // The sheet is read from below.
        pen.drawImage(img, (img.width - w) / 2, (img.height - h) / 2, w, h, (i % cols) * 600, (rows - 1 - Math.floor(i / cols)) * 400, 600, 400)
        map.needsUpdate = true
        ready++
      }
      img.onerror = () => ready++
      img.src = src
    })
    const uniforms = {
      map: { value: map }, area: { value: new THREE.Vector2(1, 1) }, cells: { value: new THREE.Vector2(cols, rows) }, pointer: { value: new THREE.Vector2(0, 0.5) },
      seat: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, half_: { value: Array.from({ length: MAX }, () => new THREE.Vector2(1, 1)) }, wires: { value: new Array<number>(MAX).fill(0) },
      count: { value: files.length }, radius: { value: 0.2 }, shake: { value: 0 }, time: { value: 0 },
    }
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true })
    const plane = new THREE.PlaneGeometry(2, 2)
    const scene = new THREE.Scene()
    scene.add(new THREE.Mesh(plane, material))
    const camera = new THREE.Camera()
    let [W, H] = [1, 1]
    const observer = new ResizeObserver(() => {
      W = el.clientWidth
      H = el.clientHeight
      renderer.setSize(W, H, false)
      uniforms.area.value.set(W, H)
    })
    observer.observe(el)
    let raf = 0
    let last = 0
    let begin = 0
    let mark = -1
    let stretch = 0
    let bend = 0
    let push = 0
    const intro = el.dataset.ring === "true"
    const paint = (now: number) => {
      raf = requestAnimationFrame(paint)
      if (gone || ready < files.length || W < 2) return
      if (!begin) begin = now
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016)
      last = now
      const s = look.current
      const p = pos.current
      const total = files.length
      const before = p.now
      p.now = s.calm ? p.goal : p.now + (p.goal - p.now) * (1 - Math.exp(-dt * 7))
      if (Math.abs(p.goal - p.now) < 0.0005) p.now = p.goal
      const speed = (p.now - before) / dt
      const age = (now - begin) / 1000
      // One photo, then the ring, then the ring grows until one photo fills the middle.
      const spread = intro ? smooth(Math.min(1, Math.max(0, (age - 0.35) / 0.8))) : 1
      const open = intro ? smooth(Math.min(1, Math.max(0, (age - 1.9) / 1.1))) : 1
      if (open > 0.25) setRing(false)
      const w = Math.min(W * s.size, H * 0.46, 420)
      const small = Math.min(W, H) * 0.075
      const width = mix(small, w, open)
      const height = width * 0.66
      const step = mix((Math.PI * 2) / total, Math.max(0.36, (Math.PI * 2) / Math.max(18, total)), open)
      const far = (w * 0.66 * 1.62) / Math.sin(0.36)
      const R = mix(Math.min(W, H) * 0.39 * spread, far, open)
      const middle = mix(0, -R, open)
      stretch += ((Math.abs(speed) > 1.2 || open < 0.98 ? 0 : 1) - stretch) * (1 - Math.exp(-dt * (Math.abs(speed) > 1.2 ? 12 : 3.4)))
      const m = mouse.current
      const near = m.on && Math.abs(m.x) < w * 0.3 ? m.x * 0.55 : 0
      // The wire gives way like a string.
      push += ((near - bend) * 190 - push * 9) * dt
      bend += push * dt
      const thick = w * 0.02 * s.wire
      for (let i = 0; i < total; i++) {
        const off = wrap(i - p.now, total)
        const angle = -off * step
        const shown = Math.abs(angle) < Math.PI * mix(1.01, 0.42, open) ? 1 : 0
        uniforms.seat.value[i].set(middle + Math.cos(angle) * R, Math.sin(angle) * R, mix(0, angle * (open > 0 ? mix(1, 0.8, open) : 1), Math.max(spread, open)), shown && (spread > 0.02 || Math.abs(off) < 0.5) ? 1 : 0)
        uniforms.half_.value[i].set(width / 2, height / 2)
        uniforms.wires.value[i] = shown && total > 2 && off > -2 && off < 1.2 ? thick * stretch * (off > -1.2 ? 1 : 0.4) : 0
      }
      uniforms.pointer.value.set(bend, 0.5)
      uniforms.radius.value = s.radius * 1.4
      uniforms.shake.value = s.calm ? 0 : Math.min(3.2, Math.abs(speed) * 0.7) * open
      uniforms.time.value = now / 1000
      renderer.render(scene, camera)
      const next = ((Math.round(p.now) % total) + total) % total
      if (next !== mark) {
        if (mark >= 0) told.current?.(next)
        mark = next
        setAt(next)
      }
    }
    raf = requestAnimationFrame(paint)
    return () => {
      gone = true
      cancelAnimationFrame(raf)
      observer.disconnect()
      map.dispose()
      plane.dispose()
      material.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [sources])

  const go = (by: number) => (pos.current.goal = Math.round(pos.current.goal) + by)
  const goTo = (i: number) => go(Math.round(wrap(i - pos.current.goal, n)))
  useEffect(() => {
    const el = root.current
    if (!el || !wheel) return
    let sum = 0
    let rest = 0
    const turn = (e: WheelEvent) => {
      e.preventDefault()
      if (e.timeStamp - rest < 260) return
      sum = Math.abs(sum) > 0 && Math.sign(sum) !== Math.sign(e.deltaY) ? e.deltaY : sum + e.deltaY
      if (Math.abs(sum) < 40) return
      go(Math.sign(sum))
      sum = 0
      rest = e.timeStamp
    }
    el.addEventListener("wheel", turn, { passive: false })
    return () => el.removeEventListener("wheel", turn)
  }, [wheel])

  const step = () => ((root.current?.clientWidth ?? 600) * size * 0.66 * 1.62) || 200
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button || (e.target as Element).closest("button")) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { y: e.clientY, from: pos.current.goal, moved: false, time: performance.now(), speed: 0 }
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2
    const y = e.clientY - box.top - box.height / 2
    mouse.current = { x, y, on: e.pointerType === "mouse" }
    const w = Math.min(box.width * size, box.height * 0.46, 420)
    setOver(e.pointerType === "mouse" && Math.abs(x) < w / 2 && Math.abs(y) < w * 0.33)
    if (label.current) label.current.style.transform = `translate(${e.clientX - box.left}px, ${e.clientY - box.top}px)`
    const d = drag.current
    if (!d) return
    if (Math.abs(e.clientY - d.y) > 4) d.moved = true
    const to = d.from - (e.clientY - d.y) / step()
    const now = performance.now()
    d.speed = d.speed * 0.5 + ((to - pos.current.goal) / Math.max(8, now - d.time)) * 500
    d.time = now
    if (d.moved) pos.current.goal = to
  }
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) pos.current.goal = Math.round(pos.current.goal + Math.max(-1.4, Math.min(1.4, d.speed * 0.25)))
    else {
      const box = e.currentTarget.getBoundingClientRect()
      const y = (e.clientY - box.top - box.height / 2) / step()
      if (Math.abs(y) > 0.55) go(Math.sign(y))
      else if (Math.abs(e.clientX - box.left - box.width / 2) < (box.width * size) / 2) onSelect?.(at)
    }
  }
  const key = (e: KeyboardEvent) => {
    if (e.target !== e.currentTarget) return
    const by = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]
    if (by) {
      e.preventDefault()
      go(by)
    } else if (e.key === "Enter") onSelect?.(at)
  }
  const now = photos[at]
  const side = (text: string | undefined, extra?: string) => (
    <span className={cn("grid min-w-0 *:[grid-area:1/1]", extra)}>
      <AnimatePresence initial={false}>
        <motion.span key={`${at}-${text}`} className="truncate" initial={{ opacity: 0, filter: "blur(5px)", x: -4 }} animate={{ opacity: 1, filter: "blur(0px)", x: 0 }} exit={{ opacity: 0, filter: "blur(5px)", x: 4 }} transition={{ duration: 0.3 }}>
          {text}
        </motion.span>
      </AnimatePresence>
    </span>
  )

  return (
    <MotionConfig reducedMotion="user">
      <div
        ref={root}
        data-ring={ring}
        role="group"
        aria-roledescription="carousel"
        aria-label={now?.alt}
        tabIndex={0}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => { mouse.current.on = false; setOver(false) }}
        onKeyDown={key}
        className={cn("@container relative size-full cursor-grab touch-none overflow-hidden bg-background text-[12px] text-foreground outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-ring active:cursor-grabbing @[700px]:text-[13px]", className)}
      >
        <AnimatePresence>
          {ring && (
            <motion.p key="title" className="pointer-events-none absolute inset-0 grid place-items-center text-xl font-medium tracking-tight" initial={{ opacity: 0, filter: "blur(8px)" }} animate={{ opacity: 1, filter: "blur(0px)" }} exit={{ opacity: 0, filter: "blur(8px)" }} transition={{ duration: 0.45, delay: ring ? 0.8 : 0 }}>{title}</motion.p>
          )}
        </AnimatePresence>
        <motion.div initial={false} animate={{ opacity: ring ? 0 : 1 }} transition={{ duration: 0.5, delay: ring ? 0 : 0.7 }} aria-live="polite">
          <div className="pointer-events-none absolute top-1/2 left-4 flex w-[calc(50%-1rem-var(--half))] -translate-y-1/2 items-baseline gap-3 pr-3 font-medium @max-[500px]:top-auto @max-[500px]:bottom-4 @max-[500px]:w-1/2 @[700px]:left-6" style={{ "--half": `${size * 52}cqw` } as React.CSSProperties}>
            <span className="text-[0.8em] text-muted-foreground tabular-nums">{String(at + 1).padStart(2, "0")}</span>
            {side(now?.name)}
          </div>
          <div className="pointer-events-none absolute top-1/2 right-4 flex w-[calc(50%-1rem-var(--half))] -translate-y-1/2 items-baseline justify-end gap-3 pl-3 text-right font-medium @max-[500px]:top-auto @max-[500px]:bottom-4 @max-[500px]:w-1/2 @[700px]:right-6" style={{ "--half": `${size * 52}cqw` } as React.CSSProperties}>
            {side(now?.kind)}
            {side(now?.year, "text-[0.8em] text-muted-foreground tabular-nums shrink-0")}
          </div>
          <div className="absolute top-3 right-4 grid justify-items-end text-[9px] leading-[13px] @[700px]:top-5 @[700px]:right-6 @[700px]:text-[10px] @[700px]:leading-[15px]">
            {photos.slice(0, n).map((p, i) => (
              <button key={p.id} type="button" aria-current={i === at} onClick={() => goTo(i)} className={cn("rounded-sm outline-none transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring", i === at ? "opacity-100" : "opacity-25")}>{p.name}</button>
            ))}
          </div>
        </motion.div>
        {onSelect && (
          <span ref={label} aria-hidden className="pointer-events-none absolute top-0 left-0">
            <motion.span className="absolute top-3 left-3 block rounded-full bg-foreground/85 px-2.5 py-1 text-[11px] leading-4 font-medium whitespace-nowrap text-background backdrop-blur" initial={false} animate={{ opacity: over && !ring ? 1 : 0, scale: over && !ring ? 1 : 0.7 }} transition={{ type: "spring", stiffness: 480, damping: 32 }} style={{ originX: 0, originY: 0 }}>{action}</motion.span>
          </span>
        )}
      </div>
    </MotionConfig>
  )
}
