"use client"

// Rebuilt from Send Money by Yaël Bienenstock (https://www.spottedinprod.com/yael). Only the video was used.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react"
import { ArrowDown, ChevronLeft } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type TransferSide = {
  name: string
  detail: string
  /** A small picture or sign. */
  icon?: ReactNode
}

export type LightTransferProps = {
  /** Where the money leaves. */
  from: TransferSide
  /** Where it goes. */
  to: TransferSide
  /** The most that can be sent. */
  balance?: number
  /** Sign in front of the amount. */
  currency?: string
  /** Second line under the amount once it is sent. */
  receipt?: string
  /** Does the sending. The wave waits for it, and does not come when it fails. */
  onSend?: (amount: number) => void | Promise<unknown>
  /** Called when the person starts another transfer. */
  onReset?: () => void
  /** How bright the light under the keys is, 0 to 2. */
  light?: number
  /** Seconds the wave needs to cross the screen. */
  duration?: number
  /** How far the wave bends what it passes, 0 to 2. */
  bend?: number
  /** First colour of the light. */
  lightColor?: string
  /** Second colour of the light. */
  secondColor?: string
  /** The send button. */
  buttonColor?: string
  /** Words on the button. */
  buttonTextColor?: string
  className?: string
}

const MAX = 8
const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size,origin;uniform float unit,time,front,wide,power,night;
uniform vec3 one,two;uniform vec4 spot[${MAX}];
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y);
  vec2 q=p/unit;
  // Light in shallow water: the ground is looked up through a slow swell.
  vec2 w=vec2(noise(q*.36+vec2(0.,time*.26)),noise(q*.36+vec2(7.3,-time*.24)))-.5;
  w+=.22*(vec2(noise(q*.9+time*.3),noise(q*.9-time*.26+4.))-.5);
  vec2 r=q+w*2.5;
  float f=0.;
  for(int i=0;i<${MAX};i++){
    vec4 s=spot[i];if(s.w<=0.)continue;
    vec2 d=(r-s.xy)*vec2(1.,.72);
    float wide=.95+1.25*(1.-exp(-s.z*1.4));
    f+=s.w*exp(-dot(d,d)/(wide*wide));
  }
  float grain=noise(q*.55+w*2.+time*.14);
  f*=.5+.95*grain;
  float body=smoothstep(.06,.8,f);
  float rim=smoothstep(.03,.3,f)*(1.-smoothstep(.3,.95,f));
  vec3 core=mix(vec3(1.),one*.82,night);
  vec3 c=mix(one,core,body);
  c=mix(c,two,.55*smoothstep(.55,.9,noise(q*.5+9.-time*.1)));
  float a=clamp(body*mix(.92,.42,night)+rim*mix(.55,.2,night),0.,1.)*min(power,1.6);

  // The wave: rings of coloured glass that run away from the button.
  if(front>0.){
    vec2 e=(p-origin)*vec2(.86,1.);
    float u=(front-length(e))/wide+w.x*.12;
    if(u>0.){
      float life=smoothstep(0.,.18,u)*exp(-u*.42)*(1.-smoothstep(2.6,4.6,u));
      float band=.5+.5*cos(u*6.6);
      float thin=pow(.5+.5*cos(u*6.6+2.2+w.y),6.);
      vec3 g=mix(one,two,.5+.5*sin(u*2.4+w.y*2.));
      g=mix(g,mix(vec3(1.),one,.4*night),thin*.85);
      float b=life*(.34+.5*band+.4*thin)*mix(1.,.72,night);
      c=mix(c,g,clamp(b/(b+a*.4+.001),0.,1.));
      a=clamp(a*(1.-life*.5)+b,0.,1.);
    }
  }
  gl_FragColor=vec4(c*a,a);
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

const smooth = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const say = (typed: string) => {
  const [whole, cents] = typed.split(".")
  return `${(+whole || 0).toLocaleString("en-US")}.${(cents ?? "").padEnd(2, "0")}`
}

