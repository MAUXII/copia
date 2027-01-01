"use client"

// Rebuilt from Ink Bloom by Lorenzo Cabra (https://x.com/cabralorenzo/status/2114082220566860026). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react"
import { ChevronLeft, ChevronRight } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

/** Loads a picture whose pixels can be read. A plain <img> may have cached a copy without the CORS header, so a failure asks the server once more. */
function loadReadable(img: HTMLImageElement, src: string) {
  const { onerror } = img
  img.crossOrigin = "anonymous"
  img.onerror = () => {
    img.onerror = onerror
    fetch(src, { cache: "reload" })
      .then((answer) => (answer.ok ? answer.blob() : Promise.reject()))
      .then((blob) => {
        img.src = URL.createObjectURL(blob)
      })
      .catch(() => onerror?.call(img, "error"))
  }
  img.src = src
}

export type InkBloomImage = {
  src: string
  alt: string
  /** The point that stays in view when the picture is cropped, from 0 to 1. The middle by default. */
  focus?: [x: number, y: number]
}

export type InkBloomProps = {
  /** The pictures, in order. They need CORS when they come from another site. */
  images: InkBloomImage[]
  /** The picture on show. Leave it out and the piece keeps its own place. */
  index?: number
  /** Where a change of `index` starts, from 0 to 1 across and down. */
  origin?: [x: number, y: number]
  /** Called when a press or a key asks for another picture, and with the place it was pressed. */
  onIndexChange?: (index: number, origin: [x: number, y: number]) => void
  /** Seconds until the ink has covered the picture. */
  duration?: number
  /** How ragged the edge of the ink is, 0 to 2. */
  roughness?: number
  /** How strongly the wet edge bends the pictures, 0 to 2. */
  bend?: number
  /** Size of the hole while you hold, as a share of the shorter side. */
  peek?: number
  /** The wet line just outside the ink. */
  edgeColor?: string
  /** The two arrow buttons. */
  buttonColor?: string
  /** The arrows on them. */
  arrowColor?: string
  className?: string
}

type Bloom = {
  picture: number
  /** Centre and radius, in shares of the shorter side. */
  x: number
  y: number
  r: number
  speed: number
  /** Radius it left from, and seconds since, once it is let go. */
  from: number
  age: number
  mode: "hold" | "open" | "close"
  seed: number
}

