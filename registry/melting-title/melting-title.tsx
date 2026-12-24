"use client"

// Rebuilt from Gooey Title by Dwayne (https://x.com/dwayneferdib/status/2124505490000593150). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type MeltingTitleProps = {
  /** The headline. A line break in it is kept. */
  text: string
  /** Heading level, for the outline of the page. */
  as?: "h1" | "h2" | "h3" | "p"
  /** The drop waits beside the title. Without it, it travels over the words while nobody points. */
  still?: boolean
  /** Radius of the drop, in em. */
  size?: number
  /** How far the ink reaches for the letters, 0 to 2. */
  melt?: number
  /** How fast the drop wanders. */
  speed?: number
  /** Drops that fly out of it on a press. */
  splash?: number
  /** The letters. The theme's text colour when left out. */
  textColor?: string
  /** The drop. It mixes into the letters it touches. The colour of the letters when left out. */
  dropColor?: string
  /** Classes for the title: its font and size. */
  textClassName?: string
  /** Classes for the area the drop moves in. */
  className?: string
}

const DROPS = 14
const FAR = 1e6
const VERTEX = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`
const FRAGMENT = `#version 300 es
precision highp float;
uniform vec2 size,heart;uniform float dpr,reach,time;uniform vec3 ink,tone;uniform vec3 drops[${DROPS}];
uniform sampler2D near_,sharp;out vec4 color;
float join_(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){
  vec2 p=vec2(gl_FragCoord.x/dpr,size.y-gl_FragCoord.y/dpr);
  float letter=texture(sharp,p/size).r;
  float drop=1e5;
  for(int i=0;i<${DROPS};i++){
    float r=drops[i].z;
    if(r<.3)continue;
    vec2 q=p-drops[i].xy;
    float a=atan(q.y,q.x);
    // Surface tension is never quite still.
    float d=length(q)-r*(1.+.022*sin(a*3.+time*3.+float(i))+.014*sin(a*5.-time*4.1));
    drop=join_(drop,d,max(3.,r*.9));
  }
  float edge=1.,mixed=0.;
  float a=letter;
  if(drop<reach*2.){
    // Near the drop the letters let go: they are drawn towards it, and sag in uneven drips.
    float soft=exp(-max(drop,0.)/(reach*.9));
    vec2 to=heart-p;float away=length(to);
    vec2 q=p-to/max(away,1.)*min(away,reach*.42)*soft;
    float x=p.x/reach;
    q.y-=soft*reach*.5*pow(.5+.5*sin(x*3.1+sin(x*1.3)*2.),3.);
    float text=min(texture(near_,p/size).r+reach*.1*soft,texture(near_,q/size).r);
    // Two soft shapes that grow into each other: letters fatten first, then throw a bridge.
    text-=reach*.17*exp(-max(drop,0.)/(reach*.75));
    float d=join_(text,drop,reach);
    a=max(letter,smoothstep(.6,-.6,d*dpr));
    mixed=smoothstep(reach*.9,-reach*.25,drop);
  }
  color=vec4(mix(ink,tone,mixed)*a,a);
}`

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** Distance to the nearest edge for every pixel, negative inside (Felzenszwalb and Huttenlocher). */
function distances(alpha: Uint8ClampedArray, w: number, h: number) {
  const outer = new Float64Array(w * h)
  const inner = new Float64Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const a = alpha[i * 4 + 3] / 255
    outer[i] = a === 1 ? 0 : a === 0 ? FAR : Math.max(0, 0.5 - a) ** 2
    inner[i] = a === 1 ? FAR : a === 0 ? 0 : Math.max(0, a - 0.5) ** 2
  }
  const n = Math.max(w, h)
  const [f, z, v] = [new Float64Array(n), new Float64Array(n + 1), new Uint16Array(n)]
  const line = (grid: Float64Array, at: number, step: number, length: number) => {
    v[0] = 0
    z[0] = -FAR
    z[1] = FAR
    f[0] = grid[at]
    for (let q = 1, k = 0, s = 0; q < length; q++) {
      f[q] = grid[at + q * step]
      do {
        const r = v[k]
        s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2
      } while (s <= z[k] && --k > -1)
      k++
      v[k] = q
      z[k] = s
      z[k + 1] = FAR
    }
    for (let q = 0, k = 0; q < length; q++) {
      while (z[k + 1] < q) k++
      grid[at + q * step] = f[v[k]] + (q - v[k]) ** 2
    }
  }
  for (const grid of [outer, inner]) {
    for (let x = 0; x < w; x++) line(grid, x, w, h)
    for (let y = 0; y < h; y++) line(grid, y * w, 1, w)
  }
  return Float32Array.from(outer, (d, i) => Math.sqrt(d) - Math.sqrt(inner[i]))
}

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

type Drop = { x: number; y: number; vx: number; vy: number; r: number; age: number }

/**
 * A headline of wet ink. A drop glides over it, the letters swell before it even touches them, throw
 * strings of ink to it and snap back when it leaves. It follows your pointer, and splashes when you press.
 */
export function MeltingTitle({
  text,
  as: Tag = "h2",
  still = false,
  size = 0.24,
  melt = 1,
  speed = 1,
  splash = 7,
  textColor,
  dropColor,
  textClassName,
  className,
}: MeltingTitleProps) {
  const reduce = useStill()
  const root = useRef<HTMLDivElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [wet, setWet] = useState(false)
  const pointer = useRef({ x: 0, y: 0, on: false, press: false })
  const latest = useRef({ still, size, melt, speed, splash, dropColor, reduce })
  const wake = useRef<() => void>(() => {})
  useEffect(() => {
    latest.current = { still, size, melt, speed, splash, dropColor, reduce }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const gl = el.getContext("webgl2", { premultipliedAlpha: true, antialias: false })
    if (!gl) return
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
    const u = Object.fromEntries(["size", "heart", "dpr", "reach", "time", "ink", "tone", "drops", "near_", "sharp"].map((n) => [n, gl.getUniformLocation(program, n)]))
    gl.uniform1i(u.near_, 0)
    gl.uniform1i(u.sharp, 1)
    const textures = [0, 1].map((slot) => {
      const texture = gl.createTexture()
      gl.activeTexture(gl.TEXTURE0 + slot)
      gl.bindTexture(gl.TEXTURE_2D, texture)
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]] as const) gl.texParameteri(gl.TEXTURE_2D, name, value)
      return texture
    })

    let [W, H, dpr, em] = [0, 0, 1, 100]
    let area = { x: 0, y: 0, w: 1, h: 1 }
    let ink: [number, number, number] = [0, 0, 0]
    let lead: Drop | null = null
    let tail: Drop[] = []
    let bits: Drop[] = []
    let clock = 0
    let path = 0
    let last = 0
    let frame = 0
    let visible = true
    let gone = false

    const read = () => {
      const box = root.current!.getBoundingClientRect()
      const zoom = box.width / root.current!.offsetWidth || 1
      ;[W, H] = [root.current!.offsetWidth, root.current!.offsetHeight]
      dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.round(W * dpr)
      el.height = Math.round(H * dpr)
      gl.viewport(0, 0, el.width, el.height)
      const css = getComputedStyle(title.current!)
      em = parseFloat(css.fontSize)
      ink = rgb(getComputedStyle(root.current!).color)
      const node = title.current!.firstChild!
      const r = document.createRange()
      const paint = (scale: number) => {
        const c = Object.assign(document.createElement("canvas"), { width: Math.max(1, Math.round(W * scale)), height: Math.max(1, Math.round(H * scale)) })
        const g = c.getContext("2d", { willReadFrequently: true })!
        g.scale(c.width / W, c.height / H)
        g.font = `${css.fontStyle} ${css.fontWeight} ${em}px ${css.fontFamily}`
        const m = g.measureText("x")
        let i = 0
        for (const char of node.textContent!) {
          r.setStart(node, i)
          r.setEnd(node, i + char.length)
          i += char.length
          const q = r.getBoundingClientRect()
          g.fillText(char, (q.left - box.left) / zoom, (q.top - box.top) / zoom + m.fontBoundingBoxAscent)
        }
        return [c, g] as const
      }
      r.selectNodeContents(node)
      const b = r.getBoundingClientRect()
      area = { x: (b.left - box.left) / zoom, y: (b.top - box.top) / zoom, w: b.width / zoom, h: b.height / zoom }
      // Sharp letters far from the drop, and distances at a lower size near it.
      const [sharp] = paint(dpr)
      const [soft, g] = paint(Math.min(1, Math.sqrt(420000 / (W * H))))
      const scale = soft.width / W
      const field = distances(g.getImageData(0, 0, soft.width, soft.height).data, soft.width, soft.height).map((d) => d / scale)
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
      gl.activeTexture(gl.TEXTURE0)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, soft.width, soft.height, 0, gl.RED, gl.FLOAT, field)
      gl.activeTexture(gl.TEXTURE1)
      const pixels = sharp.getContext("2d")!.getImageData(0, 0, sharp.width, sharp.height).data
      const cover = new Uint8Array(sharp.width * sharp.height)
      for (let i = 0; i < cover.length; i++) cover[i] = pixels[i * 4 + 3]
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, sharp.width, sharp.height, 0, gl.RED, gl.UNSIGNED_BYTE, cover)
    }

    /** From the top left along the words, back under them, and round again. */
    const route = (t: number): [number, number] => {
      const s = t * Math.PI * 2
      return [area.x + area.w * (0.5 - 0.6 * Math.cos(s)), area.y + area.h * (0.5 - 0.4 * Math.sin(s + 0.7) + 0.13 * Math.sin(s * 5))]
    }
    const draw = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.033, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      clock += dt
      const p = pointer.current
      const R = em * o.size
      const free = !o.still && !o.reduce
      if (!p.on) path = (path + (dt * o.speed) / 10.5) % 1
      const [tx, ty] = p.on ? [p.x, p.y] : free ? route(path) : [area.x + area.w + R * 2.2, area.y + area.h - R]
      if (!lead) {
        lead = { x: tx, y: ty, vx: 0, vy: 0, r: 0, age: 0 }
        tail = [0.7, 0.5].map((r) => ({ x: tx, y: ty, vx: 0, vy: 0, r, age: 0 }))
      }
      const follow = (d: Drop, x: number, y: number, k: number, c: number) => {
        d.vx += ((x - d.x) * k - d.vx * c) * dt
        d.vy += ((y - d.y) * k - d.vy * c) * dt
        d.x += d.vx * dt
        d.y += d.vy * dt
      }
      if (o.reduce) Object.assign(lead, { x: tx, y: ty })
      else follow(lead, tx, ty, p.on ? 170 : 60, p.on ? 21 : 15)
      const spent = bits.reduce((sum, b) => sum + b.r * b.r, 0) / (R * R || 1)
      lead.r += (R * Math.sqrt(Math.max(0.35, 1 - spent * 0.55)) - lead.r) * Math.min(1, dt * 9)
      // Smaller drops hang back and stretch it when it hurries.
      tail.reduce((ahead, d, i) => {
        if (o.reduce) Object.assign(d, { x: tx, y: ty })
        else follow(d, ahead.x, ahead.y, 230 - i * 40, 22)
        return d
      }, lead)
      if (p.press) {
        p.press = false
        const n = o.reduce ? 0 : Math.min(DROPS - 4, o.splash)
        const turn = Math.random() * 6
        for (let i = 0; i < n; i++) {
          const a = turn + (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.5
          const v = R * (13 + Math.random() * 12)
          bits.push({ x: lead.x, y: lead.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: R * (0.2 + Math.random() * 0.24), age: 0 })
        }
        bits = bits.slice(-(DROPS - 4))
      }
      bits = bits.filter((b) => {
        b.age += dt
        // They fly out, slow down in the ink, and are drawn home.
        const pull = 90 * Math.min(1, Math.max(0, b.age - 0.16) * 2.4)
        follow(b, lead!.x, lead!.y, pull, 5.5 + pull * 0.09)
        return b.age < 0.3 || Math.hypot(b.x - lead!.x, b.y - lead!.y) > lead!.r * 0.5
      })
      const list = [lead, ...tail.map((d) => ({ ...d, r: d.r * lead!.r })), ...bits]
      const flat = new Float32Array(DROPS * 3)
      list.forEach((d, i) => flat.set([d.x, d.y, d.r], i * 3))
      gl.uniform3fv(u.drops, flat)
      gl.uniform2f(u.size, W, H)
      gl.uniform2f(u.heart, lead.x, lead.y)
      gl.uniform1f(u.dpr, dpr)
      gl.uniform1f(u.reach, Math.max(1, em * 0.27 * o.melt))
      gl.uniform1f(u.time, clock)
      gl.uniform3fv(u.ink, ink)
      gl.uniform3fv(u.tone, o.dropColor ? rgb(o.dropColor) : ink)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const calm = !free && !p.on && !bits.length && Math.hypot(lead.vx, lead.vy) < 0.5 && Math.abs(lead.r - R) < 0.1
      frame = !visible || o.reduce || (calm && Math.hypot(tx - lead.x, ty - lead.y) < 0.5) ? 0 : requestAnimationFrame(draw)
    }
    wake.current = () => {
      if (frame || !visible || !W) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    document.fonts.ready.then(() => {
      if (gone) return
      watch.observe(root.current!)
      seen.observe(el)
      setWet(true)
    })
    const watch = new ResizeObserver(() => {
      read()
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake.current()
    })
    // The root has a 1 ms colour transition, so a theme switch announces itself.
    const host = root.current!
    const theme = () => {
      ink = rgb(getComputedStyle(host).color)
      wake.current()
    }
    host.addEventListener("transitionend", theme)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      seen.disconnect()
      host.removeEventListener("transitionend", theme)
      textures.forEach((t) => gl.deleteTexture(t))
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [text])

  const move = (e: { clientX: number; clientY: number }, on: boolean, press = false) => {
    const box = root.current!.getBoundingClientRect()
    const zoom = box.width / root.current!.offsetWidth || 1
    Object.assign(pointer.current, { x: (e.clientX - box.left) / zoom, y: (e.clientY - box.top) / zoom, on, press: press || pointer.current.press })
    wake.current()
  }
  return (
    <div
      ref={root}
      className={cn("relative isolate touch-pan-y overflow-clip text-foreground select-none [transition:color_1ms] pointer-fine:cursor-none", className)}
      style={{ color: textColor } as CSSProperties}
      onPointerMove={(e) => move(e, true)}
      onPointerDown={(e) => move(e, true, !e.button)}
      onPointerUp={(e) => e.pointerType !== "mouse" && move(e, false)}
      onPointerCancel={(e) => move(e, false)}
      onPointerLeave={(e) => move(e, false)}
    >
      <Tag ref={title} className={cn("whitespace-pre-line", textClassName, wet && "opacity-0")}>
        {text}
      </Tag>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
    </div>
  )
}
