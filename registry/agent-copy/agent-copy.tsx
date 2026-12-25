"use client"

// Rebuilt from the agent copy button by SubhanHQ (https://x.com/SubhanHQ/status/2132117570451063020).
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type AgentCopyAgent = {
  id: string
  name: string
  /** The agent's mark. Drawn in the current text colour, or in its own colours. */
  icon: ReactNode
  /** Colour of the ink that spreads from it. */
  color: string
  /** Text for this agent. Falls back to `value`. */
  value?: string
}

export type AgentCopyProps = {
  agents: AgentCopyAgent[]
  /** Copied when an agent has no text of its own. */
  value?: string
  label?: string
  /** Shown after copying. `{agent}` becomes the agent's name. */
  copiedLabel?: string
  /** Id of an agent to show inked while nobody points at one. */
  highlight?: string | null
  /** Height of the pill in px. */
  size?: number
  /** How far the ink spreads on hover, in pill heights. */
  spread?: number
  /** How ragged the edge of the ink is, 0 to 1. */
  roughness?: number
  /** Pill behind the agents. Defaults to the theme's muted grey. */
  color?: string
  /** Label on the pill. Defaults to the theme's foreground. */
  textColor?: string
  /** Label once the ink has covered the pill. */
  copiedColor?: string
  onCopy?: (agent: AgentCopyAgent, text: string) => void
  className?: string
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"
// A blot: distance from the source, pushed in and out by two layers of drifting noise.
const FRAGMENT = `precision highp float;
uniform vec2 size,from;uniform float radius,time,rough;uniform vec3 ink;
float hash(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.55+noise(p*2.1+7.3)*.28+noise(p*4.3+1.7)*.17;}
void main(){
  vec2 q=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size.y;
  vec2 d=q-from;
  float r=length(d);
  vec2 dir=d/max(r,.001);
  // Big lobes from the direction, small ripples from the place. The lobes drift as the ink is held.
  float wide=noise(dir*1.7+vec2(time*.21,-time*.16)+3.);
  float fine=noise(q*5.+vec2(-time*.3,time*.24))*.7+noise(q*11.+time*.2)*.3;
  float edge=radius*(1.+rough*((wide-.5)*.95+(fine-.5)*.42))-r;
  float a=smoothstep(0.,.055,edge)*step(.001,radius);
  float depth=clamp(edge/max(radius,.25),0.,1.);
  float cloud=fbm(q*2.6+vec2(time*.2,time*.1)+fine);
  vec3 deep=ink*ink*.62+ink*.3;
  // Once it covers the pill the core stays deep, so white words read on it.
  vec3 light=mix(ink,vec3(1),mix(.46,.14,smoothstep(1.3,2.6,radius)));
  vec3 c=mix(deep,ink,smoothstep(.02,.3,depth+(cloud-.5)*.3));
  c=mix(c,light,smoothstep(.22,.72,depth+(cloud-.5)*.5)*.95);
  gl_FragColor=vec4(c*a,a);
}`

const probe = { g: null as CanvasRenderingContext2D | null }
/** Any CSS colour as 0-1 RGB. */
function rgb(color: string): [number, number, number] {
  probe.g ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })
  const g = probe.g!
  g.clearRect(0, 0, 1, 1)
  g.fillStyle = "#000"
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  const [r, gr, b] = g.getImageData(0, 0, 1, 1).data
  return [r / 255, gr / 255, b / 255]
}

type Blot = { x: number; radius: number; v: number; target: number; ink: [number, number, number] }

/**
 * A copy button for AI agents. Ink seeps out of the agent you point at and tints its neighbours. Press one
 * and the ink floods the button while its own version of the text goes to the clipboard.
 */