const MAX = 3
const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float unit,rough,bend;uniform vec3 edge;
uniform sampler2D t0,t1,t2,t3;uniform vec4 f0,f1,f2,f3;
uniform vec4 b1,b2,b3;uniform vec3 fade;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
// How far outside the ink a point is. Broad lobes, then torn fibres that show once it is big.
float ink(vec2 p,vec4 b){
  vec2 d=p-b.xy;float l=length(d);
  vec2 way=d/max(l,.0001);
  float lobes=noise(way*1.7+b.w*7.)-.5+.5*(noise(p*3.4+b.w*13.)-.5);
  float fibres=(noise(p*13.+b.w)-.5)+.6*(noise(p*31.)-.5);
  return l-b.z*(1.+rough*.42*lobes)-rough*.034*fibres*smoothstep(.04,.4,b.z);
}
vec2 fit(vec2 p,vec4 f){return clamp(p*unit/size*f.xy+f.zw,0.,1.);}
vec3 lay(vec3 under,sampler2D tex,vec4 f,vec4 b,float fade,vec2 p){
  if(b.z<=0.||fade<=0.)return under;
  float d=ink(p,b);
  vec2 way=normalize(p-b.xy+.0001);
  float wide=.05+.05*smoothstep(0.,.5,b.z);
  // Inside, the picture is pulled in along the edge like water in a drop, and settles as the ink spreads.
  float lens=exp(-pow(d/wide,2.));
  vec2 q=p-way*lens*wide*.9*bend-(p-b.xy)*.16*bend*(1.-smoothstep(0.,1.5,b.z));
  vec3 c=texture2D(tex,fit(q,f)).rgb;
  c+=.1*bend*exp(-pow((d+wide*.35)/(wide*.22),2.))*dot(way,normalize(vec2(-.5,-.8)));
  float line=1.5/unit;
  float in_=smoothstep(line,-line,d);
  under=mix(under,edge,.34*exp(-max(d,0.)/(wide*.32))*(1.-in_));
  return mix(under,c,in_*fade);
}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/unit;
  // The picture below bulges away from the ink that is on top of it.
  vec2 q=p;
  if(b1.z>0.){float d=ink(p,b1);q-=normalize(p-b1.xy+.0001)*exp(-max(d,0.)/.05)*.035*bend*smoothstep(0.,.1,b1.z);}
  vec3 c=texture2D(t0,fit(q,f0)).rgb;
  c=lay(c,t1,f1,b1,fade.x,p);c=lay(c,t2,f2,b2,fade.y,p);c=lay(c,t3,f3,b3,fade.z,p);
  gl_FragColor=vec4(c,1.);
}`

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

/**
 * Pictures that spread into each other like spilled ink. Press anywhere and the next one runs out from
 * under your finger. Hold, and it stays a small wet hole that you can move around to peek through.
 */
export function InkBloom({
  images,
  index: indexProp,
  origin = [0.5, 0.5],
  onIndexChange,
  duration = 1.15,
  roughness = 1,
  bend = 1,
  peek = 0.2,
  edgeColor = "#140c06",
  buttonColor = "#ffffff",
  arrowColor = "#111111",
  className,
}: InkBloomProps) {
  const reduce = useStill()
  const count = images.length
  const [own, setOwn] = useState(0)
  const index = (((indexProp ?? own) % count) + count) % count
  const [drawn, setDrawn] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  /** The picture everything is on its way to. */
  const goal = useRef(index)
  const blooms = useRef<Bloom[]>([])
  const wake = useRef<() => void>(() => {})
  const pointer = useRef<{ id: number; bloom: Bloom } | null>(null)
  const latest = useRef({ images, duration, roughness, bend, peek, edgeColor, reduce })
  useEffect(() => {
    latest.current = { images, duration, roughness, bend, peek, edgeColor, reduce }
    wake.current()
  })

  const start = (picture: number, x: number, y: number, mode: Bloom["mode"]) => {
    const { offsetWidth: w, offsetHeight: h } = root.current!
    const unit = Math.min(w, h) || 1
    const bloom: Bloom = { picture, x: (x * w) / unit, y: (y * h) / unit, r: 0, speed: 0, from: 0, age: 0, mode, seed: Math.random() * 10 }
    blooms.current.push(bloom)
    wake.current()
    return bloom
  }
  const go = (by: number, at: [number, number]) => {
    if (count < 2) return
    const next = (goal.current + by + count) % count
    goal.current = next
    start(next, at[0], at[1], "open")
    setOwn(next)
    onIndexChange?.(next, at)
  }
  // A change from outside blooms too, unless a press here already did.
  const [ox, oy] = origin
  useEffect(() => {
    if (goal.current === index) return
    goal.current = index
    start(index, ox, oy, "open")
  }, [index, ox, oy])

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { alpha: false, antialias: false })
    if (!el || !gl) return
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
    const at = gl.getAttribLocation(program, "p")
    gl.enableVertexAttribArray(at)
    gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0)
    const u = Object.fromEntries(["size", "unit", "rough", "bend", "edge", "fade", "t0", "t1", "t2", "t3", "f0", "f1", "f2", "f3", "b1", "b2", "b3"].map((n) => [n, gl.getUniformLocation(program, n)]))
    for (let i = 0; i <= MAX; i++) gl.uniform1i(u[`t${i}`], i)

    const pictures = new Map<string, { texture: WebGLTexture; ratio: number } | null>()
    let gone = false
    let base = goal.current
    let frame = 0
    let last = 0
    const load = (i: number) => {
      const src = latest.current.images[(i + latest.current.images.length) % latest.current.images.length]?.src
      if (!src || pictures.has(src)) return
      pictures.set(src, null)
      const img = new Image()
      img.onload = () => {
        if (gone) return
        const texture = gl.createTexture()!
        gl.activeTexture(gl.TEXTURE0)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
        pictures.set(src, { texture, ratio: img.naturalWidth / img.naturalHeight })
        start()
      }
      loadReadable(img, src)
    }
    const ready = (i: number) => pictures.get(latest.current.images[i]?.src)

    const draw = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      const unit = Math.min(el.width, el.height)
      const [w, h] = [el.width / unit, el.height / unit]
      const list = blooms.current
      // More presses than layers: the oldest one is taken as done.
      while (list.length > MAX) base = list.shift()!.picture
      const fades = [0, 0, 0]
      list.forEach((b, i) => {
        load(b.picture)
        fades[i] = 1
        if (!ready(b.picture)) return
        b.age += dt
        const reach = Math.max(...[0, w].flatMap((x) => [0, h].map((y) => Math.hypot(x - b.x, y - b.y)))) * 1.34
        if (o.reduce) {
          b.r = reach
          fades[i] = Math.min(1, b.age / 0.35)
          if (b.mode === "close") fades[i] = 0
        } else if (b.mode === "open") {
          const t = Math.min(1, b.age / o.duration)
          b.r = b.from + (reach - b.from) * (1 - (1 - t) ** 2.4) * (0.35 + 0.65 * Math.min(1, t * 4))
        } else {
          const to = b.mode === "hold" ? o.peek : 0
          b.speed += ((to - b.r) * (to ? 190 : 260) - b.speed * (to ? 14 : 30)) * dt
          b.r = Math.max(0, b.r + b.speed * dt)
        }
      })
      // The first one becomes the ground once it covers everything.
      while (list[0] && list[0].mode === "open" && list[0].age >= (o.reduce ? 0.35 : o.duration)) base = list.shift()!.picture
      for (let i = list.length - 1; i >= 0; i--) if (list[i].mode === "close" && list[i].r < 0.004) list.splice(i, 1)
      fades.splice(0, 3, ...[0, 1, 2].map((i) => (list[i] && ready(list[i].picture) ? (o.reduce ? Math.min(1, list[i].age / 0.35) : 1) : 0)))
      load(base)
      if (!ready(base)) return void (frame = 0)

      const lay = (slot: number, picture: number) => {
        const p = ready(picture)
        if (!p) return
        gl.activeTexture(gl.TEXTURE0 + slot)
        gl.bindTexture(gl.TEXTURE_2D, p.texture)
        const box = el.width / el.height
        const [fx, fy] = p.ratio > box ? [box / p.ratio, 1] : [1, p.ratio / box]
        const [ax, ay] = o.images[picture].focus ?? [0.5, 0.5]
        gl.uniform4f(u[`f${slot}`], fx, fy, (1 - fx) * ax, (1 - fy) * ay)
      }
      lay(0, base)
      for (let i = 0; i < MAX; i++) {
        const b = list[i]
        if (b) lay(i + 1, b.picture)
        gl.uniform4f(u[`b${i + 1}`], b?.x ?? 0, b?.y ?? 0, b && fades[i] ? b.r : 0, b?.seed ?? 0)
      }
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform1f(u.unit, unit)
      gl.uniform1f(u.rough, o.roughness)
      gl.uniform1f(u.bend, o.reduce ? 0 : o.bend)
      gl.uniform3fv(u.edge, rgb(o.edgeColor))
      gl.uniform3f(u.fade, fades[0], fades[1], fades[2])
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      setDrawn(true)
      for (const by of [1, -1]) load(goal.current + by)
      frame = list.length ? requestAnimationFrame(draw) : 0
    }
    const start = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.max(1, Math.round(el.offsetWidth * dpr))
      el.height = Math.max(1, Math.round(el.offsetHeight * dpr))
      gl.viewport(0, 0, el.width, el.height)
      cancelAnimationFrame(frame)
      frame = 0
      // At once, or the resized canvas shows one black frame.
      draw(performance.now())
    })
    watch.observe(el)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      for (const p of pictures.values()) if (p) gl.deleteTexture(p.texture)
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [])

  const place = (e: PointerEvent): [number, number] => {
    const box = root.current!.getBoundingClientRect()
    return [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height]
  }
  const letGo = (open: boolean) => {
    const held = pointer.current
    if (!held) return
    pointer.current = null
    const b = held.bloom
    b.age = 0
    b.from = b.r
    b.mode = open ? "open" : "close"
    wake.current()
    if (!open) return
    goal.current = b.picture
    const { offsetWidth: w, offsetHeight: h } = root.current!
    const unit = Math.min(w, h)
    setOwn(b.picture)
    onIndexChange?.(b.picture, [(b.x * unit) / w, (b.y * unit) / h])
  }
  const button = "absolute top-1/2 grid size-[2.7em] -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-[var(--button)] text-[var(--arrow)] shadow-[0_.15em_.9em_rgb(0_0_0/.25)] outline-offset-2 outline-ring transition-transform duration-200 focus-visible:outline-2 enabled:hover:scale-108 enabled:active:scale-92 motion-reduce:transition-none"
  const current = images[index]

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="carousel"
      aria-label="Pictures"
      tabIndex={0}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.key === "Escape") letGo(false)
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
        e.preventDefault()
        go(e.key === "ArrowRight" ? 1 : -1, [e.key === "ArrowRight" ? 0.94 : 0.06, 0.5])
      }}
      onPointerDown={(e) => {
        if (e.button || pointer.current || count < 2 || (e.target as Element).closest("button")) return
        e.currentTarget.setPointerCapture(e.pointerId)
        const [x, y] = place(e)
        pointer.current = { id: e.pointerId, bloom: start((goal.current + 1) % count, x, y, "hold") }
      }}
      onPointerMove={(e) => {
        const held = pointer.current
        if (held?.id !== e.pointerId) return
        const { offsetWidth: w, offsetHeight: h } = root.current!
        const [x, y] = place(e)
        held.bloom.x = (x * w) / Math.min(w, h)
        held.bloom.y = (y * h) / Math.min(w, h)
        wake.current()
      }}
      onPointerUp={(e) => pointer.current?.id === e.pointerId && letGo(true)}
      onPointerCancel={() => letGo(false)}
      className={cn("relative isolate cursor-pointer touch-pan-y overflow-clip bg-muted text-[14px] outline-ring select-none focus-visible:outline-2 focus-visible:-outline-offset-4", className)}
      style={{ "--button": buttonColor, "--arrow": arrowColor } as CSSProperties}
    >
      {/* Stands in until the first frame, and where there is no WebGL */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={current.src} alt="" draggable={false} className="absolute inset-0 size-full object-cover" style={{ objectPosition: (current.focus ?? [0.5, 0.5]).map((v) => `${v * 100}%`).join(" ") }} />
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full", !drawn && "opacity-0")} />
      {count > 1 && (
        <>
          <button type="button" aria-label="Previous picture" className={cn(button, "left-[1.1em]")} onClick={() => go(-1, [0.06, 0.5])}>
            <ChevronLeft className="size-[1.3em]" strokeWidth={2.2} />
          </button>
          <button type="button" aria-label="Next picture" className={cn(button, "right-[1.1em]")} onClick={() => go(1, [0.94, 0.5])}>
            <ChevronRight className="size-[1.3em]" strokeWidth={2.2} />
          </button>
        </>
      )}
      <span role="status" className="sr-only">
        {current.alt}
      </span>
    </div>
  )
}
