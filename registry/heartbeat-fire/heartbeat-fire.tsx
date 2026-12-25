"use client"

// Rebuilt from the calorie burn screen by Anuar D. (https://x.com/Anuar_DesignX/status/2120143554244686288). Only the video was used.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react"
import { Flag, Pause, Play, Square } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type HeartbeatFireProps = {
  /** Heartbeats a minute. The fire kicks on every one and burns higher when they come faster. */
  bpm: number
  /** Burned so far. The number rides on the flames. */
  calories: number
  /** Time on the clock, in seconds. */
  seconds: number
  /** The fire burns while it is on, and dies down when it is not. */
  playing?: boolean
  /** Called when pause or play is pressed. */
  onPlayingChange?: (playing: boolean) => void
  /** Called when stop is pressed. */
  onStop?: () => void
  /** Called when a lap is marked, with its length in seconds. */
  onLap?: (seconds: number) => void
  /** Kinds of training to pick from. */
  activities?: string[]
  /** The one that is on. */
  activity?: string
  /** Called when another one is picked. */
  onActivityChange?: (activity: string) => void
  /** The heart rate that counts as full effort. It sets the zones. */
  maxBpm?: number
  /** Top of the calorie scale on the right. */
  scale?: number
  /** Height of the flames, as a share of the default. */
  height?: number
  /** How hard each heartbeat kicks the fire, 0 to 2. */
  kick?: number
  /** The hottest part, at the bottom. */
  hotColor?: string
  /** The body of the flames. */
  flameColor?: string
  /** The tips of the flames, and the heart. */
  tipColor?: string
  /** Numbers and words. The theme's text colour when left out. */
  textColor?: string
  className?: string
}

const ZONES = ["Warm up", "Easy", "Aerobic", "Threshold", "Maximum"]
const GLYPHS: Record<string, string> = {
  "0": "01110 10001 10011 10101 11001 10001 01110",
  "1": "00100 01100 00100 00100 00100 00100 01110",
  "2": "01110 10001 00001 00110 01000 10000 11111",
  "3": "01110 10001 00001 00110 00001 10001 01110",
  "4": "10001 10001 10001 01111 00001 00001 00001",
  "5": "11111 10000 11110 00001 00001 10001 01110",
  "6": "01110 10000 10000 11110 10001 10001 01110",
  "7": "11111 00001 00001 00010 00100 00100 00100",
  "8": "01110 10001 10001 01110 10001 10001 01110",
  "9": "01110 10001 10001 01111 00001 00001 01110",
  ":": "0 0 1 0 1 0 0",
  "♥": "0110110 1111111 1111111 0111110 0011100 0001000",
}

/** Reduced motion, but only after the first paint, so the server and the browser agree on the markup. */
function useStill() {
  const reduce = useReducedMotion()
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  return ready && !!reduce
}

