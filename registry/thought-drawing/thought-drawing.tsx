"use client"

// Rebuilt from visual agent thinking by Shridhar Athinarayanan (https://x.com/shridharathi/status/2113255894423158914). Only the video was used.
import { useEffect, useRef, useState, type CSSProperties } from "react"
import { AnimatePresence, motion, useReducedMotion } from "motion/react"
import { cn } from "@/lib/utils"

const SHAPES = ["search", "cube", "puzzle", "arm", "gift", "mail", "chart", "check"] as const
export type ThoughtShape = (typeof SHAPES)[number]

export type ThoughtStep = {
  text: string
  /** What is drawn for it. */
  shape: ThoughtShape
}

export type ThoughtDrawingProps = {
  /** The thoughts so far. Add one and the drawing turns into it. */
  steps: ThoughtStep[]
  /** Everything is thought through. The clock stops. */
  done?: boolean
  label?: string
  doneLabel?: string
  /** Size of a dot and the space around it, in px. */
  dot?: number
  /** Time one drawing takes to become the next, in ms. */
  morph?: number
  /** Loose dots that float around. */
  dust?: number
  /** Turns by itself. Dragging always turns it. */
  turn?: number
  /** The dots. The text colour when left out. */
  color?: string
  className?: string
}

const VERTEX = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}"

