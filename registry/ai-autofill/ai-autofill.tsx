"use client"

// Rebuilt from the AI autofill glow by Noe (https://x.com/noechague/status/2131826425632014566). Only the video was used.
import { useCallback, useEffect, useId, useRef, useState, type ComponentType, type CSSProperties, type ReactNode, type RefObject } from "react"
import { ChevronDown, RotateCcw, Sparkles, X } from "lucide-react"
import { useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

export type AutofillField = {
  id: string
  label: string
  kind?: "text" | "area" | "tags" | "select"
  placeholder?: string
  /** Choices of a select. */
  options?: string[]
}
export type AutofillValues = Record<string, string | string[]>

/** What a transition between two views needs, such as Copia's Distortion Wave. */
export type AutofillWave = ComponentType<{
  view: string
  next?: string
  source?: RefObject<Element | null>
  onFinish?: (view: string) => void
  className?: string
  children: (view: string) => ReactNode
}>

export type AiAutofillProps = {
  /** What the form is about: a photo, a file, a preview. It comes up with the light. */
  media: ReactNode
  fields: AutofillField[]
  /** Asks your model. The form waits in grey until it answers. */
  suggest: () => Promise<AutofillValues> | AutofillValues
  /** Starts by itself instead of waiting for the button. */
  auto?: boolean
  onSave?: (values: AutofillValues) => void
  labels?: Partial<typeof LABELS>
  /** Fills the form with your own transition instead of the light. Distortion Wave fits as it is. */
  wave?: AutofillWave | false
  /** How long the light takes to cross, in ms. */
  duration?: number
  /** Height of the light, in heights of the form. */
  spread?: number
  /** The five colours of the light, from its front to its end. */
  color1?: string
  color2?: string
  color3?: string
  color4?: string
  color5?: string
  className?: string
}

const LABELS = { fill: "Fill with AI", thinking: "Looking at it", save: "Save", saved: "Saved", suggested: "AI suggested", restore: "Restore", addTag: "Add tag", failed: "That did not work. Try again" }

const VERTEX = "attribute vec2 p;varying vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0.,1.);}"
const FRAGMENT = `precision highp float;varying vec2 uv;
uniform float time,front,spread,power;uniform vec3 c[5];
void main(){
  float x=uv.x;
  float lead=front+sin(x*2.7+time*.9)*.06+sin(x*5.3-time*1.4)*.025+(x-.5)*.12;
  float k=(lead-uv.y)/spread;
  float s=clamp(k,0.,1.)*4.+sin(x*3.4+time*.7)*.35;
  vec3 col=mix(c[0],c[1],smoothstep(0.,1.,s));
  col=mix(col,c[2],smoothstep(1.,2.,s));
  col=mix(col,c[3],smoothstep(2.,3.,s));
  col=mix(col,c[4],smoothstep(3.,4.,s));
  float a=smoothstep(-.22,.2,k)*(1.-smoothstep(.45,1.12,k))*power;
  gl_FragColor=vec4(col*a,a);
}`

function rgb(color: string) {
  const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!
  g.fillStyle = color
  g.fillRect(0, 0, 1, 1)
  return Array.from(g.getImageData(0, 0, 1, 1).data.slice(0, 3), (v) => v / 255)
}

/**
 * A form that fills itself. It waits in grey while the model looks, then a rainbow washes up over it
 * and leaves every field written. Each one keeps its mark until you change it.
 */
export function AiAutofill({
  media,
  fields,
  suggest,
  auto = false,
  onSave,
  labels,
  wave: Wave = false,
  duration = 1500,
  spread = 0.8,
  color1 = "#d24bff",
  color2 = "#ff4f7b",
  color3 = "#ffe95c",
  color4 = "#7dff9a",
  color5 = "#54f0ff",
  className,
}: AiAutofillProps) {
  const words = { ...LABELS, ...labels }
  const id = useId()
  const reduce = useReducedMotion()
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [phase, setPhase] = useState<"empty" | "thinking" | "sweeping" | "filled" | "failed" | "saved">("empty")
  const [suggested, setSuggested] = useState<AutofillValues>({})
  const [values, setValues] = useState<AutofillValues>({})
  /** Parts the light has passed. */
  const [lit, setLit] = useState<Set<string>>(new Set())
  const [tag, setTag] = useState("")
  const run = useRef(0)
  const colors = useRef<string[]>([])
  useEffect(() => {
    colors.current = [color1, color2, color3, color4, color5]
  }, [color1, color2, color3, color4, color5])

  /** Draws the light at one height. */
  const paint = useRef<(front: number, power: number, time: number) => void>(() => {})
  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: true })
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
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0)
    const at = (name: string) => gl.getUniformLocation(program, name)
    const u = { time: at("time"), front: at("front"), spread: at("spread"), power: at("power"), c: at("c") }
    paint.current = (front, power, time) => {
      gl.uniform1f(u.front, front)
      gl.uniform1f(u.spread, spread)
      gl.uniform1f(u.power, power)
      gl.uniform1f(u.time, time)
      gl.uniform3fv(u.c, colors.current.flatMap(rgb))
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    return () => {
      paint.current = () => {}
      gl.deleteProgram(program)
    }
  }, [spread])

  const waved = !!Wave
  const fill = useCallback(async () => {
    const mine = ++run.current
    const el = root.current!
    setPhase("thinking")
    setLit(new Set())
    const begin = performance.now()
    let answer: AutofillValues | undefined
    let failed = false
    Promise.resolve()
      .then(suggest)
      .then((v) => (answer = v), () => (failed = true))
    let front = -0.12
    let sweep = 0
    let passed = new Set<string>()
    const frame = (now: number) => {
      if (mine !== run.current) return
      const time = (now - begin) / 1000
      if (failed) {
        paint.current(-2, 0, time)
        setPhase("failed")
        return
      }
      if (!answer) {
        // The light waits under the edge, breathing
        front = -0.12 + 0.2 * Math.min(1, time * 1.5) + Math.sin(time * 2.4) * 0.03
        if (!reduce) paint.current(front, 0.8, time)
        requestAnimationFrame(frame)
        return
      }
      if (!sweep) {
        sweep = now
        setSuggested(answer)
        setValues(answer)
        setPhase("sweeping")
        if (waved) {
          // The other view is written at once, and the wave carries it in
          setLit(new Set(Object.keys(answer)))
          return
        }
      }
      const t = reduce ? 1 : Math.min(1, (now - sweep) / duration)
      const at = front + (1.2 + spread - front) * (t * t * (3 - 2 * t))
      if (!reduce) paint.current(at, 1, time)
      const line = at - spread * 0.3
      const box = el.getBoundingClientRect()
      el.style.setProperty("--line", `${((1 - line) * box.height).toFixed(1)}px`)
      const now_ = new Set(passed)
      for (const part of el.querySelectorAll<HTMLElement>("[data-lit]")) {
        const r = part.getBoundingClientRect()
        if (t >= 1 || 1 - (r.top + r.height * 0.6 - box.top) / box.height < line) now_.add(part.dataset.lit!)
      }
      if (now_.size !== passed.size) setLit((passed = now_))
      if (t < 1) requestAnimationFrame(frame)
      else {
        paint.current(-2, 0, time)
        setPhase("filled")
      }
    }
    requestAnimationFrame(frame)
  }, [suggest, duration, spread, reduce, waved])

  useEffect(() => {
    const el = root.current!
    const c = canvas.current
    if (!c) return
    // The light is soft, so a third of the pixels is plenty.
    const watch = new ResizeObserver(() => {
      c.width = Math.max(1, Math.round(el.offsetWidth / 3))
      c.height = Math.max(1, Math.round(el.offsetHeight / 3))
      c.getContext("webgl")?.viewport(0, 0, c.width, c.height)
    })
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  useEffect(() => {
    const token = run
    if (auto) void fill()
    return () => {
      token.current++
    }
  }, [auto, fill])

  const waiting = phase === "thinking" || phase === "sweeping"
  const change = (field: string, value: string | string[]) => setValues((v) => ({ ...v, [field]: value }))
  const box = "w-full rounded-[.65em] bg-foreground/6 px-[.8em] text-foreground outline-ring transition-colors placeholder:text-muted-foreground/70 focus-visible:outline-2"

  /** The form as it stands. With a wave there are two: "asking" stays grey while "written" comes in. */
  const form = (view?: string) => {
    const asking = view === "asking"
    const grey = asking && waiting
    const thinking = asking ? waiting : phase === "thinking" && !view
    const mine = view === "written" ? `${id}-written` : id
    return (
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (phase === "filled" || (phase === "sweeping" && view === "written")) {
            setPhase("saved")
            onSave?.(values)
          } else if (!waiting) void fill()
        }}
        className="mx-auto flex h-full w-full max-w-[1080px] items-center justify-center gap-[clamp(20px,5cqw,72px)] p-[clamp(16px,4cqw,48px)] text-[length:clamp(11px,min(1.5cqw,2.3cqh),16px)] [@container(width<440px)]:flex-col [@container(width<440px)]:gap-5 [@container(width<440px)]:text-[13px]"
      >
        <div className="relative min-h-0 flex-[1.2] self-stretch overflow-hidden rounded-[1.4em] bg-foreground/6 [@container(width<440px)]:flex-1">
          <div
            className={cn("absolute inset-0 [&>img]:size-full [&>img]:object-cover", thinking && "invisible")}
            style={phase === "sweeping" && !view ? { maskImage: "linear-gradient(transparent calc(var(--line,100cqh) - 14cqh), black calc(var(--line,100cqh) + 6cqh))" } : (phase === "empty" || phase === "failed") && !thinking ? { opacity: 0.9, filter: "saturate(.9)" } : undefined}
          >
            {media}
          </div>
          {thinking && <div className="absolute inset-0 animate-pulse bg-foreground/6" />}
        </div>
        <div className="flex w-full max-w-[24em] flex-1 flex-col gap-[1em]">
          {fields.map((f) => {
            const written = view ? !grey : lit.has(f.id) || !waiting
            const value = values[f.id] ?? (f.kind === "tags" ? [] : "")
            const has = !asking && suggested[f.id] !== undefined && lit.has(f.id)
            const same = JSON.stringify(value) === JSON.stringify(suggested[f.id])
            return (
              <div key={f.id} data-lit={f.id} className="grid gap-[.45em]">
                <div className="flex h-[1.3em] items-center justify-between font-medium">
                  <label htmlFor={f.kind === "tags" ? undefined : `${mine}-${f.id}`}>{f.label}</label>
                  {has &&
                    (same ? (
                      <span className="flex items-center gap-[.35em] text-[.86em] text-[var(--c1)] [animation:ai-autofill-in_.4s_ease-out_both]">
                        <Sparkles className="size-[1.05em]" aria-hidden />
                        <span className="bg-[linear-gradient(90deg,var(--c1),var(--c2))] bg-clip-text text-transparent">{words.suggested}</span>
                      </span>
                    ) : (
                      <button type="button" onClick={() => change(f.id, suggested[f.id])} className="flex cursor-pointer items-center gap-[.35em] rounded text-[.86em] text-muted-foreground outline-ring hover:text-foreground focus-visible:outline-2">
                        <RotateCcw className="size-[1em]" aria-hidden />
                        {words.restore}
                      </button>
                    ))}
                </div>
                <div className="relative">
                  <div inert={!written} className={cn("transition-[opacity,filter] duration-500 motion-reduce:transition-none", !written && "opacity-0 blur-[5px] duration-0")}>
                    {f.kind === "area" ? (
                      <textarea id={`${mine}-${f.id}`} rows={3} value={value as string} placeholder={f.placeholder} onChange={(e) => change(f.id, e.target.value)} className={cn(box, "block resize-none py-[.6em] leading-[1.4]")} />
                    ) : f.kind === "select" ? (
                      <div className="relative">
                        <select id={`${mine}-${f.id}`} value={value as string} onChange={(e) => change(f.id, e.target.value)} className={cn(box, "h-[2.5em] cursor-pointer appearance-none")}>
                          <option value="" disabled>
                            {f.placeholder}
                          </option>
                          {f.options?.map((o) => (
                            <option key={o} className="bg-background text-foreground">
                              {o}
                            </option>
                          ))}
                        </select>
                        <ChevronDown className="pointer-events-none absolute top-1/2 right-[.7em] size-[1.1em] -translate-y-1/2 text-muted-foreground" aria-hidden />
                      </div>
                    ) : f.kind === "tags" ? (
                      <div className="flex min-h-[2.1em] flex-wrap items-center gap-[.4em]">
                        {(value as string[]).map((t) => (
                          <span key={t} className="flex h-[2.1em] items-center gap-[.35em] rounded-full bg-foreground/8 pr-[.4em] pl-[.85em]">
                            {t}
                            <button type="button" aria-label={`Remove ${t}`} onClick={() => change(f.id, (value as string[]).filter((o) => o !== t))} className="grid size-[1.35em] cursor-pointer place-items-center rounded-full text-muted-foreground outline-ring hover:bg-foreground/10 hover:text-foreground focus-visible:outline-2">
                              <X className="size-[.9em]" aria-hidden />
                            </button>
                          </span>
                        ))}
                        <input
                          aria-label={`${f.label}: ${words.addTag}`}
                          value={tag}
                          placeholder={words.addTag}
                          onChange={(e) => setTag(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== "Enter") return
                            e.preventDefault()
                            const t = tag.trim()
                            if (t && !(value as string[]).includes(t)) change(f.id, [...(value as string[]), t])
                            setTag("")
                          }}
                          className="h-[2.1em] w-[5.2em] rounded-full bg-foreground/4 px-[.7em] outline-ring placeholder:text-muted-foreground focus-visible:outline-2"
                        />
                      </div>
                    ) : (
                      <input id={`${mine}-${f.id}`} value={value as string} placeholder={f.placeholder} onChange={(e) => change(f.id, e.target.value)} className={cn(box, "h-[2.5em]")} />
                    )}
                  </div>
                  {!written && (
                    <div aria-hidden className={cn("absolute inset-0 flex animate-pulse gap-[.4em] motion-reduce:animate-none", f.kind === "tags" ? "flex-wrap" : "flex-col justify-center gap-[.55em] rounded-[.65em] bg-foreground/6 px-[.8em]")}>
                      {(f.kind === "tags" ? [5, 4, 5.5] : f.kind === "area" ? [100, 94, 62] : [58]).map((w, i) => (
                        <span key={i} className={cn("rounded-full bg-foreground/12", f.kind === "tags" ? "h-[2.1em]" : "h-[.7em]")} style={{ width: f.kind === "tags" ? `${w}em` : `${w}%` }} />
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
          <button
            ref={view === "written" ? undefined : button}
            type="submit"
            disabled={waiting && view !== "written"}
            className="relative mt-[.4em] flex h-[2.7em] cursor-pointer items-center justify-center gap-[.5em] rounded-full bg-foreground font-medium text-background outline-offset-2 outline-ring transition-[opacity,scale] focus-visible:outline-2 active:scale-[.98] disabled:cursor-default disabled:opacity-45"
          >
            {(phase === "empty" || phase === "failed") && <Sparkles className="size-[1.1em]" aria-hidden />}
            {waiting && view !== "written" ? words.thinking : phase === "filled" || (waiting && view === "written") ? words.save : phase === "saved" ? words.saved : words.fill}
          </button>
          <span role="status" className={cn("text-center text-[.9em] text-muted-foreground", phase !== "failed" && "sr-only")}>
            {phase === "failed" ? words.failed : phase === "filled" ? words.suggested : ""}
          </span>
        </div>
      </form>
    )
  }

  return (
    <div ref={root} className={cn("relative isolate w-full overflow-hidden text-foreground [container-type:size]", className)} style={{ "--c1": color1, "--c2": color2, "--c5": color5 } as CSSProperties}>
      {Wave ? (
        <Wave view={phase === "sweeping" || phase === "filled" || phase === "saved" ? "written" : "asking"} next="written" source={button} onFinish={(view) => view === "written" && setPhase((p) => (p === "sweeping" ? "filled" : p))} className="size-full">
          {(view) => <div className="size-full bg-background">{form(view)}</div>}
        </Wave>
      ) : (
        <>
          {form()}
          <canvas ref={canvas} aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-85 dark:opacity-75" />
        </>
      )}
      <style>{"@keyframes ai-autofill-in{from{opacity:0;filter:blur(4px)}}"}</style>
    </div>
  )
}