/** Outline of a rounded box, bent point by point. */
function outline(x: number, y: number, w: number, h: number, r: number, push: (x: number, y: number) => [number, number]) {
  const out: string[] = []
  const add = (px: number, py: number) => {
    const [dx, dy] = push(px, py)
    out.push(`${(px + dx - x + PAD).toFixed(1)}px ${(py + dy - y + PAD).toFixed(1)}px`)
  }
  const side = (x1: number, y1: number, x2: number, y2: number, n: number) => {
    for (let i = 0; i < n; i++) add(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n)
  }
  const corner = (cx: number, cy: number, from: number) => {
    for (let i = 0; i < 6; i++) {
      const a = from + (i / 6) * (Math.PI / 2)
      add(cx + Math.cos(a) * r, cy + Math.sin(a) * r)
    }
  }
  side(x + r, y, x + w - r, y, 18)
  corner(x + w - r, y + r, -Math.PI / 2)
  side(x + w, y + r, x + w, y + h - r, 4)
  corner(x + w - r, y + h - r, 0)
  side(x + w - r, y + h, x + r, y + h, 18)
  corner(x + r, y + h - r, Math.PI / 2)
  side(x, y + h - r, x, y + r, 4)
  corner(x + r, y + r, Math.PI)
  return `polygon(${out.join(",")})`
}
const PAD = 40

type Part = { el: HTMLElement; x: number; y: number; kind: string }
type Plate = { el: HTMLElement; x: number; y: number; w: number; h: number; r: number }

/**
 * A keypad over shallow water: each key you press leaves light behind. Send, and the button rises as a wave
 * that bends everything it passes, takes the keypad with it and leaves the receipt.
 */