// One low picture, a pixel per dot: how dark the dot is, and whether something is there.
const FRAGMENT = `precision highp float;
uniform vec2 size;uniform float time,mixed,yaw,pitch;uniform int from,to;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
float box(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
float rod(vec3 p,vec3 a,vec3 b,float r){vec3 k=b-a;p-=a;return length(p-k*clamp(dot(p,k)/dot(k,k),0.,1.))-r;}
float ring(vec3 p,float a,float b){return length(vec2(length(p.xy)-a,p.z))-b;}
float disc(vec3 p,float r,float h){vec2 d=vec2(length(p.xy)-r,abs(p.z)-h);return min(max(d.x,d.y),0.)+length(max(d,0.));}
vec2 add(vec2 a,vec2 b){return a.x<b.x?a:b;}
vec2 shape(vec3 p,int k){
 if(k==0){vec3 q=p-vec3(-.22,.22,0.);return vec2(min(ring(q,.55,.13),rod(q,vec3(.5,-.5,0.),vec3(1.02,-1.02,0.),.12)),.2);}
 if(k==1){float s=fract(time*.28);float a=smoothstep(.45,.85,s)*1.5708;if(p.y>.27)p.xz=rot(a)*p.xz;
  vec3 c=clamp(floor(p/.54+.5),-1.,1.);return vec2(box(p-c*.54,vec3(.255),.05),.42);}
 if(k==2){float d=box(p,vec3(.58,.58,.24),.05);
  d=min(d,disc(p-vec3(.74,0.,0.),.21,.23));d=min(d,disc(p-vec3(0.,.74,0.),.21,.23));
  d=max(d,-disc(p-vec3(-.46,0.,0.),.2,.5));d=max(d,-disc(p-vec3(0.,-.46,0.),.2,.5));return vec2(d,.35);}
 if(k==3){float w=sin(time*1.3);vec3 a=vec3(-.18,-.72,0.),b=a+vec3(-.38+.16*w,.72,0.),c=b+vec3(.62+.1*w,.42-.22*w,0.),e=c+vec3(.34,-.12-.1*w,0.);
  float g=.1+.05*sin(time*2.6);float d=min(box(p-vec3(-.12,-.88,0.),vec3(.52,.1,.34),.04),disc(p-a,.2,.17));
  d=min(d,rod(p,a,b,.12));d=min(d,disc(p-b,.18,.19));d=min(d,rod(p,b,c,.11));d=min(d,disc(p-c,.15,.16));d=min(d,rod(p,c,e,.07));
  d=min(d,rod(p,e+vec3(0.,g,0.),e+vec3(.26,g*.7,0.),.05));d=min(d,rod(p,e-vec3(0.,g,0.),e+vec3(.26,-g*.7,0.),.05));d=min(d,rod(p,e-vec3(0.,g,0.),e+vec3(0.,g,0.),.05));return vec2(d,.3);}
 if(k==4){vec2 r=vec2(min(box(p-vec3(0.,-.32,0.),vec3(.66,.52,.66),.03),box(p-vec3(0.,.3,0.),vec3(.75,.15,.75),.03)),.5);
  float b=min(box(p-vec3(0.,-.18,0.),vec3(.13,.68,.69),.02),box(p-vec3(0.,-.18,0.),vec3(.69,.68,.13),.02));
  b=min(b,min(box(p-vec3(0.,.3,0.),vec3(.13,.175,.785),.02),box(p-vec3(0.,.3,0.),vec3(.785,.175,.13),.02)));
  vec3 q=p-vec3(0.,.66,0.);q.x=abs(q.x)-.27;q.xy=rot(.45)*q.xy;q.y*=1.35;b=min(b,ring(q,.21,.075)*.8);return add(r,vec2(b,-.1));}
 if(k==5){vec2 r=vec2(box(p,vec3(.95,.62,.12),.05),.12);vec3 q=p-vec3(0.,0.,.13);q.x=abs(q.x);
  float l=min(rod(q,vec3(0.,-.08,0.),vec3(.88,.55,0.),.035),rod(q,vec3(.3,.06,0.),vec3(.88,-.55,0.),.025));return add(r,vec2(l,.75));}
 if(k==6){float g=.08*sin(time*1.6);float d=box(p-vec3(-.6,-.5+g*.5,0.),vec3(.22,.4+g*.5,.22),.03);d=min(d,box(p-vec3(0.,-.25-g*.5,0.),vec3(.22,.65-g*.5,.22),.03));
  d=min(d,box(p-vec3(.6,0.+g*.5,0.),vec3(.22,.9+g*.5,.22),.03));return vec2(d,.4);}
 return vec2(min(rod(p,vec3(-.72,-.02,0.),vec3(-.2,-.55,0.),.17),rod(p,vec3(-.2,-.55,0.),vec3(.8,.58,0.),.17)),.35);
}
vec2 map(vec3 p){vec2 a,b;for(int j=0;j<2;j++){if(j==1&&mixed<=0.)return a;b=shape(p,j==0?from:to);if(j==0)a=b;}
 float bump=sin(p.x*9.)*sin(p.y*9.+1.)*sin(p.z*9.+2.)*.09*mixed*(1.-mixed)*4.;return vec2(mix(a.x,b.x,mixed)+bump,mix(a.y,b.y,mixed));}
void main(){
 vec2 uv=(gl_FragCoord.xy*2.-size)/min(size.x,size.y);
 vec3 o=vec3(0.,0.,5.),d=normalize(vec3(uv*.325,-1.));
 o.yz=rot(pitch)*o.yz;d.yz=rot(pitch)*d.yz;vec3 wo=o,wd=d;o.xz=rot(yaw)*o.xz;d.xz=rot(yaw)*d.xz;
 // The march and the four looks around the hit share one call of map, or the compiler copies every shape five times.
 float t=3.2,tone=0.;int hit=0;vec3 n=vec3(0.),k=vec3(0.);
 for(int i=0;i<64;i++){
  if(hit==1)k=vec3(1.,-1.,-1.);if(hit==2)k=vec3(-1.,-1.,1.);if(hit==3)k=vec3(-1.,1.,-1.);if(hit==4)k=vec3(1.);
  vec2 m=map(o+d*t+k*.01);
  if(hit>0){n+=k*m.x;hit++;if(hit>4)break;}
  else if(m.x<.006||i==59&&m.x<.05){hit=1;tone=m.y;}
  else{t+=m.x*.76;if(t>7.)break;}}
 if(hit>4){
  n=normalize(n);n.xz=rot(-yaw)*n.xz;
  float l=clamp(dot(n,normalize(vec3(-.5,.85,.12))),0.,1.);
  gl_FragColor=vec4(clamp(.68-l*.78+tone*.6,.09,.97),1.,0.,1.);return;}
 float f=(-1.22-wo.y)/wd.y;float s=0.;if(f>0.){vec3 q=wo+wd*f;s=exp(-dot(q.xz*vec2(1.,1.7),q.xz*vec2(1.,1.7))*1.9)*.4;}
 gl_FragColor=vec4(s,0.,0.,1.);
}`

const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]

/** A cheap fixed random number for a dot. */
const noise = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453
  return s - Math.floor(s)
}

type Look = Required<Pick<ThoughtDrawingProps, "dot" | "morph" | "dust" | "turn">> & { shape: ThoughtShape }

