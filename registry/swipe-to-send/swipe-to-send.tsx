"use client"

// Rebuilt from Swipe to Send by Yogi Suria (https://memorabl.es/work/swipe-to-send). No source code was used.
import { useCallback, useEffect, useRef, useState, type CSSProperties, type MouseEvent, type ReactNode } from "react"
import { ArrowUp } from "lucide-react"
import { animate, AnimatePresence, motion, useMotionValue, useMotionValueEvent, useReducedMotion, useTransform } from "motion/react"
import { cn } from "@/lib/utils"

export type SwipeToSendProps = {
  amount: number
  currency?: string
  /** Who gets it. */
  to: string
  avatar?: ReactNode
  /** What it is for. */
  note?: string
  /** Does the sending. The light keeps travelling until the promise settles; if it rejects, the button comes back. */
  onSend?: () => unknown
  /** Called when the receipt is closed. */
  onDone?: () => void
  /** How far the button must travel, in px. */
  distance?: number
  labels?: Partial<typeof LABELS>
  /** Main colour of the light. */
  color?: string
  /** Second colour of the light. */
  secondColor?: string
  className?: string
}

const LABELS = { swipe: "Swipe to send", more: "Keep going", release: "Release to send", sending: "Sending to", sent: "Paid to", done: "Got it", failed: "Not sent. Try again" }

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float time,glow,arrow,rise,halo,edge,rest,radius,night;uniform vec2 hand;uniform vec3 one,two;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.6+noise(p*2.1+5.)*.28+noise(p*4.2+9.)*.12;}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
void main(){
  float u=min(size.x,size.y);
  vec2 p=vec2(gl_FragCoord.x-size.x*.5,gl_FragCoord.y)/u; // from the bottom middle, up
  float high=size.y/u;
  float mist=fbm(p*2.3+vec2(time*.12,-time*.5));
  float veil=fbm(vec2(p.x*4.+mist*1.6,p.y*1.1-time*.8));
  // Light welling up from the bottom edge
  float reach=.1+.34*glow+.26*arrow;
  float well=exp(-max(p.y,0.)/reach*(1.35-.9*mist))*(.3+.7*glow)*smoothstep(0.,.25,glow+arrow);
  well*=mix(1.,.5+veil,.75);
  // Faint light behind the button, always there while it waits: it follows the thumb and grows with the pull
  vec2 w=p-vec2(0.,hand.y);w.y*=w.y>0.?.62:1.15;
  float near=max(0.,seg(w,vec2(-hand.x,0),vec2(hand.x,0))-.025);
  float ember=rest*(.56+.4*glow)*exp(-near/(.1+.09*glow))*(.45+1.1*mist)*(.92+.08*sin(time*1.3));
  // The big arrow: a head of light with everything it drags behind it
  vec2 tip=vec2(0.,rise*high);
  vec2 q=p-tip;q.x+=(fbm(vec2(p.y*3.+time,2.))-.5)*.05*smoothstep(0.,-.5,q.y);
  float wing=.21;
  float head=min(seg(q,vec2(0),vec2(-wing,-.13)),seg(q,vec2(0),vec2(wing,-.13)));
  float stem=seg(q,vec2(0),vec2(0.,-.34));
  float core=exp(-head*head*1700.)+exp(-stem*stem*1100.)*smoothstep(-.4,0.,q.y);
  float air=exp(-head*15.)*.62+exp(-abs(q.x)*(6.+5.*mist))*smoothstep(.03,-.1,q.y)*(.35+veil*.55);
  float body=(core+air)*arrow;
  // Ring that opens onto the receipt
  vec2 c=p-vec2(0.,high*.52);
  float r=length(c)*(1.+.12*(fbm(c*3.+time*.4)-.5));
  float band=halo*1.15;
  float ring=exp(-pow((r-band)/(.07+.1*halo),2.))*sin(3.1416*clamp(halo,0.,1.))*1.15;
  // Light kept along the edge of the stage
  vec2 b=abs(vec2(p.x,p.y-high*.5))*u-(size*.5-radius);
  float inner=max(0.,-(length(max(b,0.))+min(max(b.x,b.y),0.)-radius)/u);
  float around=atan(c.y,c.x);
  float turn=.62+.38*sin(around*2.-time*1.1+mist*2.);
  float rim=(exp(-inner*62.)*.95+exp(-inner*15.)*.42)*edge*turn;
  float L=max(max(well*.95,body),max(ring,rim));
  L+=clamp(ember,0.,1.)*(1.-clamp(L,0.,1.));
  // The colours turn slowly around the stage. An angle would pinch them into a point in the middle.
  float sway=dot(c,vec2(sin(time*.5),cos(time*.5)))/(length(c)+.45);
  vec3 col=mix(one,two,smoothstep(.38,.68,fbm(p*1.7+vec2(-time*.16,time*.1))+.12*sway));
  float hot=clamp(core*arrow+exp(-inner*120.)*edge*.7+pow(well,5.)*.5,0.,1.);
  // On a light page white light cannot be seen, so the core goes deeper instead.
  col=mix(col,mix(one*.72,vec3(1),night),hot*mix(.6,.9,night));
  float a=clamp(L,0.,1.);
  gl_FragColor=vec4(col*a,a);
}`

type Light = { glow: number; arrow: number; rise: number; halo: number; edge: number; rest: number }

function rgb(color: string): [number, number, number] {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

/**
 * A payment you push away. Light wells up as the button leaves the edge; let go and its small arrow
 * comes back as a huge one made of light, which carries the money off and opens onto the receipt.
 */
export function SwipeToSend({
  amount,
  currency = "$",
  to,
  avatar,
  note,
  onSend,
  onDone,
  distance = 130,
  labels,
  color = "#6a5cff",
  secondColor = "#2fc4ff",
  className,
}: SwipeToSendProps) {
  const reduce = useReducedMotion()
  const words = { ...LABELS, ...labels }
  const [phase, setPhase] = useState<"idle" | "sending" | "sent" | "failed">("idle")
  const [armed, setArmed] = useState(false)
  const [held, setHeld] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const wantsFocus = useRef(false)
  const light = useRef<Light>({ glow: 0, arrow: 0, rise: 0.2, halo: 0, edge: 0, rest: 1 })
  const hand = useRef([0, 0])
  const wake = useRef<() => void>(() => {})
  const run = useRef(0)
  const y = useMotionValue(0)
  const pushed = useTransform(y, (v) => Math.min(1, Math.max(0, -v / distance)))
  const under = useTransform(pushed, [0.18, 0.5], [0, 1])
  const detail = useTransform(pushed, [0.1, 0.75], [1, 0.25])
  const colors = useRef({ color, secondColor })
  useEffect(() => {
    colors.current = { color, secondColor }
    wake.current()
  })

  useMotionValueEvent(pushed, "change", (v) => {
    if (phase === "sending" || phase === "sent") return
    light.current.glow = v
    setArmed(v >= 1)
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
    const u = Object.fromEntries(["size", "time", "glow", "arrow", "rise", "halo", "edge", "rest", "hand", "radius", "night", "one", "two"].map((n) => [n, gl.getUniformLocation(program, n)]))
    let frame = 0
    let last = 0
    let clock = 0
    let visible = true
    let night = 1
    const theme = () => {
      const [r, g, b] = rgb(getComputedStyle(el).color)
      night = r + g + b > 1.5 ? 1 : 0
      start()
    }
    const draw = (now: number) => {
      const l = light.current
      clock += Math.min(0.05, (now - last) / 1000 || 0.016)
      last = now
      const dpr = el.width / el.offsetWidth
      gl.uniform2f(u.size, el.width, el.height)
      gl.uniform1f(u.time, clock)
      for (const name of ["glow", "arrow", "rise", "halo", "edge", "rest"] as const) gl.uniform1f(u[name], l[name])
      const b = button.current
      if (b) {
        // Where the button is, from the bottom middle, in the shader's units
        const unit = Math.min(el.offsetWidth, el.offsetHeight)
        hand.current = [(b.offsetWidth - b.offsetHeight) / 2 / unit, (el.offsetHeight - b.offsetTop - b.offsetHeight / 2 - y.get()) / unit]
      }
      gl.uniform2f(u.hand, hand.current[0], hand.current[1])
      gl.uniform1f(u.radius, Math.max((parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0) * dpr, Math.min(el.width, el.height) * 0.09))
      gl.uniform1f(u.night, night)
      gl.uniform3fv(u.one, rgbOf(colors.current.color))
      gl.uniform3fv(u.two, rgbOf(colors.current.secondColor))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      const quiet = l.glow < 0.002 && l.arrow < 0.002 && l.edge < 0.002 && (l.halo === 0 || l.halo === 1)
      const still = quiet && (l.rest < 0.002 || (reduce && l.rest === 1))
      frame = visible && !still ? requestAnimationFrame(quiet && l.rest === 1 ? skip : draw) : 0
    }
    // While it only waits, every other frame is enough.
    const skip = () => {
      frame = requestAnimationFrame(draw)
    }
    const known = new Map<string, [number, number, number]>()
    const rgbOf = (c: string) => known.get(c) ?? known.set(c, rgb(c)).get(c)!
    const start = () => {
      if (frame || !visible) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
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
    // The canvas has a 1 ms colour transition, so a theme switch announces itself.
    el.addEventListener("transitionend", theme)
    theme()
    const runs = run
    return () => {
      runs.current++
      cancelAnimationFrame(frame)
      size.disconnect()
      seen.disconnect()
      el.removeEventListener("transitionend", theme)
      gl.deleteProgram(program)
      wake.current = () => {}
    }
  }, [reduce, y])

  /** Moves one part of the light. */
  const shine = (part: keyof Light, to: number, duration: number, ease: "easeOut" | "easeIn" | "easeInOut" = "easeOut") =>
    animate(light.current[part], to, {
      duration: reduce ? 0.001 : duration,
      ease,
      onUpdate: (v) => {
        light.current[part] = v
        wake.current()
      },
    })

  const send = async () => {
    if (phase === "sending" || phase === "sent") return
    const mine = ++run.current
    const focused = document.activeElement === button.current
    setHeld(false)
    // Sent without a swipe: the button makes the trip by itself.
    if (!reduce && pushed.get() < 1) {
      await animate(y, -distance, { duration: 0.55, ease: [0.5, 0, 0.2, 1] })
      if (mine !== run.current) return
    }
    setArmed(false)
    setPhase("sending")
    // The big arrow starts where the button was let go.
    const tall = canvas.current?.offsetHeight ?? 0
    const b = button.current
    light.current.rise = b && tall ? Math.min(0.4, (tall - b.offsetTop - b.offsetHeight / 2 - y.get()) / tall) : 0.26
    light.current.halo = 0
    shine("rest", 0, 0.5)
    shine("glow", 0.95, 0.35)
    shine("arrow", 1, 0.45)
    const climb = shine("rise", 0.5, 1.5)
    try {
      await Promise.all([Promise.resolve(onSend?.()), new Promise((go) => setTimeout(go, reduce ? 0 : 1650))])
      if (mine !== run.current) return
      climb.stop()
      shine("rise", 1.35, 0.5, "easeIn")
      shine("glow", 0, 0.5)
      await new Promise((go) => setTimeout(go, reduce ? 0 : 200))
      if (mine !== run.current) return
      shine("arrow", 0, 0.25)
      shine("halo", 1, 0.95)
      wantsFocus.current = focused && [document.body, button.current].includes(document.activeElement as HTMLButtonElement)
      setPhase("sent")
      await new Promise((go) => setTimeout(go, reduce ? 0 : 420))
      if (mine !== run.current) return
      shine("edge", 1, 0.8)
    } catch {
      if (mine !== run.current) return
      climb.stop()
      shine("rise", 0.05, 0.5, "easeIn")
      shine("arrow", 0, 0.5)
      shine("glow", 0, 0.7)
      y.set(0)
      shine("rest", 1, 0.8)
      setPhase("failed")
    }
  }
  const reset = () => {
    run.current++
    y.set(0)
    shine("edge", 0, 0.45)
    light.current.halo = 0
    light.current.glow = 0
    shine("rest", 1, 0.8)
    setPhase("idle")
    onDone?.()
  }

  const dragged = useRef(false)
  const click = (e: MouseEvent) => {
    if (dragged.current) return
    // Keyboards and screen readers cannot swipe. A tap only shows what to do.
    if (e.detail === 0) void send()
    else animate(y, [0, -26, 0], { duration: 0.6, ease: "easeInOut" })
  }

  const waiting = phase === "idle" || phase === "failed"
  const [whole, cents] = amount.toFixed(2).split(".")
  const money = (
    <span className="text-[length:clamp(32px,min(17cqmin,calc(145cqw/var(--long))),136px)] leading-none font-semibold tracking-[-.04em] tabular-nums">
      {currency}
      {Number(whole).toLocaleString("en-US")}
      <span className="text-muted-foreground">.{cents}</span>
    </span>
  )
  // The button that was pressed is gone, so the one on the receipt takes its focus as it appears.
  const takeFocus = useCallback((el: HTMLButtonElement | null) => {
    if (el && wantsFocus.current) el.focus({ preventScroll: true })
    if (el) wantsFocus.current = false
  }, [])
  const fade = { initial: { opacity: 0, filter: "blur(6px)", y: reduce ? 0 : 8 }, animate: { opacity: 1, filter: "blur(0px)", y: 0 }, exit: { opacity: 0, filter: "blur(6px)", y: reduce ? 0 : -14 }, transition: { duration: 0.35 } }

  return (
    <div
      className={cn("relative isolate h-[560px] w-full overflow-hidden text-sm text-foreground select-none [container-type:size]", className)}
      style={{ "--one": color, "--two": secondColor, "--long": currency.length + Number(whole).toLocaleString("en-US").length + 3 } as CSSProperties}
    >
      <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full rounded-[inherit] text-foreground [transition:color_1ms]" />
      <AnimatePresence initial={false}>
        {waiting && (
          // --low: from the edge on a small stage, and closer to the amount the taller it gets
          <motion.div key="ask" {...fade} className="absolute inset-0 [--low:calc(16px+max(0px,(100cqh-320px)*.28))]">
            <motion.div style={{ opacity: detail }} className="absolute inset-x-0 top-0 bottom-[calc(var(--low)+56px)] flex flex-col items-center justify-center pt-[max(0px,(100cqh-320px)*.13)] gap-[1.6cqh] text-[length:clamp(14px,2.4cqmin,19px)]">
              {avatar && <span className="grid size-[clamp(44px,9cqmin,72px)] place-items-center overflow-hidden rounded-full bg-muted font-medium [&>img]:size-full [&>img]:object-cover">{avatar}</span>}
              <span className="text-muted-foreground">
                To <span className="font-medium text-foreground">{to}</span>
              </span>
              {money}
              <span className="text-muted-foreground">{phase === "failed" ? words.failed : note}</span>
            </motion.div>
            <motion.span aria-hidden style={{ opacity: under }} className="absolute inset-x-0 bottom-[calc(var(--low)+18px)] text-center font-medium">
              {armed ? words.release : words.more}
            </motion.span>
            <motion.button
              ref={button}
              type="button"
              aria-label={`Send ${currency}${amount.toFixed(2)} to ${to}`}
              drag="y"
              dragConstraints={{ top: -distance * 1.25, bottom: 0 }}
              dragElastic={{ top: 0.12, bottom: 0 }}
              dragMomentum={false}
              dragSnapToOrigin={!armed}
              dragTransition={{ bounceStiffness: 420, bounceDamping: 30 }}
              onPointerDown={() => (dragged.current = false)}
              onDragStart={() => {
                dragged.current = true
                setHeld(true)
              }}
              onDragEnd={() => {
                setHeld(false)
                if (pushed.get() >= 1) void send()
              }}
              onClick={click}
              style={{ y }}
              animate={{ scale: held ? 0.97 : 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 30 }}
              className="absolute inset-x-4 bottom-[var(--low)] mx-auto flex h-14 max-w-sm text-base cursor-grab touch-none items-center justify-center gap-2 rounded-full bg-foreground font-medium text-background outline-offset-4 outline-ring focus-visible:outline-2 active:cursor-grabbing"
            >
              <motion.span aria-hidden animate={reduce || held ? { y: 0 } : { y: [0, -3, 0] }} transition={reduce || held ? undefined : { duration: 1.6, repeat: Infinity, ease: "easeInOut" }}>
                <ArrowUp className="size-4" strokeWidth={2.25} />
              </motion.span>
              {words.swipe}
            </motion.button>
          </motion.div>
        )}
        {phase === "sending" && (
          <motion.div key="going" {...fade} className="absolute inset-x-0 top-[10%] text-center text-[length:clamp(18px,4.5cqmin,34px)] font-semibold tracking-[-.03em]">
            {words.sending} {to.split(" ")[0]}
          </motion.div>
        )}
        {phase === "sent" && (
          <motion.div key="paid" {...fade} transition={{ duration: 0.5, delay: reduce ? 0 : 0.18 }} className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[length:clamp(14px,2.4cqmin,19px)]">
            <svg viewBox="0 0 32 26" aria-hidden className="mb-2 h-[clamp(32px,9cqmin,64px)] fill-none" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round">
              <defs>
                <linearGradient id="swipe-to-send-tick" x1="0" x2="1">
                  <stop stopColor="var(--two)" />
                  <stop offset="1" stopColor="var(--one)" />
                </linearGradient>
              </defs>
              <motion.path d="M3.500 14 12 22.500 28.500 3.500" stroke="url(#swipe-to-send-tick)" initial={{ pathLength: reduce ? 1 : 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.45, delay: 0.4, ease: "easeOut" }} />
            </svg>
            {money}
            <span className="text-muted-foreground">
              {words.sent} <span className="font-medium text-foreground">{to}</span>
            </span>
            <button ref={takeFocus} type="button" onClick={reset} className="mt-4 h-10 cursor-pointer rounded-full bg-foreground px-6 text-sm font-medium text-background outline-offset-4 outline-ring transition-[scale] focus-visible:outline-2 active:scale-95">
              {words.done}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      <span role="status" className="sr-only">
        {phase === "sending" ? `${words.sending} ${to}` : phase === "sent" ? `${currency}${amount.toFixed(2)}. ${words.sent} ${to}` : phase === "failed" ? words.failed : ""}
      </span>
    </div>
  )
}