export function LightTransfer({
  from,
  to,
  balance = Infinity,
  currency = "$",
  receipt,
  onSend,
  onReset,
  light = 1,
  duration = 1.7,
  bend = 1,
  lightColor = "#8fdcff",
  secondColor = "#b7b6ff",
  buttonColor = "#1473ff",
  buttonTextColor = "#ffffff",
  className,
}: LightTransferProps) {
  const still = useStill()
  const [typed, setTyped] = useState("")
  const [phase, setPhase] = useState<"edit" | "wait" | "wave" | "sent">("edit")
  const [failed, setFailed] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const amountBox = useRef<HTMLParagraphElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const wake = useRef<() => void>(() => {})
  const spots = useRef<{ x: number; y: number; age: number; power: number }[]>([])
  const wave = useRef<{ age: number; x: number; y: number; reach: number; parts: Part[]; plates: Plate[] } | null>(null)
  const latest = useRef({ light, duration, bend, lightColor, secondColor, still })
  useEffect(() => {
    latest.current = { light, duration, bend, lightColor, secondColor, still }
    wake.current()
  })
  const text = say(typed)
  const amount = +typed || 0

  // Before the browser paints again, or the numbers would flash up once more.
  useLayoutEffect(() => {
    if (phase !== "sent") return
    const w = wave.current
    wave.current = null
    for (const p of w?.parts ?? []) p.el.style.transform = p.el.style.opacity = ""
    for (const p of w?.plates ?? []) p.el.style.cssText = ""
  }, [phase])

  useEffect(() => {
    const el = canvas.current
    const box = root.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: true, antialias: false })
    if (!el || !box || !gl) return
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
    const u = Object.fromEntries(["size", "origin", "unit", "time", "front", "wide", "power", "night", "one", "two", "spot"].map((n) => [n, gl.getUniformLocation(program, n)]))
    let scale = 1
    let frame = 0
    let last = 0
    let time = 0
    let gone = false

    const paint = (now: number) => {
      const o = latest.current
      const dt = Math.min(0.04, Math.max(0, now - last) / 1000)
      last = now
      time += dt
      const list = spots.current
      for (const s of list) s.age += dt
      while (list.length > MAX || (list[0] && list[0].age > 5)) list.shift()
      const em = parseFloat(getComputedStyle(box).fontSize)
      const w = wave.current
      const data = new Float32Array(MAX * 4)
      list.forEach((s, i) => data.set([s.x / (em * 2.4), s.y / (em * 2.4), s.age, s.power * smooth(0, 0.12, s.age) * Math.exp(-s.age * 0.62) * (1 - smooth(3.6, 5, s.age))], i * 4))
      let front = 0
      const wide = Math.max(em * 9, (w?.reach ?? 0) * 0.17)
      if (w) {
        w.age += dt
        const t = Math.min(1, w.age / o.duration)
        front = (w.reach + wide * 4.6) * (0.25 * t + 0.75 * t * t * (1.6 - 0.6 * t))
        const push = (x: number, y: number): [number, number, number] => {
          const [dx, dy] = [x - w.x, y - w.y]
          const d = Math.hypot(dx * 0.86, dy) || 1
          const s = (front - d) / wide
          if (s <= 0) return [0, 0, 0]
          // Close to the button there is no clear way out, so the push starts gently.
          const a = em * 1.9 * o.bend * Math.sin(s * 2.5) * Math.exp(-s * 0.8) * smooth(0, 0.3, s) * smooth(0, em * 8, d)
          return [(dx / d) * a * 0.5, (dy / d) * a - em * 1.1 * o.bend * Math.sin(Math.min(3.14, s * 2.6)) * (1 - smooth(em * 2, em * 11, d)), s]
        }
        for (const p of w.parts) {
          const [x, y, s] = push(p.x, p.y)
          const [, above] = push(p.x, p.y - em)
          const [, right] = push(p.x + em, p.y)
          p.el.style.transform = `translate(${x.toFixed(2)}px,${y.toFixed(2)}px) skewY(${(((right - y) / em) * 0.7).toFixed(3)}rad) scaleY(${(1 + ((y - above) / em) * 0.9).toFixed(3)})`
          if (p.kind === "go") p.el.style.opacity = `${1 - smooth(0.35, 1.5, s)}`
          if (p.kind === "come") p.el.style.opacity = `${smooth(0.5, 1.6, s)}`
        }
        for (const p of w.plates) {
          const s = push(p.x + p.w / 2, p.y + p.h / 2)[2]
          p.el.style.inset = `-${PAD}px`
          p.el.style.borderRadius = "0"
          p.el.style.clipPath = outline(p.x, p.y, p.w, p.h, p.r, (x, y) => push(x, y).slice(0, 2) as [number, number])
          if (p.el.dataset.plate === "go") p.el.style.opacity = `${1 - smooth(0.35, 1.5, s)}`
        }
        // Everything keeps the look the wave gave it until React has hidden it for good.
        if (t >= 1) setPhase("sent")
      }
      gl.viewport(0, 0, el.width, el.height)
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform1f(u.unit, em * 2.4 * scale)
      gl.uniform1f(u.time, time)
      gl.uniform1f(u.front, front * scale)
      gl.uniform1f(u.wide, wide * scale)
      gl.uniform2f(u.origin, (w?.x ?? 0) * scale, (w?.y ?? 0) * scale)
      gl.uniform1f(u.power, o.light)
      const ink = rgb(getComputedStyle(box).color)
      gl.uniform1f(u.night, ink[0] + ink[1] + ink[2] > 1.5 ? 1 : 0)
      gl.uniform3fv(u.one, rgb(o.lightColor))
      gl.uniform3fv(u.two, rgb(o.secondColor))
      gl.uniform4fv(u.spot, data)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      frame = !gone && (list.length || wave.current) ? requestAnimationFrame(paint) : 0
    }
    wake.current = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(paint)
    }
    const watch = new ResizeObserver(() => {
      scale = Math.min(1, 900 / Math.max(box.offsetWidth, box.offsetHeight))
      el.width = Math.max(1, Math.round(box.offsetWidth * scale))
      el.height = Math.max(1, Math.round(box.offsetHeight * scale))
      wake.current()
    })
    watch.observe(box)
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      watch.disconnect()
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [])

  const glow = (el: Element, power = 1) => {
    if (latest.current.still) return
    const a = el.getBoundingClientRect()
    const b = root.current!.getBoundingClientRect()
    const k = root.current!.offsetWidth / b.width || 1
    spots.current.push({ x: (a.left + a.width / 2 - b.left) * k, y: (a.top + a.height / 2 - b.top) * k, age: 0, power })
    wake.current()
  }
  const shake = () => {
    if (!still) amountBox.current?.animate([0, -9, 8, -5, 3, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 380 })
  }

  const press = (key: string) => {
    if (phase !== "edit") return
    const el = root.current?.querySelector<HTMLElement>(`[data-key="${key}"]`)
    if (el) {
      glow(el)
      el.querySelector("[data-disc]")?.animate([{ opacity: 0, scale: 0.4 }, { opacity: 1, scale: 1, offset: 0.35 }, { opacity: 0, scale: still ? 1 : 1.25 }], { duration: 420, easing: "ease-out" })
    }
    setFailed(false)
    if (key === "back") return setTyped((t) => t.slice(0, -1))
    const next = key === "." ? (typed.includes(".") ? typed : `${typed || "0"}.`) : typed === "0" ? key : typed + key
    if ((next.split(".")[1]?.length ?? 0) > 2 || next.split(".")[0].length > 7) return shake()
    setTyped(next)
  }

  const run = async () => {
    if (phase === "sent") {
      setPhase("edit")
      setTyped("")
      onReset?.()
      return
    }
    if (phase !== "edit") return
    if (!amount || amount > balance) return shake()
    setPhase("wait")
    try {
      await onSend?.(amount)
    } catch {
      setPhase("edit")
      setFailed(true)
      return shake()
    }
    const box = root.current
    if (!box || !button.current) return
    if (latest.current.still || !canvas.current?.getContext("webgl")) return setPhase("sent")
    const b = box.getBoundingClientRect()
    const k = box.offsetWidth / b.width || 1
    const place = (el: HTMLElement) => {
      const r = el.getBoundingClientRect()
      return { el, x: (r.left - b.left) * k, y: (r.top - b.top) * k, w: r.width * k, h: r.height * k }
    }
    const from = place(button.current)
    const [x, y] = [from.x + from.w / 2, from.y + from.h / 2]
    wave.current = {
      age: 0,
      x,
      y,
      reach: Math.max(...[0, box.offsetWidth].flatMap((a) => [0, box.offsetHeight].map((c) => Math.hypot((a - x) * 0.86, c - y)))),
      parts: [...box.querySelectorAll<HTMLElement>("[data-part]")].map((el) => {
        const p = place(el)
        return { el, x: p.x + p.w / 2, y: p.y + p.h / 2, kind: el.dataset.part! }
      }),
      plates: [...box.querySelectorAll<HTMLElement>("[data-plate]")].map((el) => {
        const p = place(el)
        return { ...p, r: Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, p.h / 2) }
      }),
    }
    setPhase("wave")
    for (const [dx, power] of [[0, 1.4], [-0.3, 0.8], [0.28, 0.8]]) spots.current.push({ x: x + dx * from.w, y: y - from.h * 1.6, age: 0, power })
    wake.current()
  }

  const over = amount > balance
  const gone = phase === "sent"
  // The wave has already taken them away, so only the return fades. Without a wave they fade out too.
  const hide = cn(gone && "opacity-0", (!gone || still) && "transition-opacity duration-300")
  const busy = phase === "wait" || phase === "wave"
  const letters = (words: string, kind: string) =>
    [...words].map((c, i) => (
      <span key={i} data-part={kind} className={cn("inline-block whitespace-pre", kind === "come" && !gone && "opacity-0")}>
        {c}
      </span>
    ))
  const row = (side: TransferSide) => (
    <div className="relative flex h-[4.1em] items-center gap-[.85em] px-[.85em]">
      <span data-plate="go" aria-hidden className="absolute inset-0 rounded-[1.25em] border border-border/60 bg-background shadow-[0_.1em_.6em_rgb(0_0_0/.04)]" />
      <span data-part="go" className="relative grid size-[2.5em] shrink-0 place-items-center overflow-clip rounded-[.8em] bg-muted text-foreground">
        {side.icon ?? <b className="font-semibold">{side.name[0]}</b>}
      </span>
      <span className="relative min-w-0 leading-[1.3]">
        <span data-part="go" className="block truncate font-medium">
          {side.name}
        </span>
        <span data-part="go" className={cn("block truncate text-[.84em] text-muted-foreground")}>
          {side.detail}
        </span>
      </span>
    </div>
  )

  return (
    <div
      ref={root}
      role="group"
      aria-label={`Send money to ${to.name}`}
      onKeyDown={(e: KeyboardEvent) => {
        if (e.metaKey || e.ctrlKey || e.altKey) return
        const key = e.key === "Backspace" ? "back" : e.key === "," ? "." : e.key
        if (/^(\d|\.|back)$/.test(key)) {
          e.preventDefault()
          press(key)
        } else if (e.key === "Enter" && (e.target as HTMLElement).dataset.key) {
          e.preventDefault()
          void run()
        }
      }}
      className={cn("relative isolate overflow-clip bg-muted/45 text-[14px] text-foreground select-none [container-type:size]", className)}
      style={{ "--button": buttonColor, "--button-ink": buttonTextColor, "--light": lightColor } as CSSProperties}
    >
      <canvas ref={canvas} aria-hidden className="absolute inset-0 -z-10 size-full" />
      <div className="mx-auto grid h-full max-w-[25em] content-center gap-[1.1em] px-[1.1em] [@container(max-height:430px)]:max-w-[46em] [@container(max-height:430px)]:grid-cols-2 [@container(max-height:430px)]:items-center [@container(max-height:430px)]:gap-[1.8em]">
        <div>
          <p ref={amountBox} aria-live="polite" className={cn("flex h-[1.35em] items-center justify-center text-[3.5em] leading-none font-medium tracking-[-.045em] tabular-nums transition-opacity", !typed && "opacity-35")}>
            <span className="sr-only">{`${currency}${text}`}</span>
            <span aria-hidden className="flex">
              {letters(currency + text, "stay")}
            </span>
          </p>
          <div className="grid h-[2.9em] place-content-center text-center text-[.93em] leading-[1.4]">
            <div aria-hidden className="col-start-1 row-start-1">
              <p className="font-medium">{letters(`Sent to ${to.name}`, "come")}</p>
              {receipt && <p className="text-muted-foreground">{letters(receipt, "come")}</p>}
            </div>
            <p role="status" className={cn("col-start-1 row-start-1 self-center", gone ? "sr-only" : "text-red-600 dark:text-red-400")}>
              {gone ? `Sent to ${to.name}. ${receipt ?? ""}` : failed ? "That did not go through. Try again." : over ? `Only ${currency}${balance.toLocaleString("en-US")} there` : ""}
            </p>
          </div>
          <div inert={gone} className={cn("relative grid gap-[.45em]", hide)}>
            {row(from)}
            {row(to)}
            <span data-part="go" aria-hidden className="absolute top-1/2 left-1/2 -mt-[.75em] -ml-[.75em] grid size-[1.5em] place-items-center rounded-full bg-background text-muted-foreground">
              <ArrowDown className="size-[.95em]" strokeWidth={2.2} />
            </span>
          </div>
        </div>
        <div>
          <div inert={gone} className={cn("grid grid-cols-3 text-[1.28em]", hide)}>
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "back"].map((key) => (
              <button
                key={key}
                type="button"
                data-key={key}
                aria-label={key === "back" ? "Delete" : key === "." ? "Decimal point" : key}
                onClick={() => press(key)}
                className="relative grid h-[2.5em] cursor-pointer touch-manipulation place-items-center rounded-full font-medium outline-ring focus-visible:outline-2 focus-visible:-outline-offset-4"
              >
                <span data-part="go">{key === "back" ? <ChevronLeft className="size-[1.1em]" strokeWidth={2.2} /> : key === "." ? "•" : key}</span>
                <span data-disc aria-hidden className="pointer-events-none absolute top-1/2 left-1/2 -mt-[1.15em] -ml-[1.15em] size-[2.3em] rounded-full bg-background opacity-0 shadow-[0_.2em_1em_rgb(0_0_0/.1)] dark:bg-foreground/90" />
              </button>
            ))}
          </div>
          <button
            ref={button}
            type="button"
            aria-busy={busy}
            onClick={() => void run()}
            className="relative mt-[.7em] h-[3.4em] w-full cursor-pointer touch-manipulation rounded-full font-medium text-(--button-ink) outline-ring transition-transform duration-200 focus-visible:outline-2 focus-visible:outline-offset-3 active:scale-[.985]"
          >
            <span data-plate="stay" aria-hidden className={cn("absolute inset-0 overflow-clip rounded-[1.7em] bg-(--button) transition-opacity", !typed && !gone && "opacity-55")}>
              {phase === "wait" && !still && <span className="absolute inset-y-0 left-0 w-1/2 animate-[transfer-wait_1s_linear_infinite] bg-[linear-gradient(90deg,transparent,var(--light),transparent)] opacity-70" />}
            </span>
            <span data-part="stay" className="relative inline-block">
              {gone ? "Send again" : phase === "wait" ? "Sending" : "Send"}
            </span>
          </button>
        </div>
      </div>
      <style>{"@keyframes transfer-wait{from{transform:translateX(-100%)}to{transform:translateX(200%)}}"}</style>
    </div>
  )
}