function Drawing({ color, ...look }: Look & { color?: string }) {
  const reduce = useReducedMotion()
  const canvas = useRef<HTMLCanvasElement>(null)
  const now = useRef(look)
  useEffect(() => {
    now.current = look
  })

  useEffect(() => {
    const el = canvas.current
    const ctx = el?.getContext("2d")
    if (!el || !ctx) return
    const small = document.createElement("canvas")
    const gl = small.getContext("webgl", { antialias: false, preserveDrawingBuffer: true })
    if (!gl) return
    const program = gl.createProgram()
    for (const [type, code] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    // Asking for the result too early would block the page, so let the driver finish on its own.
    const parallel = gl.getExtension("KHR_parallel_shader_compile")
    let ready = false
    let place: Record<string, WebGLUniformLocation | null> = {}
    const prepare = () => {
      if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return false
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false
      gl.useProgram(program)
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
      const p = gl.getAttribLocation(program, "p")
      gl.enableVertexAttribArray(p)
      gl.vertexAttribPointer(p, 2, gl.FLOAT, false, 0, 0)
      place = Object.fromEntries(["size", "time", "mixed", "yaw", "pitch", "from", "to"].map((n) => [n, gl.getUniformLocation(program, n)]))
      return true
    }

    let cols = 0
    let rows = 0
    let cell = 0
    let pixels = new Uint8Array(0)
    let from = now.current.shape
    let to = from
    let mixed = 1
    let born = 0
    let clock = 0
    let last = 0
    let frame = 0
    let yaw = -0.7
    let spin = 0
    const pitch = 0.42
    let lift = 0
    let hand: { id: number; x: number; y: number } | null = null

    const draw = (at: number) => {
      frame = requestAnimationFrame(draw)
      const dt = Math.min(0.05, (at - (last || at)) / 1000)
      last = at
      ready ||= prepare()
      const s = now.current
      clock += reduce ? 0 : dt
      if (ready) born = Math.min(1, born + (reduce ? 1 : dt / 0.9))

      // A new thought waits until the last change is over, so shapes never jump.
      if (s.shape !== to && mixed >= 1) {
        from = to
        to = s.shape
        mixed = reduce ? 1 : 0
      }
      mixed = Math.min(1, mixed + (dt * 1000) / s.morph)
      const m = mixed < 0.5 ? 4 * mixed ** 3 : 1 - (-2 * mixed + 2) ** 3 / 2

      if (!hand) {
        spin *= Math.exp(-dt * 2.6)
        lift += (0 - lift) * Math.min(1, dt * 3)
      }
      yaw += spin * dt
      const sway = Math.sin(clock * 0.55 * s.turn) * 0.26 * Math.min(1, s.turn)

      const width = Math.max(8, Math.floor(el.offsetWidth / s.dot))
      const height = Math.max(8, Math.floor(el.offsetHeight / s.dot))
      const scale = Math.min(3, devicePixelRatio || 1)
      if (width !== cols || height !== rows || cell !== s.dot) {
        cols = small.width = width
        rows = small.height = height
        cell = s.dot
        pixels = new Uint8Array(cols * rows * 4)
        el.width = el.offsetWidth * scale
        el.height = el.offsetHeight * scale
        gl.viewport(0, 0, cols, rows)
      }
      if (ready) {
        gl.uniform2f(place.size, cols, rows)
        gl.uniform1f(place.time, clock)
        gl.uniform1f(place.mixed, m >= 1 ? 0 : m)
        gl.uniform1f(place.yaw, yaw + sway)
        gl.uniform1f(place.pitch, pitch + lift)
        gl.uniform1i(place.from, SHAPES.indexOf(m >= 1 ? to : from))
        gl.uniform1i(place.to, SHAPES.indexOf(to))
        gl.drawArrays(gl.TRIANGLES, 0, 3)
        gl.readPixels(0, 0, cols, rows, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      }

      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.clearRect(0, 0, el.offsetWidth, el.offsetHeight)
      const style = getComputedStyle(el)
      ctx.fillStyle = style.color
      const dark = style.getPropertyValue("--dark").trim() === "1"
      const mark = Math.max(1, cell * 0.72)
      // Dots fly apart in the middle of a change, and come from everywhere at the start.
      const loose = Math.sin(Math.PI * mixed) * 7 * (mixed < 1 ? 1 : 0)
      const far = (1 - born) ** 2 * cols * 0.7
      ctx.beginPath()
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = ((rows - 1 - y) * cols + x) * 4
          let shade = pixels[i] / 255
          if (!shade) continue
          if (dark && pixels[i + 1]) shade = 1.06 - shade * 0.92
          if (shade * 64 <= BAYER[(y % 8) * 8 + (x % 8)] + 0.5) continue
          const h = noise(x * 57 + y * 131)
          let px = x
          let py = y
          if (loose && h > 0.7) {
            px += (noise(h * 91) - 0.5) * loose * 2
            py += (noise(h * 47) - 0.5) * loose * 2
          }
          if (far) {
            px += (noise(h * 13) - 0.5) * far * 2
            py += (noise(h * 29) - 0.5) * far * 2
          }
          ctx.rect(Math.round(px) * cell, Math.round(py) * cell, mark, mark)
        }
      }
      for (let i = 0; i < s.dust; i++) {
        const angle = noise(i) * 6.283 + clock * (0.05 + noise(i + 400) * 0.08) * (i % 2 ? 1 : -1)
        const away = (0.55 + noise(i + 90) * 0.62) * (1 + (1 - born) * 0.6)
        const x = cols / 2 + (Math.cos(angle) * away * Math.min(cols, rows)) / 2
        const y = rows / 2 + (Math.sin(angle) * away * Math.min(cols, rows)) / 2 + Math.sin(clock + i) * 0.8
        if (Math.sin(clock * 1.7 + i * 2.4) > -0.6) ctx.rect(Math.round(x) * cell, Math.round(y) * cell, mark, mark)
      }
      ctx.fill()
    }

    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      last = 0
      if (entry.isIntersecting) frame = requestAnimationFrame(draw)
    })
    seen.observe(el)

    const press = (e: PointerEvent) => {
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY }
      spin = 0
      el.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      if (hand?.id !== e.pointerId) return
      const step = -(e.clientX - hand.x) * 0.011
      yaw += step
      spin = spin * 0.5 + step * 30
      lift = Math.max(-0.5, Math.min(0.7, lift + (e.clientY - hand.y) * 0.008))
      hand = { id: e.pointerId, x: e.clientX, y: e.clientY }
    }
    const drop = () => (hand = null)
    el.addEventListener("pointerdown", press)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", drop)
    el.addEventListener("pointercancel", drop)
    return () => {
      cancelAnimationFrame(frame)
      seen.disconnect()
      el.removeEventListener("pointerdown", press)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", drop)
      el.removeEventListener("pointercancel", drop)
      gl.getExtension("WEBGL_lose_context")?.loseContext()
    }
  }, [reduce])

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full cursor-grab touch-pan-y [--dark:0] active:cursor-grabbing dark:[--dark:1]" style={{ color } as CSSProperties} />
}

