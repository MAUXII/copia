"use client"

// Rebuilt from Spin to Reveal by Yogi Suria (https://memorabl.es/work/spin-to-reveal). No source code was used.
import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react"
import { Gem, Heart, Moon, RotateCcw, Star, Zap } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type SpinRewardPrize = {
  name: string
  detail?: string
  /** Front of the card that comes out. */
  content: ReactNode
}

export type SpinRewardProps = {
  /** Picks the prize. May return a promise: the reels keep rolling until it settles. */
  draw: () => SpinRewardPrize | Promise<SpinRewardPrize>
  title?: ReactNode
  onClaim?: (prize: SpinRewardPrize) => void
  claimLabel?: string
  againLabel?: string
  /** Let people draw again. */
  again?: boolean
  /** Signs on the blank cards that roll past. */
  signs?: ReactNode[]
  /** Turns it is given before it opens. */
  turns?: number
  /** Main colour of the ball. */
  color?: string
  /** Second colour of the ball. */
  paleColor?: string
  /** Light around the ball. */
  glowColor?: string
  className?: string
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
// A ball with paint on it. The face is painted too, so it goes round the back with everything else.
const FRAGMENT = `precision highp float;
uniform vec2 size,look;uniform float time,yaw,speed,open,blink,joy,flash;uniform vec3 deep,pale,glow;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float pill(vec2 p,float h,float r){p.y-=clamp(p.y,-h,h);return length(p)-r;}
float smile(vec2 p,float w,float r){p.y+=w*.55;float a=clamp(atan(p.x,p.y),-.95,.95);return length(p-w*vec2(sin(a),cos(a)))-r;}
void main(){
  float u=size.y,span=size.x/u;
  vec2 p=vec2(gl_FragCoord.x-size.x*.5,gl_FragCoord.y)/u;
  // It rises and swells until only its rim is left, around the edges.
  float o=open*open*(3.-2.*open);
  float R=max(.6,min(span*.46,.9));
  vec2 mid=vec2(0.,mix(.56-R,.5,o));
  vec2 q=(p-mid)/mix(vec2(R),vec2(span,1.)*.625,o);
  vec2 q4=q*q*q*q;
  float r=mix(length(q),sqrt(sqrt(q4.x+q4.y)),o);
  float z=sqrt(max(0.,1.-r*r));
  // Unroll the ball: how far round, how far up
  float lon=atan(q.x,z)+look.x,lat=asin(clamp(q.y,-1.,1.))-look.y;
  float blur=clamp(speed/26.,0.,1.);
  float turn=lon-yaw;
  vec2 way=vec2(cos(turn),sin(turn));
  float swirl=noise(way*1.15+vec2(lat*1.5,time*.13)+lat*vec2(1.2,-.8));
  swirl=mix(swirl,.5+.5*sin(lat*5.+swirl*3.+turn*(1.-blur)),.35);
  // At speed the paint smears into bands
  swirl=mix(swirl,noise(vec2(lat*6.,time*3.+turn*.35)),blur*.8);
  vec3 c=mix(deep,pale,smoothstep(.36,.66,swirl));
  c+=.13*smoothstep(-.35,.95,q.y);
  float rim=smoothstep(.72,1.,r);
  c=mix(c,vec3(1),rim*.62*(.35+.65*smoothstep(-.6,.9,q.y)));
  c=mix(c,vec3(1),smoothstep(.1,.02,abs(r-.86))*.28*smoothstep(.1,.9,q.y));
  // Face
  float wrap=mod(turn+3.14159,6.28318)-3.14159;
  vec2 f=vec2(wrap,lat-.63);
  float wide=mix(.115,.012,blink);
  vec2 e=vec2(abs(f.x)-.2,f.y);
  float eyes=pill(e,wide*.72,.052);
  float happy=smile(e*vec2(1.,1.)+vec2(0.,.02),.082,.026);
  float mouth=length((f-vec2(0.,-.2))*vec2(1.12,1.))-.043;
  float d=mix(min(eyes,mouth),happy,joy);
  float ink=smoothstep(.012,-.012,d)*(1.-blur);
  float ring=smoothstep(.05,.0,abs(d-.012))*(1.-blur)*.35;
  c=mix(c,deep*.75,ring);c=mix(c,vec3(1),ink);
  // The hole that opens in it
  float hole=mix(-.2,1.04,o);
  float hollow=smoothstep(hole+.07,hole-.29,r)*step(.001,open);
  float ball=smoothstep(1.+1.5/(R*u),1.-1.5/(R*u),r);
  float a=ball*(1.-hollow);
  c=mix(c,mix(deep,glow,.35+.4*swirl),o*.8);
  c=mix(c,vec3(1),flash*.7);
  float halo=exp(-max(0.,r-1.)*mix(9.,5.,blur))*(1.-ball)*(.55+.45*blur)*(1.-o);
  gl_FragColor=vec4(c*a+glow*halo*.9,a+halo*.75);
}`

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

const SIGNS = [<Star key="1" />, <Moon key="2" />, <Heart key="3" />, <Zap key="4" />, <Gem key="5" />]
const STEP = 1.14 // reel: distance between cards, in cards
/** Size of the ball, in heights of the stage. The shader has the same line. */
const ballSize = (w: number, h: number) => Math.max(0.6, Math.min((w / h) * 0.46, 0.9))
const wait = (ms: number) => new Promise((go) => setTimeout(go, ms))

/**
 * A prize inside a cheerful ball. Flick it and it spins until it opens; blank cards roll past while the
 * prize is drawn, and the one that stops turns over.
 */
export function SpinReward({
  draw,
  title = "Give it a spin",
  onClaim,
  claimLabel = "Claim",
  againLabel = "Spin again",
  again = true,
  signs = SIGNS,
  turns = 5,
  color = "#1f7bff",
  paleColor = "#c4dcf2",
  glowColor = "#19b4ff",
  className,
}: SpinRewardProps) {
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<"idle" | "spinning" | "rolling" | "won">("idle")
  const [prize, setPrize] = useState<SpinRewardPrize | null>(null)
  const [failed, setFailed] = useState(false)
  const [held, setHeld] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const reel = useRef<HTMLDivElement>(null)
  const run = useRef(0)
  const wake = useRef<() => void>(() => {})
  const m = useRef({
    yaw: 0,
    speed: 0,
    open: 0,
    wantOpen: 0,
    look: { x: 0, y: 0 },
    want: { x: 0, y: 0 },
    joy: 1,
    flash: 0,
    drive: 0, // speed it is pushed to while spinning
    held: false,
    at: { x: 0, t: 0 },
    roll: 0, // reel place, in cards
    rollSpeed: 0,
    land: null as null | { from: number; to: number; at: number },
  })
  const latest = useRef({ color, paleColor, glowColor, phase })
  useEffect(() => {
    latest.current = { color, paleColor, glowColor, phase }
    wake.current()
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
    const u = Object.fromEntries(["size", "look", "time", "yaw", "speed", "open", "blink", "joy", "flash", "deep", "pale", "glow"].map((n) => [n, gl.getUniformLocation(program, n)]))
    const known = new Map<string, [number, number, number]>()
    const tint = (c: string) => known.get(c) ?? known.set(c, rgb(c)).get(c)!
    let frame = 0
    let last = 0
    let clock = 0
    let visible = true
    let nextBlink = 1.4
    let blink = 0

    const draw_ = (now: number) => {
      const s = m.current
      const o = latest.current
      const dt = Math.min(0.04, (now - last) / 1000 || 0.016)
      last = now
      clock += dt
      const near = (k: number) => 1 - Math.exp(-k * dt)
      if (s.drive) s.speed += (s.drive - s.speed) * near(4)
      else if (!s.held) {
        s.speed *= Math.exp(-2.6 * dt)
        // Comes round to face you again.
        const home = Math.round(s.yaw / (Math.PI * 2)) * Math.PI * 2
        if (Math.abs(s.speed) < 3) s.speed += (home - s.yaw) * 26 * dt - s.speed * 5 * dt
      }
      if (!s.held) s.yaw += s.speed * dt
      s.open += Math.sign(s.wantOpen - s.open) * Math.min(Math.abs(s.wantOpen - s.open), dt / 0.75)
      s.look.x += (s.want.x - s.look.x) * near(8)
      s.look.y += (s.want.y - s.look.y) * near(8)
      s.joy += ((s.held || s.drive || Math.abs(s.speed) > 2 ? 0 : 1) - s.joy) * near(18)
      s.flash *= Math.exp(-5 * dt)
      if (clock > nextBlink) {
        blink = 1
        nextBlink = clock + 1.8 + Math.random() * 2.8
      }
      blink = Math.max(0, blink - dt * 7)

      // Reel
      if (s.land) {
        const t = Math.min(1, (now - s.land.at) / 1150)
        const eased = 1 - (1 - t) ** 3.4
        const before = s.roll
        s.roll = s.land.from + (s.land.to - s.land.from) * eased
        s.rollSpeed = (s.roll - before) / dt
        if (t === 1) s.land = null
      } else if (o.phase === "rolling") s.roll += s.rollSpeed * dt
      const cards = reel.current?.children
      const across = el.offsetWidth > el.offsetHeight * 1.15
      if (cards)
        for (let i = 0; i < cards.length; i++) {
          const card = cards[i] as HTMLElement
          const n = cards.length
          const place = ((((i - s.roll + n / 2) % n) + n) % n) - n / 2
          const d = Math.abs(place)
          card.style.transform = `translate${across ? "X" : "Y"}(${(-place * STEP * 100).toFixed(2)}%) scale(${(1 - Math.min(1, d) * 0.12).toFixed(3)})`
          card.style.opacity = Math.max(0, 1 - d * (across ? 0.24 : 0.5)).toFixed(3)
          card.style.filter = Math.abs(s.rollSpeed) > 3 ? `blur(${Math.min(3, Math.abs(s.rollSpeed) * 0.16).toFixed(1)}px)` : ""
        }

      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform2f(u.look, s.look.x, s.look.y)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.yaw, s.yaw % (Math.PI * 2))
      gl.uniform1f(u.speed, Math.abs(s.speed))
      gl.uniform1f(u.open, s.open)
      gl.uniform1f(u.blink, Math.sin(Math.min(1, blink) * Math.PI))
      gl.uniform1f(u.joy, s.joy)
      gl.uniform1f(u.flash, s.flash)
      gl.uniform3fv(u.deep, tint(o.color))
      gl.uniform3fv(u.pale, tint(o.paleColor))
      gl.uniform3fv(u.glow, tint(o.glowColor))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      frame = visible ? requestAnimationFrame(draw_) : 0
    }
    const start = () => {
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw_)
    }
    wake.current = start
    const size = new ResizeObserver(() => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      el.width = Math.max(1, Math.round(el.offsetWidth * dpr))
      el.height = Math.max(1, Math.round(el.offsetHeight * dpr))
      gl.viewport(0, 0, el.width, el.height)
      start()
    })
    size.observe(el)
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    seen.observe(el)
    const runs = run
    return () => {
      runs.current++
      cancelAnimationFrame(frame)
      size.disconnect()
      seen.disconnect()
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [])

  const play = async (push = 1) => {
    if (phase === "spinning" || phase === "rolling") return
    const mine = ++run.current
    const s = m.current
    s.held = false
    s.land = null
    setHeld(false)
    setFailed(false)
    const drawn = Promise.resolve().then(draw)
    drawn.catch(() => {}) // handled below, when the reels stop
    if (phase === "idle") {
      setPhase("spinning")
      s.want = { x: 0, y: 0 }
      s.drive = 30 * Math.sign(push || 1)
      await wait(reduce ? 0 : 300 + turns * 130)
      if (mine !== run.current) return
      s.wantOpen = 1
      if (reduce) s.open = 1
      await wait(reduce ? 0 : 480)
      if (mine !== run.current) return
    }
    s.flash = 0.8
    s.rollSpeed = 15
    setPhase("rolling")
    try {
      const [won] = await Promise.all([drawn, wait(reduce ? 0 : 900)])
      if (mine !== run.current) return
      s.land = { from: s.roll, to: Math.ceil(s.roll) + 7, at: performance.now() }
      await wait(reduce ? 0 : 1250)
      if (mine !== run.current) return
      s.drive = s.speed = s.yaw = 0
      s.flash = 1
      setPrize(won)
      setPhase("won")
    } catch {
      if (mine === run.current) {
        setFailed(true)
        close()
      }
    }
  }
  const close = () => {
    run.current++
    const s = m.current
    s.drive = 0
    s.speed = 14
    s.wantOpen = 0
    if (reduce) s.open = 0
    setPhase("idle")
  }

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (phase !== "idle" || e.button) return
    e.currentTarget.setPointerCapture(e.pointerId)
    Object.assign(m.current, { held: true, speed: 0, at: { x: e.clientX, t: e.timeStamp } })
    setHeld(true)
  }
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = m.current
    const box = e.currentTarget.getBoundingClientRect()
    if (phase === "idle") s.want = { x: -((e.clientX - box.left) / box.width - 0.5) * 0.35, y: -((e.clientY - box.top) / box.height - 0.65) * 0.22 }
    if (!s.held) return
    const by = (e.clientX - s.at.x) / (ballSize(box.width, box.height) * box.height)
    const dt = Math.max(4, e.timeStamp - s.at.t) / 1000
    s.yaw += by
    s.speed = s.speed * 0.55 + (by / dt) * 0.45
    s.at = { x: e.clientX, t: e.timeStamp }
  }
  const up = (e: PointerEvent) => {
    const s = m.current
    if (!s.held) return
    s.held = false
    setHeld(false)
    if (e.timeStamp - s.at.t > 90) s.speed = 0
    if (Math.abs(s.speed) > 3.2) void play(s.speed)
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (phase !== "idle" || (e.key !== "Enter" && e.key !== " ")) return
    e.preventDefault()
    void play()
  }

  // Enough cards to reach both ends of a wide stage
  const reelSigns = signs.length ? Array.from({ length: Math.ceil(11 / signs.length) }, () => signs).flat() : signs
  const pill = "h-10 cursor-pointer rounded-full px-4 font-medium outline-offset-2 outline-ring transition-[scale] focus-visible:outline-2 active:scale-95"
  const pop = { initial: { opacity: 0, y: reduce ? 0 : 10, filter: "blur(5px)" }, animate: { opacity: 1, y: 0, filter: "blur(0px)" }, exit: { opacity: 0, filter: "blur(5px)" } }
  return (
    <div className={cn("relative isolate h-[560px] w-full overflow-hidden text-sm text-foreground select-none [container-type:size]", className)}>
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit]" />
      <div
        role="button"
        tabIndex={phase === "idle" ? 0 : -1}
        aria-label="Spin for a prize"
        aria-disabled={phase !== "idle"}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={() => !m.current.held && (m.current.want = { x: 0, y: 0 })}
        onKeyDown={onKeyDown}
        onClick={(e) => e.detail === 0 && void play()}
        className={cn("absolute inset-0 touch-pan-y rounded-[inherit] -outline-offset-4 outline-ring focus-visible:outline-2", phase === "idle" ? (held ? "cursor-grabbing" : "cursor-grab") : "pointer-events-none")}
      />
      <AnimatePresence>
        {phase === "idle" && (
          <motion.div key="title" {...pop} className="pointer-events-none absolute inset-x-6 top-[12%] [@container(height>=520px)]:top-[18%] text-center text-[length:clamp(22px,8cqmin,60px)] leading-[1.05] font-semibold tracking-[-.035em] text-balance">
            {failed ? "That did not work. Spin again" : title}
          </motion.div>
        )}
        {phase === "rolling" && (
          <motion.div key="reel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} className="pointer-events-none absolute inset-0 grid place-items-center">
            <div ref={reel} aria-hidden className="relative h-[50cqmin] max-h-[380px] [aspect-ratio:.7]">
              {reelSigns.map((sign, i) => (
                <div key={i} className="absolute inset-0 flex flex-col rounded-xl p-[9%] text-muted-foreground shadow-[inset_0_0_0_1px_currentColor] will-change-transform">
                  <div className="grid h-[52%] place-items-center rounded-md shadow-[inset_0_0_0_1px_currentColor] [&>svg]:size-[46%] [&>svg]:stroke-1">{sign}</div>
                  {[44, 82, 62].map((w) => (
                    <span key={w} className="mt-[11%] h-px bg-current" style={{ width: `${w}%` }} />
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        )}
        {phase === "won" && prize && (
          <motion.div key="won" exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.2 } }} className="absolute inset-0 flex flex-col items-center justify-center gap-[4.5cqh]">
            <motion.div {...pop} transition={{ delay: reduce ? 0 : 0.35, duration: 0.4 }} className="text-center">
              <div className="text-[length:clamp(18px,5.5cqmin,40px)] leading-tight font-semibold tracking-[-.03em]">{prize.name}</div>
              <div className="mt-1 text-[length:clamp(12px,2.2cqmin,16px)] text-muted-foreground">{prize.detail}</div>
            </motion.div>
            <Slab>{prize.content}</Slab>
            <motion.div {...pop} transition={{ delay: reduce ? 0 : 0.5, duration: 0.4 }} className="flex gap-1.5">
              {again && (
                <button type="button" onClick={() => void play()} className={cn(pill, "flex items-center gap-1.5 bg-muted")}>
                  <RotateCcw className="size-3.5" />
                  {againLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onClaim?.(prize)
                  close()
                }}
                className={cn(pill, "bg-foreground text-background")}
              >
                {claimLabel}
              </button>
            </motion.div>
            {!reduce && <Confetti colors={[color, paleColor, glowColor]} />}
          </motion.div>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">
        {phase === "won" ? `You won ${prize?.name}` : phase === "idle" ? "" : "Spinning"}
      </span>
    </div>
  )
}

/** The prize: turns over once, then leans towards the pointer with foil on it. */
function Slab({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion()
  const card = useRef<HTMLDivElement>(null)
  const lean = (x: number, y: number) => {
    const s = card.current?.style
    s?.setProperty("--x", x.toFixed(3))
    s?.setProperty("--y", y.toFixed(3))
  }
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { rotateY: 200, scale: 0.86 }}
      animate={reduce ? { opacity: 1 } : { rotateY: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 110, damping: 13 }}
      style={{ transformPerspective: 700, "--x": 0, "--y": 0 } as CSSProperties}
      className="relative h-[50cqmin] max-h-[380px] [aspect-ratio:.7]"
      onPointerMove={(e) => {
        const box = e.currentTarget.getBoundingClientRect()
        lean((e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5)
      }}
      onPointerLeave={() => lean(0, 0)}
    >
      <div
        ref={card}
        className="absolute inset-0 overflow-hidden rounded-xl bg-muted shadow-[0_14px_30px_-10px_rgb(0_0_0/.5),0_0_0_1px_var(--border)] transition-transform duration-200 ease-out"
        style={{ transform: "perspective(600px) rotateY(calc(var(--x) * 34deg)) rotateX(calc(var(--y) * -28deg))" }}
      >
        {children}
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(115deg,hsl(0_90%_65%)_0%,hsl(55_90%_60%)_7%,hsl(140_80%_60%)_14%,hsl(200_90%_65%)_21%,hsl(280_85%_68%)_28%,hsl(0_90%_65%)_35%)] bg-[length:260%_260%] opacity-35 mix-blend-color-dodge transition-[background-position] duration-200 ease-out" style={{ backgroundPosition: "calc(50% + var(--x) * 90%) calc(50% + var(--y) * 90%)" }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_calc(50%_+_var(--x)_*_100%)_calc(50%_+_var(--y)_*_100%),rgb(255_255_255/.42),transparent_55%)] mix-blend-overlay" />
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-[inherit] shadow-[inset_0_0_0_1px_rgb(255_255_255/.35)]" />
      </div>
    </motion.div>
  )
}

function Confetti({ colors }: { colors: string[] }) {
  // Placed by number, not at random, so it is the same on every render.
  const some = (i: number, k: number) => {
    const n = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
    return n - Math.floor(n)
  }
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      {Array.from({ length: 54 }, (_, i) => {
        const angle = some(i, 1) * Math.PI * 2
        const far = 24 + some(i, 2) * 42
        return (
          <motion.span
            key={i}
            className="absolute top-1/2 left-1/2 h-1 w-2.5 rounded-[1px]"
            style={{ backgroundColor: colors[i % colors.length] }}
            initial={{ x: "0cqmin", y: "0cqmin", rotate: 0, opacity: 1 }}
            animate={{ x: `${Math.cos(angle) * far}cqmin`, y: ["0cqmin", `${Math.sin(angle) * far - 10}cqmin`, `${Math.sin(angle) * far + 30}cqmin`], rotate: some(i, 3) * 900 - 450, opacity: [1, 1, 0] }}
            transition={{ duration: 1.5 + some(i, 4) * 0.9, ease: "easeOut", times: [0, 0.4, 1] }}
          />
        )
      })}
    </div>
  )
}