export function AgentCopy({
  agents,
  value = "",
  label = "Copy prompt",
  copiedLabel = "Copied for {agent}",
  highlight = null,
  size = 52,
  spread = 0.92,
  roughness = 0.6,
  color,
  textColor,
  copiedColor = "#ffffff",
  onCopy,
  className,
}: AgentCopyProps) {
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const under = useRef<HTMLCanvasElement>(null)
  const over = useRef<HTMLCanvasElement>(null)
  const seats = useRef(new Map<string, HTMLButtonElement>())
  const blot = useRef<Blot>({ x: 0, radius: 0, v: 0, target: 0, ink: [0, 0, 0] })
  const wake = useRef<() => void>(() => {})
  const hovered = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const resume = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [active, setActive] = useState<string | null>(null)
  const [copied, setCopied] = useState<{ agent: AgentCopyAgent; ok: boolean } | null>(null)
  const flooded = useRef(false)

  useEffect(() => {
    const canvas = under.current
    const top = over.current
    const box = root.current
    const gl = canvas?.getContext("webgl", { premultipliedAlpha: true, antialias: false })
    const g = top?.getContext("2d")
    if (!canvas || !top || !box || !gl || !g) return
    const shader = (type: number, source: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, source)
      gl.compileShader(s)
      return s
    }
    const program = gl.createProgram()!
    gl.attachShader(program, shader(gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const u = Object.fromEntries(["size", "from", "radius", "time", "rough", "ink"].map((n) => [n, gl.getUniformLocation(program, n)]))

    let frame = 0
    let last = 0
    let clock = 0
    const resize = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2)
      const w = Math.max(1, Math.round(box.offsetWidth * dpr))
      const h = Math.max(1, Math.round(box.offsetHeight * dpr))
      for (const c of [canvas, top]) {
        c.width = w
        c.height = h
      }
      gl.viewport(0, 0, w, h)
      start()
    }
    const draw = (now: number) => {
      const b = blot.current
      const dt = Math.min(0.033, (now - last) / 1000 || 0.016)
      last = now
      clock += dt
      // Spreads on a soft spring, dries up a little faster.
      const k = b.target > b.radius ? 46 : 64
      const c = b.target > b.radius ? 11.5 : 15
      for (let i = 0; i < 2; i++) {
        b.v += ((b.target - b.radius) * k - b.v * c) * (dt / 2)
        b.radius = Math.max(0, b.radius + b.v * (dt / 2))
      }
      gl.uniform2f(u.size, canvas.width, canvas.height)
      gl.uniform2f(u.from, b.x / box.offsetHeight, 0.5)
      gl.uniform1f(u.radius, b.radius)
      gl.uniform1f(u.time, clock)
      gl.uniform1f(u.rough, latest.current.roughness)
      gl.uniform3f(u.ink, ...b.ink)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // The same frame again, over the agents only. Blended, it tints their marks and spares their discs.
      g.clearRect(0, 0, top.width, top.height)
      if (b.radius > 0.01) g.drawImage(canvas, 0, 0)
      const rest = b.target === 0 && b.radius < 0.004
      if (rest) {
        b.radius = b.v = 0
        g.clearRect(0, 0, top.width, top.height)
        gl.clear(gl.COLOR_BUFFER_BIT)
        frame = 0
        return
      }
      frame = requestAnimationFrame(draw)
    }
    const start = () => {
      if (frame) return
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }
    wake.current = start
    const watch = new ResizeObserver(resize)
    watch.observe(box)
    return () => {
      cancelAnimationFrame(frame)
      frame = 0
      watch.disconnect()
      wake.current = () => {}
      gl.deleteProgram(program)
    }
  }, [])

  const latest = useRef({ roughness, spread })
  useEffect(() => {
    latest.current = { roughness, spread }
  })
  useEffect(
    () => () => {
      clearTimeout(timer.current)
      clearTimeout(resume.current)
    },
    [],
  )

  const seep = useCallback(
    (agent: AgentCopyAgent | null, flood = false) => {
      const b = blot.current
      const box = root.current
      if (!box) return
      if (agent) {
        const seat = seats.current.get(agent.id)
        const next = seat ? seat.offsetLeft + seat.offsetWidth / 2 : 0
        // Another agent: the ink starts again from there.
        if (next !== b.x && !flood) b.radius = Math.min(b.radius, 0.35)
        b.x = next
        b.ink = rgb(agent.color)
      }
      b.target = !agent ? 0 : flood ? (Math.max(b.x, box.offsetWidth - b.x) / box.offsetHeight + 0.6) * 1.6 : latest.current.spread
      if (reduce) {
        b.radius = b.target
        b.v = 0
      }
      wake.current()
    },
    [reduce],
  )

  const rest = useRef<AgentCopyAgent | null>(null)
  useEffect(() => {
    rest.current = agents.find((a) => a.id === highlight) ?? null
    if (!hovered.current && !flooded.current) seep(rest.current)
    // Only when another agent is chosen, not on every new array of agents.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlight, seep])

  const enter = (agent: AgentCopyAgent) => {
    hovered.current = agent.id
    setActive(agent.id)
    if (!flooded.current) seep(agent)
  }
  const leave = (agent: AgentCopyAgent) => {
    if (hovered.current !== agent.id) return
    hovered.current = null
    setActive(null)
    if (!flooded.current) seep(rest.current)
  }

  const copy = async (agent: AgentCopyAgent) => {
    const text = agent.value ?? value
    let ok = true
    try {
      await navigator.clipboard.writeText(text)
      onCopy?.(agent, text)
    } catch {
      ok = false
    }
    flooded.current = true
    setCopied({ agent, ok })
    seep(agent, true)
    clearTimeout(timer.current)
    clearTimeout(resume.current)
    timer.current = setTimeout(() => {
      // Back to where it came from. The words change as the ink leaves them, then the next agent may start.
      seep(null)
      timer.current = setTimeout(() => setCopied(null), reduce ? 0 : 230)
      resume.current = setTimeout(() => {
        flooded.current = false
        seep(agents.find((a) => a.id === hovered.current) ?? rest.current)
      }, reduce ? 0 : 480)
    }, 1500)
  }

  const lit = copied?.agent.id ?? active ?? highlight
  const words = copied ? (copied.ok ? copiedLabel.replace("{agent}", copied.agent.name) : "Couldn't copy") : label
  const disc = size * 0.74
  const pad = (size - disc) / 2

  return (
    <div
      ref={root}
      role="group"
      aria-label={label}
      className={cn("relative isolate inline-flex items-center overflow-hidden rounded-full bg-[var(--pill)] font-medium tracking-[-.02em] whitespace-nowrap text-foreground select-none [--pill:var(--muted)]", className)}
      style={{ height: size, paddingLeft: pad, paddingRight: size * 0.46, fontSize: size * 0.37, color: textColor, ...(color && { "--pill": color }) } as CSSProperties}
    >
      <canvas ref={under} aria-hidden className="pointer-events-none absolute inset-0 -z-10 size-full" />
      <div className="relative isolate flex">
        {agents.map((agent, i) => (
          <motion.button
            key={agent.id}
            ref={(el) => {
              if (el) seats.current.set(agent.id, el)
              else seats.current.delete(agent.id)
            }}
            type="button"
            aria-label={`${label} for ${agent.name}`}
            onPointerEnter={() => enter(agent)}
            onPointerLeave={() => leave(agent)}
            onFocus={(e) => e.currentTarget.matches(":focus-visible") && enter(agent)}
            onBlur={() => leave(agent)}
            onClick={() => void copy(agent)}
            animate={{ scale: lit === agent.id ? 1.09 : 1 }}
            whileTap={{ scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 24 }}
            className="relative grid flex-none cursor-pointer place-items-center rounded-full bg-background text-foreground shadow-[0_0_0_1px_var(--border),0_1px_4px_rgb(0_0_0/.08)] outline-offset-2 outline-ring focus-visible:outline-2"
            style={{ width: disc, height: disc, marginLeft: i ? -disc * 0.27 : 0, zIndex: lit === agent.id ? agents.length + 1 : i }}
          >
            <span aria-hidden className="grid size-[46%] place-items-center [&>svg]:size-full">
              {agent.icon}
            </span>
          </motion.button>
        ))}
        {/* Clipped to the row of agents by its own box, blended so only the marks take the colour. */}
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-full mix-blend-screen dark:mix-blend-multiply" style={{ zIndex: 50 }}>
          <InkCopy canvas={over} pad={pad} size={size} />
        </div>
      </div>
      <motion.span
        layout={!reduce}
        transition={{ type: "spring", stiffness: 380, damping: 34 }}
        className="relative ml-[.55em] inline-grid h-[1.4em] items-center overflow-hidden leading-[1.4]"
      >
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span
            key={words}
            initial={{ y: reduce ? 0 : "75%", opacity: 0, filter: "blur(3px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: reduce ? 0 : "-75%", opacity: 0, filter: "blur(3px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
            className="block"
            style={{ color: copied ? copiedColor : undefined }}
          >
            {words}
          </motion.span>
        </AnimatePresence>
      </motion.span>
      <span role="status" className="sr-only">
        {copied ? words : ""}
      </span>
    </div>
  )
}

/** The pill-sized canvas, shifted so it lines up with the pill from inside the row of agents. */
function InkCopy({ canvas, pad, size }: { canvas: React.RefObject<HTMLCanvasElement | null>; pad: number; size: number }) {
  return <canvas ref={canvas} className="absolute max-w-none" style={{ left: -pad, top: -pad, height: size }} />
}