/** Nine squares that light up in a slow round while it thinks. */
function Beat({ still }: { still: boolean }) {
  return (
    <span aria-hidden className="grid size-[.9em] shrink-0 grid-cols-3 gap-[.09em]">
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span
          key={i}
          className="rounded-[.06em] bg-current"
          initial={{ opacity: 0.9 }}
          animate={still ? { opacity: 0.9 } : { opacity: [0.2, 0.95, 0.2] }}
          transition={still ? { duration: 0.3 } : { duration: 1.3, repeat: Infinity, delay: ((i % 3) + Math.floor(i / 3)) * 0.14 }}
        />
      ))}
    </span>
  )
}

/**
 * An agent that thinks in pictures. Every new line turns one drawing made of dots into the next. Drag the
 * drawing to look at it from the side, or point at an earlier line to see its picture again.
 */
export function ThoughtDrawing({
  steps,
  done = false,
  label = "Thinking",
  doneLabel = "Thought",
  dot = 3,
  morph = 900,
  dust = 130,
  turn = 1,
  color,
  className,
}: ThoughtDrawingProps) {
  const reduce = useReducedMotion()
  const [back, setBack] = useState<number | null>(null)
  const [tenths, setTenths] = useState(0)
  const at = back !== null && back < steps.length ? back : steps.length - 1
  useEffect(() => {
    if (done) return
    const start = performance.now()
    const timer = setInterval(() => setTenths(Math.floor((performance.now() - start) / 100)), 100)
    return () => clearInterval(timer)
  }, [done])

  return (
    <div className={cn("flex size-full items-center gap-[1.5em] text-[14px] text-foreground max-[480px]:flex-col max-[480px]:items-stretch", className)}>
      <div className="relative min-h-0 min-w-0 flex-[1.25] self-stretch">
        <Drawing shape={steps[at]?.shape ?? "search"} dot={dot} morph={morph} dust={dust} turn={turn} color={color} />
      </div>
      <div className="min-h-[11.5em] min-w-0 flex-1">
        <p className="flex items-center gap-[.6em] font-medium">
          <Beat still={done || !!reduce} />
          {done ? doneLabel : label}
          <span className="font-normal text-muted-foreground tabular-nums">{(tenths / 10).toFixed(1)}s</span>
        </p>
        <ol className="mt-[.6em]" onPointerLeave={() => setBack(null)}>
          <AnimatePresence initial={false}>
            {steps.map((step, i) => (
              <motion.li key={i} initial={{ opacity: 0, height: 0, filter: "blur(5px)" }} animate={{ opacity: 1, height: "auto", filter: "blur(0px)" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: reduce ? 0 : 0.35, ease: [0.22, 1, 0.36, 1] }}>
                <button
                  type="button"
                  aria-current={i === at ? "step" : undefined}
                  onPointerEnter={(e) => e.pointerType === "mouse" && setBack(i)}
                  onFocus={(e) => e.currentTarget.matches(":focus-visible") && setBack(i)}
                  onBlur={() => setBack(null)}
                  onClick={() => setBack(i)}
                  className={cn("w-full cursor-pointer rounded-[.4em] py-[.24em] text-left leading-[1.45] transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-ring", i === at ? "text-foreground" : "text-muted-foreground hover:text-foreground")}
                >
                  {step.text}
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
        <span role="status" className="sr-only">
          {steps.at(-1)?.text}
        </span>
      </div>
    </div>
  )
}
