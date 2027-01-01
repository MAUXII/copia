"use client"

// Rebuilt from Image by Jakub Antalik (https://libraries.dev/image, img-fx, MIT). The shader here is our own.
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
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

export type PixelRevealProps = {
  /** The picture. Change it to break the old one up and build the new one. */
  src?: string
  alt: string
  /** Keep churning, even when there is a picture. */
  loading?: boolean
  /** A rough, early version of the picture. The blocks take its colours while they churn. */
  preview?: string
  /** Side of a block in px. */
  cell?: number
  /** How fast the blocks churn. */
  speed?: number
  /** Seconds the picture takes to come in. */
  duration?: number
  /** Break up with the outgoing picture's own colours. */
  keepColors?: boolean
  /** Blocks light up under the pointer. */
  interactive?: boolean
  /** Colour of the blocks. Defaults to the theme's foreground. */
  color?: string
  /** Behind the blocks. Defaults to the theme's muted grey. */
  background?: string
  loadingLabel?: string
  onReveal?: () => void
  className?: string
  style?: CSSProperties
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size,fit,tintFit,mouse;uniform float cell,time,reveal,tinted,touch;uniform vec3 ink;
uniform sampler2D image,tint;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec2 cover(vec2 p,vec2 f){return (p/size-.5)*f+.5;}
void main(){
  vec2 px=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  vec2 id=floor(px/cell),mid=(id+.5)*cell;
  float h=hash(id);
  // Two slow currents. Where they fold over each other the blocks light up.
  vec2 q=id*.115;
  vec2 bend=vec2(noise(q+vec2(time*.17,3.)),noise(q+vec2(8.,-time*.14)))*2.2;
  float flow=noise(q*1.3+bend+vec2(0.,time*.1));
  float fold=1.-abs(flow*2.-1.);
  float level=smoothstep(.55,1.,fold);
  // Every block blinks on its own clock, in steps.
  float beat=hash(id+floor(time*2.2+h*13.)*.37);
  level=level*(.45+.55*beat)+step(.965,beat)*.35*smoothstep(.2,.7,fold);
  float near=1.-smoothstep(0.,cell*4.5,distance(mid,mouse));
  level=min(1.,level+near*touch*(.35+.5*beat));
  // Blocks at the rim are fainter.
  vec2 rim=min(mid,size-mid)/min(size.x,size.y);
  level*=mix(.25,1.,smoothstep(0.,.22,min(rim.x,rim.y)));
  vec2 in_=fract(px/cell)*cell;
  float gap=step(max(1.,cell*.045),min(in_.x,in_.y));
  vec3 own=texture2D(tint,cover(mid,tintFit)).rgb;
  vec3 c=mix(ink,own,tinted);
  float a=(mix(.05,.62,level)+tinted*(.12+.3*level))*mix(.55,1.,gap);
  // The picture: a block turns into its average colour first, then sharpens.
  float turn=.62*h+.38*noise(id*.21+4.);
  float in1=smoothstep(turn,turn+.1,reveal*1.45);
  float in2=smoothstep(turn+.16,turn+.45,reveal*1.45);
  vec3 rough=texture2D(image,cover(mid,fit)).rgb;
  vec3 fine=texture2D(image,cover(px,fit)).rgb;
  vec3 pic=mix(rough,fine,in2);
  float flash=in1*(1.-in2)*.12;
  vec4 o=mix(vec4(c*a,a),vec4(pic+flash,1.),in1);
  gl_FragColor=o;
}`

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

const load = (src: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const img = new Image()
    img.onload = () => done(img)
    img.onerror = fail
    loadReadable(img, src)
  })

type Sheet = { src: string; texture: WebGLTexture; ratio: number }
type Engine = { wake: () => void; want: (src: string | undefined) => void; tint: (src: string | undefined) => void }

/**
 * A place for a picture that is still being made. Blocks churn until it is ready, then each one takes the
 * picture's colour and sharpens. A new picture breaks the old one up into blocks of its own colours.
 */
export function PixelReveal({
  src,
  alt,
  loading = false,
  preview,
  cell = 14,
  speed = 1,
  duration = 1.5,
  keepColors = true,
  interactive = true,
  color,
  background,
  loadingLabel = "Making the picture",
  onReveal,
  className,
  style,
}: PixelRevealProps) {
  const reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<Engine | null>(null)
  const mouse = useRef({ x: -999, y: -999, on: 0 })
  // The plain <img> takes over once the blocks have settled, so the picture stays sharp and can be saved.
  const [settled, setSettled] = useState<string | null>(null)
  const latest = useRef({ cell, speed, duration, keepColors, loading, reduce, onReveal })
  useEffect(() => {
    latest.current = { cell, speed, duration, keepColors, loading, reduce, onReveal }
    engine.current?.wake()
  })

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: true })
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
    const u = Object.fromEntries(["size", "fit", "tintFit", "mouse", "cell", "time", "reveal", "tinted", "touch", "ink", "image", "tint"].map((n) => [n, gl.getUniformLocation(program, n)]))
    gl.uniform1i(u.image, 0)
    gl.uniform1i(u.tint, 1)

    const sheets = new Map<string, Promise<Sheet>>()
    const sheet = (from: string) => {
      const known = sheets.get(from)
      if (known) return known
      const made = load(from).then((img) => {
        const texture = gl.createTexture()!
        gl.activeTexture(gl.TEXTURE2)
        gl.bindTexture(gl.TEXTURE_2D, texture)
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
        for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
        return { src: from, texture, ratio: img.naturalWidth / img.naturalHeight }
      })
      sheets.set(from, made)
      return made
    }

    let gone = false
    let shown: Sheet | null = null // in the blocks now
    let next: Sheet | null = null // waiting for its turn
    let wanted: string | undefined
    let rough: Sheet | null = null // an early version, or the last picture that was on show
    let old: Sheet | null = null
    let reveal = 0
    let tinted = 0
    let touch = 0
    let clock = 0
    let frame = 0
    let last = 0
    let ink = rgb(getComputedStyle(el).color)
    let visible = true

    const fit = (s: Sheet | null) => {
      const box = el.width / el.height
      const r = s?.ratio ?? box
      return r > box ? [box / r, 1] : [1, r / box]
    }
    const draw = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      clock += dt * (o.reduce ? 0.15 : o.speed)
      const ready = !o.loading && shown !== null && shown.src === wanted
      if (ready) reveal = o.reduce ? 1 : Math.min(1, reveal + dt / o.duration)
      else {
        reveal = o.reduce ? 0 : Math.max(0, reveal - dt / (o.duration * 0.45))
        if (reveal === 0 && next && next.src === wanted) {
          shown = next
          next = null
        }
      }
      // Never the colours of a picture nobody has seen yet.
      const lend = rough ?? (o.keepColors ? old : null)
      tinted += ((lend ? 1 : 0) - tinted) * (1 - Math.exp(-5 * dt))
      touch += (mouse.current.on - touch) * (1 - Math.exp(-9 * dt))
      const dpr = el.width / el.offsetWidth
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform2f(u.mouse, mouse.current.x * dpr, mouse.current.y * dpr)
      gl.uniform2fv(u.fit, fit(shown))
      gl.uniform2fv(u.tintFit, fit(lend))
      gl.uniform1f(u.cell, Math.max(3, o.cell) * dpr)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.reveal, reveal)
      gl.uniform1f(u.tinted, lend ? tinted : 0)
      gl.uniform1f(u.touch, touch)
      gl.uniform3fv(u.ink, ink)
      gl.activeTexture(gl.TEXTURE0)
      gl.bindTexture(gl.TEXTURE_2D, shown?.texture ?? null)
      gl.activeTexture(gl.TEXTURE1)
      gl.bindTexture(gl.TEXTURE_2D, lend?.texture ?? null)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (ready && reveal === 1) {
        frame = 0
        rough = null
        old = shown
        setSettled(shown!.src)
        o.onReveal?.()
        return
      }
      frame = visible ? requestAnimationFrame(draw) : 0
    }
    const wake = () => {
      if (frame || !visible) return
      const o = latest.current
      if (reveal === 1 && !o.loading && shown?.src === wanted) return
      // The blocks are drawn once with the full picture before the <img> steps aside.
      last = performance.now()
      setSettled(null)
      frame = requestAnimationFrame(draw)
    }
    engine.current = {
      wake,
      want(from) {
        wanted = from
        if (from && shown?.src !== from)
          sheet(from).then(
            (s) => {
              if (gone || wanted !== from) return
              if (shown) next = s
              else shown = s
              wake()
            },
            // No access to the pixels: show the picture as it is.
            () => !gone && wanted === from && setSettled(from),
          )
        wake()
      },
      tint(from) {
        if (!from) return
        sheet(from).then((s) => {
          if (gone) return
          rough = s
          wake()
        }, () => {})
      },
    }
    const size = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.max(1, Math.round(el.offsetWidth * dpr))
      el.height = Math.max(1, Math.round(el.offsetHeight * dpr))
      gl.viewport(0, 0, el.width, el.height)
      wake()
    })
    size.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake()
    })
    seen.observe(el)
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    const theme = () => {
      ink = rgb(getComputedStyle(el).color)
      wake()
    }
    el.addEventListener("transitionend", theme)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      size.disconnect()
      seen.disconnect()
      el.removeEventListener("transitionend", theme)
      sheets.forEach((s) => s.then((x) => gl.deleteTexture(x.texture), () => {}))
      gl.deleteProgram(program)
      engine.current = null
    }
  }, [])

  useEffect(() => engine.current?.want(src), [src])
  useEffect(() => engine.current?.tint(preview), [preview])

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect()
    const zoom = box.width / e.currentTarget.offsetWidth || 1
    mouse.current = { x: (e.clientX - box.left) / zoom, y: (e.clientY - box.top) / zoom, on: interactive ? 1 : 0 }
  }
  const done = settled !== null && settled === src && !loading
  return (
    <div
      aria-busy={!done}
      onPointerMove={move}
      onPointerLeave={() => (mouse.current.on = 0)}
      className={cn("relative isolate size-72 overflow-hidden rounded-2xl bg-muted", className)}
      style={{ backgroundColor: background, ...style }}
    >
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={done ? alt : ""} className={cn("absolute inset-0 size-full object-cover", !done && "invisible")} />
      )}
      <canvas ref={canvas} aria-hidden className={cn("pointer-events-none absolute inset-0 size-full text-foreground [transition:color_1ms]", done && "invisible")} style={{ color }} />
      <span role="status" className="sr-only">
        {done ? alt : loadingLabel}
      </span>
    </div>
  )
}
