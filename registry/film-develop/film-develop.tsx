"use client"

/* eslint-disable @next/next/no-img-element */
import { Check, ImageUp, X } from "lucide-react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { type DragEvent, useEffect, useRef, useState } from "react"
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

export type FilmDevelopProps = {
  /** Photo on the paper. Leave it out and the piece takes the file that people drop. */
  src?: string | null
  /** How far the upload is, 0 to 1. The picture comes up with it. */
  progress?: number
  name?: string
  /** For example "2.6 MB". */
  size?: string
  /** Gets the file. Report the upload with `progress`, or return a promise and call `report` yourself. */
  onFile?: (file: File, report: (progress: number) => void) => void | Promise<void>
  onRemove?: () => void
  /** Colour of the paper before the picture comes up. */
  paper?: string
  /** Largest file, in MB. */
  maxSize?: number
  title?: string
  className?: string
}

const VERTEX = "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}"
/** Dark parts come first, then the greys, and the colour last. A bath never moves evenly, so neither does this. */
const FRAGMENT = `precision highp float;
varying vec2 v;uniform sampler2D t;uniform float k,time;uniform vec2 fit;uniform vec3 paper;uniform vec2 size;
float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float cloud(vec2 q){return n(q)*.55+n(q*2.1+3.)*.3+n(q*4.3+9.)*.15;}
void main(){
  vec2 a=vec2(size.x/size.y,1.);
  float wet=cloud(v*a*2.6+vec2(time*.05,-time*.03));
  vec2 pull=(vec2(cloud(v*a*5.+time*.12),cloud(v*a*5.+7.-time*.1))-.5)*.012*(1.-k)*step(k,.999);
  vec3 c=texture2D(t,(v+pull-.5)*fit+.5).rgb;
  float l=dot(c,vec3(.3,.59,.11));
  float time1=k*1.75-(wet-.5)*.55;
  float up=smoothstep(l*.62,l*.62+.42,time1);
  float grey=mix(1.,smoothstep(0.,1.,l*1.04),up);
  vec3 silver=paper*mix(vec3(.13,.11,.12),vec3(1.),grey);
  float hue=smoothstep(.62,1.12,time1*.72+.0);
  vec3 o=mix(silver,c,hue*up);
  o=mix(o,c,smoothstep(.9,1.,k));
  float edge=smoothstep(.42,.5,wet+.18*sin(k*9.))*(1.-smoothstep(.5,.58,wet+.18*sin(k*9.)));
  o+=edge*.05*(1.-smoothstep(.55,.95,k))*step(.001,k);
  gl_FragColor=vec4(o,1.);
}`

function Bath({ src, progress, paper, alt }: { src: string; progress: number; paper: string; alt: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const goal = useRef(progress)
  const wake = useRef(() => {})
  const [plain, setPlain] = useState(false)
  useEffect(() => {
    goal.current = progress
    wake.current()
  }, [progress])
  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl", { premultipliedAlpha: false })
    if (!el || !gl) {
      const late = setTimeout(() => setPlain(true))
      return () => clearTimeout(late)
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const make = (kind: number, text: string) => {
      const s = gl.createShader(kind)!
      gl.shaderSource(s, text)
      gl.compileShader(s)
      return s
    }
    const program = gl.createProgram()!
    gl.attachShader(program, make(gl.VERTEX_SHADER, VERTEX))
    gl.attachShader(program, make(gl.FRAGMENT_SHADER, FRAGMENT))
    gl.linkProgram(program)
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.bindAttribLocation(program, 0, "p")
    gl.vertexAttribPointer(gl.getAttribLocation(program, "p"), 2, gl.FLOAT, false, 0, 0)
    const at = (name: string) => gl.getUniformLocation(program, name)
    const rgb = [1, 3, 5].map((i) => parseInt(paper.slice(i, i + 2), 16) / 255)
    let ratio = 0
    let now = goal.current >= 1 ? 1 : 0
    let frame = 0
    let last = 0
    const paint = (time: number) => {
      frame = 0
      if (!ratio) return
      const dt = last ? Math.min(0.05, (time - last) / 1000) : 0
      last = time
      const far = goal.current - now
      now = calm ? goal.current : now + far * (1 - Math.exp(-dt * 5))
      if (Math.abs(far) < 0.002) now = goal.current
      const box = el.width / el.height
      gl.viewport(0, 0, el.width, el.height)
      gl.uniform1f(at("k"), now)
      gl.uniform1f(at("time"), time / 1000)
      gl.uniform2f(at("fit"), Math.min(1, box / ratio), Math.min(1, ratio / box))
      gl.uniform3fv(at("paper"), rgb)
      gl.uniform2f(at("size"), el.width, el.height)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      // The liquid moves until the picture is fixed.
      if (now < 1 && !calm) frame = requestAnimationFrame(paint)
      else last = 0
    }
    wake.current = () => {
      frame ||= requestAnimationFrame(paint)
    }
    const fit = () => {
      const dpr = Math.min(2, devicePixelRatio || 1)
      el.width = Math.max(1, el.clientWidth * dpr)
      el.height = Math.max(1, el.clientHeight * dpr)
      wake.current()
    }
    const img = new Image()
    img.onload = () => {
      ratio = img.naturalWidth / img.naturalHeight
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img)
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v)
      wake.current()
    }
    img.onerror = () => setPlain(true)
    loadReadable(img, src)
    const observer = new ResizeObserver(fit)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      img.onload = img.onerror = null
      wake.current = () => {}
    }
  }, [src, paper])
  // Without WebGL the photo goes from pale to full with CSS.
  if (plain) return <img src={src} alt={alt} className="absolute inset-0 size-full object-cover" style={{ filter: `grayscale(${1 - progress}) contrast(${0.4 + progress * 0.6}) brightness(${1.6 - progress * 0.6})` }} />
  return <canvas ref={canvas} role="img" aria-label={alt} className="absolute inset-0 size-full" style={{ background: paper }} />
}