/** Words set in round dots, seven high. */
function Dots({ text, className, style }: { text: string; className?: string; style?: CSSProperties }) {
  const dots: [number, number][] = []
  let x = 0
  for (const char of text) {
    const rows = (GLYPHS[char] ?? "0").split(" ")
    rows.forEach((row, y) => [...row].forEach((on, i) => on === "1" && dots.push([x + i, y])))
    x += rows[0].length + 1
  }
  const high = text === "♥" ? 6 : 7
  return (
    <svg aria-hidden viewBox={`0 0 ${Math.max(1, x - 1)} ${high}`} className={cn("block w-auto fill-current", className)} style={style}>
      {dots.map(([cx, cy], i) => (
        <circle key={i} cx={cx + 0.5} cy={cy + 0.5} r=".41" />
      ))}
    </svg>
  )
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float time,tall,beat,dark,px;uniform vec3 poke,hot,flame,tip;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float height(float x){
  float slow=noise(vec2(x*1.5-time*.12,time*.45))-.5,mid=noise(vec2(x*3.8+time*.2,time*1.1+9.))-.5,fast=noise(vec2(x*10.,time*2.6+4.))-.5;
  float h=1.+slow*.95+mid*.42+fast*.13;
  // The kick runs outwards from the middle, like a pulse through a vein.
  h*=1.+beat*(.16+.12*noise(vec2(x*2.6,time*.7)));
  return h+poke.y*exp(-pow((x-poke.x)/.2,2.));
}
float sparks(vec2 p,float n,float speed,float seed){
  vec2 q=p*n;q.y-=time*speed*n;q.x+=sin(p.y*7.+time*1.7+seed)*.35;
  vec2 id=floor(q),f=fract(q);
  float r=hash(id+seed);
  vec2 at=.25+.5*vec2(hash(id+seed+3.),hash(id+seed+7.));
  float glint=.45+.55*sin(time*(4.+r*9.)+r*40.);
  return step(.74,r)*smoothstep(1.,.35,length(f-at)/(n*(px*(.55+.8*hash(id+seed+11.)))))*glint;
}
void main(){
  vec2 p=gl_FragCoord.xy/size.y;
  float h=height(p.x)*tall;
  // Tongues: thin upright streaks that climb.
  float lick=noise(vec2(p.x*22.,p.y*3.2-time*1.5))-.5,fine=noise(vec2(p.x*58.,p.y*2.-time*1.1))-.5;
  float d=p.y/max(h,.0001)+(lick*.17+fine*.075)*smoothstep(0.,.7,p.y/max(h,.0001));
  vec3 c=mix(hot,mix(hot,flame,.42),smoothstep(.04,.24,d));
  c=mix(c,flame,smoothstep(.2,.4,d));
  c=mix(c,tip,smoothstep(.46,.76,d));
  float a=1.-smoothstep(.72,1.16,d);
  // On a dark page the tips sink into it, on a light one they thin out.
  c=mix(c,tip*.62,smoothstep(.7,1.05,d)*dark);
  a=max(a,.2*dark*exp(-max(d-.8,0.)*2.4)*smoothstep(0.,.06,tall));
  float up=p.y/max(tall,.02);
  float s=max(sparks(p,17.,.13,1.),max(sparks(p,26.,.2,5.),sparks(p,38.,.1,9.)));
  s*=smoothstep(.35,.9,up)*(1.-smoothstep(1.5,3.1+beat*.4,up))*smoothstep(.02,.1,tall);
  vec3 spark=mix(tip,mix(flame,vec3(1),.55),dark);
  gl_FragColor=vec4(mix(c*a,spark,s),max(a,s));
}`

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}
const time = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s) % 60).padStart(2, "0")}`

/**
 * A training screen where your heart is the fire. The flames kick on every beat, climb with the pace
 * and carry the calories up with them. Pause, and it burns down to embers.
 */
export function HeartbeatFire({
  bpm,
  calories,
  seconds,
  playing = true,
  onPlayingChange,
  onStop,
  onLap,
  activities = ["Walk", "Run", "Cycle", "Row"],
  activity = activities[0],
  onActivityChange,
  maxBpm = 198,
  scale = 600,
  height = 1,
  kick = 1,
  hotColor = "#fff4ea",
  flameColor = "#ff9a26",
  tipColor = "#f3210d",
  textColor,
  className,
}: HeartbeatFireProps) {
  const reduce = useStill()
  const effort = Math.min(1, Math.max(0, (bpm / maxBpm - 0.45) / 0.5))
  const zone = Math.min(5, Math.max(1, Math.floor((bpm / maxBpm) * 10) - 4))
  const [lap, setLap] = useState({ from: 0, count: 0, length: 0 })
  if (seconds < lap.from) setLap({ from: 0, count: 0, length: 0 })
  const stage = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const stand = useRef<HTMLDivElement>(null)
  const rider = useRef<HTMLDivElement>(null)
  const heart = useRef<HTMLSpanElement>(null)
  const ticks = useRef<HTMLDivElement>(null)
  const poke = useRef({ x: 0, on: 0, now: 0 })
  const wake = useRef<() => void>(() => {})
  const latest = useRef({ bpm, playing, effort, height, kick, hotColor, flameColor, tipColor, reduce })
  useEffect(() => {
    latest.current = { bpm, playing, effort, height, kick, hotColor, flameColor, tipColor, reduce }
    wake.current()
  })

  useEffect(() => {
    const el = canvas.current!
    const gl = el.getContext("webgl", { premultipliedAlpha: true, antialias: false })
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
    const u = Object.fromEntries(["size", "time", "tall", "beat", "dark", "px", "poke", "hot", "flame", "tip"].map((n) => [n, gl.getUniformLocation(program, n)]))
    const tints = new Map<string, [number, number, number]>()
    const tint = (c: string) => tints.get(c) ?? tints.set(c, rgb(c)).get(c)!

    let frame = 0
    let last = 0
    let clock = 3
    let phase = 0
    let tall = -1
    let ride = -1
    let visible = true
    let dark = 1
    const theme = () => {
      const [r, g, b] = rgb(getComputedStyle(el).color)
      dark = r + g + b > 1.5 ? 1 : 0
      wake.current()
    }
    const draw = (now: number) => {
      const o = latest.current
      stand.current!.hidden = true
      const dt = Math.min(0.05, Math.max(0, now - last) / 1000 || 0.016)
      last = now
      clock += dt * (o.reduce ? 0.25 : 0.55 + o.effort * 0.75)
      phase = (phase + (dt * o.bpm) / 60) % 1
      // Lub, then a softer dub.
      const thump = Math.exp(-phase * 7) * (1 - Math.exp(-phase * 60)) + 0.5 * Math.exp(-Math.max(0, phase - 0.26) * 9) * (phase > 0.26 ? 1 - Math.exp(-(phase - 0.26) * 60) : 0)
      const beat = o.reduce ? 0 : thump * o.kick
      const goal = o.playing ? (0.15 + 0.23 * o.effort) * o.height : 0.075 * o.height
      if (tall < 0) tall = goal * 0.4
      tall += (goal - tall) * (o.reduce ? 1 : 1 - Math.exp(-(goal > tall ? 2.2 : 1.1) * dt))
      const p = poke.current
      p.now += (p.on - p.now) * (1 - Math.exp(-(p.on > p.now ? 9 : 3) * dt))
      const H = el.clientHeight
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.tall, tall)
      gl.uniform1f(u.beat, beat)
      gl.uniform1f(u.dark, dark)
      gl.uniform1f(u.px, 1.5 / H)
      gl.uniform3f(u.poke, p.x, p.now, 0)
      gl.uniform3fv(u.hot, tint(o.hotColor))
      gl.uniform3fv(u.flame, tint(o.flameColor))
      gl.uniform3fv(u.tip, tint(o.tipColor))
      gl.drawArrays(gl.TRIANGLES, 0, 3)

      // The number floats on the flames, a little behind them.
      const to = tall * H * (1.02 + beat * 0.12)
      ride = ride < 0 ? to : ride + (to - ride) * (1 - Math.exp(-6 * dt))
      if (rider.current) {
        rider.current.style.translate = `0 ${(-ride).toFixed(1)}px`
        const top = H - ride - rider.current.offsetHeight
        for (const tick of ticks.current?.children ?? []) {
          const el = tick as HTMLElement
          const under = ticks.current!.offsetTop + el.offsetTop + el.offsetHeight
          // On a low stage there is no room for a scale.
          el.style.opacity = String(H < el.offsetHeight * 20 ? 0 : Math.min(1, Math.max(0, (top - under) / 14)))
        }
      }
      if (heart.current) heart.current.style.scale = (1 + beat * 0.2).toFixed(3)
      frame = visible ? requestAnimationFrame(draw) : 0
    }
    wake.current = () => {
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    const watch = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 1.5)
      el.width = Math.max(1, Math.round(el.clientWidth * dpr))
      el.height = Math.max(1, Math.round(el.clientHeight * dpr))
      gl.viewport(0, 0, el.width, el.height)
      cancelAnimationFrame(frame)
      draw(performance.now())
    })
    watch.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      wake.current()
    })
    seen.observe(el)
    theme()
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    el.addEventListener("transitionend", theme)
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      seen.disconnect()
      el.removeEventListener("transitionend", theme)
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [])

  // The picked activity slides to the middle.
  const wheel = useRef<HTMLDivElement>(null)
  const [slide, setSlide] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = wheel.current!
    const read = () => {
      const on = el.querySelector<HTMLElement>("[aria-checked=true]")
      if (on) setSlide(el.offsetWidth / 2 - on.offsetLeft - on.offsetWidth / 2)
    }
    read()
    const watch = new ResizeObserver(read)
    watch.observe(el)
    return () => watch.disconnect()
  }, [activity, activities])
  const pick = (by: number) => {
    const next = activities[(activities.indexOf(activity) + by + activities.length) % activities.length]
    onActivityChange?.(next)
    requestAnimationFrame(() => wheel.current?.querySelector<HTMLElement>("[aria-checked=true]")?.focus())
  }
  const round = "grid cursor-pointer place-items-center rounded-full outline-offset-2 outline-ring transition-[scale,background-color] duration-150 focus-visible:outline-2 active:scale-90"
  const stir = (e: PointerEvent, on: number) => {
    const box = e.currentTarget.getBoundingClientRect()
    Object.assign(poke.current, { x: (e.clientX - box.left) / box.height, on })
  }

  return (
    <div className={cn("flex min-h-72 w-full flex-col text-[14px] text-foreground select-none", className)} style={{ color: textColor }}>
      <div
        ref={stage}
        className="relative min-h-0 flex-1 touch-pan-y overflow-clip rounded-b-[1.9em]"
        onPointerMove={(e) => stir(e, e.buttons ? 1.5 : 0.5)}
        onPointerDown={(e) => stir(e, 1.7)}
        onPointerUp={(e) => stir(e, e.pointerType === "mouse" ? 0.5 : 0)}
        onPointerCancel={(e) => stir(e, 0)}
        onPointerLeave={(e) => stir(e, 0)}
      >
        {/* Embers in plain CSS, until the canvas is there */}
        <div ref={stand} aria-hidden className="absolute inset-x-0 bottom-0 h-1/6" style={{ background: `linear-gradient(to top, ${hotColor}, ${flameColor} 40%, ${tipColor} 72%, transparent)` }} />
        <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full [transition:color_1ms]" />
        <div className="relative flex items-start justify-between p-[1.2em]">
          <div>
            <p className="text-[.86em] opacity-60">Outdoor {activity.toLowerCase()}</p>
            <Dots text={time(seconds)} className={cn("mt-[.4em] h-[1.9em] transition-opacity", !playing && "motion-safe:animate-pulse")} />
            <p className="mt-[.6em] h-[1.2em] text-[.86em] tabular-nums">
              <AnimatePresence mode="wait" initial={false}>
                {lap.count > 0 && (
                  <motion.span key={lap.count} initial={{ opacity: 0, y: reduce ? 0 : 6 }} animate={{ opacity: 0.6, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="block">
                    Lap {lap.count} · {time(lap.length)}
                  </motion.span>
                )}
              </AnimatePresence>
            </p>
          </div>
          <div className="flex flex-col items-end">
            <div className="flex items-center gap-[.55em]">
              <span ref={heart} style={{ color: tipColor }}>
                <Dots text="♥" className="h-[1.35em]" />
              </span>
              <Dots text={String(Math.round(bpm))} className="h-[2.15em]" />
            </div>
            <p className="mt-[.5em] text-[.86em] opacity-60">{playing ? `Zone ${zone} · ${ZONES[zone - 1]}` : "Paused"}</p>
          </div>
        </div>
        <div ref={ticks} aria-hidden className="absolute inset-x-0 top-[6.6em] bottom-[2em] mr-[1.2em] flex flex-col items-end justify-between">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="opacity-0">
              <Dots text={String(Math.round(scale * (1 - i / 6)))} className="h-[1.15em] opacity-25" />
            </div>
          ))}
        </div>
        <div ref={rider} className="absolute right-[1.2em] bottom-0 flex flex-col items-end gap-[.45em]">
          <Dots text={String(Math.floor(calories))} className="h-[2.7em] [filter:drop-shadow(0_0_.07em_var(--background))_drop-shadow(0_0_.3em_var(--background))]" />
          <span className="text-[.72em] font-semibold tracking-wide [text-shadow:0_0_.25em_var(--background),0_0_.7em_var(--background),0_0_.7em_var(--background)]">KCAL</span>
        </div>
        <p className="sr-only" role="timer">
          {`${time(seconds)}, ${Math.round(bpm)} beats a minute, ${Math.floor(calories)} kilocalories`}
        </p>
      </div>

      <div ref={wheel} role="radiogroup" aria-label="Activity" className="relative mt-[.9em] h-[1.9em] overflow-clip [mask-image:linear-gradient(90deg,transparent,#000_22%,#000_78%,transparent)]">
        <motion.div initial={false} animate={{ x: slide ?? 0, opacity: slide === null ? 0 : 1 }} transition={reduce ? { duration: 0 } : { x: { type: "spring", stiffness: 260, damping: 28 }, opacity: { delay: 0.2, duration: 0.2 } }} className="absolute inset-y-0 left-0 flex items-center gap-[1.5em]">
          {activities.map((name) => (
            <button
              key={name}
              type="button"
              role="radio"
              aria-checked={name === activity}
              tabIndex={name === activity ? 0 : -1}
              onClick={() => onActivityChange?.(name)}
              onKeyDown={(e) => {
                const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]
                if (!by) return
                e.preventDefault()
                pick(by)
              }}
              className={cn("cursor-pointer rounded-md px-[.2em] outline-ring transition-[opacity,scale] duration-300 focus-visible:outline-2", name === activity ? "scale-125 font-medium" : "opacity-45 hover:opacity-75")}
            >
              {name}
            </button>
          ))}
        </motion.div>
      </div>
      <div className="mx-auto mt-[.8em] mb-[1em] flex w-[min(100%-2em,24em)] items-center justify-between rounded-full bg-muted p-[.45em]">
        <button
          type="button"
          aria-label="Mark a lap"
          disabled={!playing}
          onClick={() => {
            const length = seconds - lap.from
            setLap({ from: seconds, count: lap.count + 1, length })
            onLap?.(length)
            // A flash of flame in the middle
            Object.assign(poke.current, { x: stage.current!.offsetWidth / stage.current!.offsetHeight / 2, now: 2.2, on: 0 })
          }}
          className={cn(round, "size-[2.9em] hover:bg-foreground/8 disabled:cursor-default disabled:opacity-35")}
        >
          <Flag className="size-[1.1em]" />
        </button>
        <button type="button" aria-label={playing ? "Pause" : "Go on"} onClick={() => onPlayingChange?.(!playing)} className={cn(round, "size-[3em] bg-foreground text-background")}>
          {playing ? <Pause className="size-[1.2em] fill-current" /> : <Play className="size-[1.2em] translate-x-[.06em] fill-current" />}
        </button>
        <button type="button" aria-label="Stop" onClick={onStop} className={cn(round, "size-[2.9em] hover:bg-foreground/8")}>
          <Square className="size-[.9em] fill-current" />
        </button>
      </div>
    </div>
  )
}