/** Drop a photo and it comes up like film in a bath: the shadows first, the colour last, as fast as the upload goes. */
export function FilmDevelop({ src, progress, name, size, onFile, onRemove, paper = "#f3efe6", maxSize = 10, title = "Drop a photo here", className }: FilmDevelopProps) {
  const [own, setOwn] = useState<{ src: string; name: string; size: string } | null>(null)
  const [done, setDone] = useState(0)
  const [over, setOver] = useState(false)
  const [error, setError] = useState("")
  const input = useRef<HTMLInputElement>(null)
  const job = useRef(0)
  const calm = useReducedMotion()
  const photo = src === undefined ? (own?.src ?? null) : src
  const part = Math.max(0, Math.min(1, progress ?? done))
  const label = name ?? own?.name ?? "photo"
  const ready = part >= 1

  useEffect(() => () => void (own && URL.revokeObjectURL(own.src)), [own])
  const take = async (file?: File) => {
    if (!file) return
    if (!file.type.startsWith("image/")) return setError("Only pictures can be developed.")
    if (file.size > maxSize * 1e6) return setError(`This file is over ${maxSize} MB.`)
    const mine = ++job.current
    setError("")
    setDone(0)
    setOwn({ src: URL.createObjectURL(file), name: file.name, size: `${(file.size / 1e6).toFixed(1)} MB` })
    const report = (n: number) => mine === job.current && setDone(n)
    if (onFile) await onFile(file, report)
    else for (let i = 1; i <= 24; i++) await new Promise((ok) => setTimeout(ok, 90)).then(() => report(i / 24))
  }
  const drop = (e: DragEvent) => {
    e.preventDefault()
    setOver(false)
    void take(e.dataTransfer.files[0])
  }
  return (
    <div className={cn("w-full text-foreground", className)}>
      <div onDragOver={(e) => (e.preventDefault(), setOver(true))} onDragLeave={() => setOver(false)} onDrop={drop} className="relative aspect-[3/2] w-full overflow-hidden rounded-2xl bg-muted">
        <button type="button" inert={!!photo} onClick={() => input.current?.click()} className="absolute inset-0 grid size-full cursor-pointer place-content-center justify-items-center gap-1 rounded-2xl text-[15px] font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
          <motion.span animate={{ y: over ? -6 : 0, scale: over ? 1.12 : 1 }} transition={{ type: "spring", bounce: 0.5, duration: 0.4 }}><ImageUp className="mb-1.5 size-6" strokeWidth={1.7} /></motion.span>
          {over ? "Let go to develop" : title}
          <span className={cn("text-[13px] font-normal text-muted-foreground", error && "text-destructive")} role={error ? "alert" : undefined}>{error || `or choose a file, up to ${maxSize} MB`}</span>
          <span aria-hidden className={cn("pointer-events-none absolute inset-0 rounded-2xl border border-dashed border-foreground/25 transition-colors", over && "border-foreground")} />
        </button>
        <AnimatePresence>
          {photo && (
            <motion.div key={photo} initial={{ opacity: 0, scale: calm ? 1 : 1.03 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: calm ? 1 : 0.96, filter: "blur(8px)" }} transition={{ duration: 0.3 }} className="absolute inset-0 overflow-hidden rounded-2xl">
              <Bath src={photo} progress={part} paper={paper} alt={label} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ""))} />

      <div className="mt-3 h-11">
        <AnimatePresence initial={false}>
          {photo && (
            <motion.div initial={{ opacity: 0, y: calm ? 0 : -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="flex h-11 items-center gap-3">
              <img src={photo} alt="" className="size-10 rounded-lg object-cover" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[14px] font-medium">{label}</span>
                <span className="relative mt-1.5 block h-1 overflow-hidden rounded-full bg-muted" role="progressbar" aria-label={`Upload of ${label}`} aria-valuenow={Math.round(part * 100)}>
                  <span className="absolute inset-0 origin-left rounded-full bg-foreground transition-transform duration-200 ease-linear" style={{ transform: `scaleX(${part})` }} />
                </span>
              </span>
              <span className="flex w-24 items-center justify-end gap-1 text-[13px] text-muted-foreground tabular-nums">
                {ready ? <><motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5, duration: 0.4 }}><Check className="size-4 text-foreground" strokeWidth={2.6} /></motion.span>{size ?? own?.size ?? "Done"}</> : `${Math.round(part * 100)}%`}
              </span>
              <button type="button" aria-label="Remove photo" onClick={() => (job.current++, setOwn(null), setDone(0), onRemove?.())} className="grid size-8 cursor-pointer place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"><X className="size-4" /></button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
