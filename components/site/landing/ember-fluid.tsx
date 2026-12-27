"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"

// A small stable-fluids simulation: heat rises from the bottom edge, rolls into
// plumes and gets pushed around by the pointer. Drawn through a colour ramp.

const VERT = `#version 300 es
in vec2 p; out vec2 uv; void main(){ uv = p*.5+.5; gl_Position = vec4(p,0.,1.); }`

const HEAD = `#version 300 es
precision highp float; precision highp sampler2D;
in vec2 uv; out vec4 o; uniform vec2 px; uniform float aspect, dt, time;
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ return vnoise(p)*.6+vnoise(p*2.03+7.1)*.28+vnoise(p*4.1+3.7)*.12; }
`

const ADVECT = HEAD + `uniform sampler2D src, vel; uniform float fade;
void main(){ vec2 v=texture(vel,uv).xy; o=texture(src,uv-dt*v/vec2(aspect,1.))*exp(-fade*dt); }`

const FORCE = HEAD + `uniform sampler2D vel, heat; uniform vec4 ptr; uniform vec2 ptrV;
void main(){
  vec2 v=texture(vel,uv).xy; float h=texture(heat,uv).x;
  vec2 q=vec2(uv.x*aspect,uv.y);
  // Some columns rise, the ones between them sink, so tongues form instead of a flat front.
  float lift=fbm(vec2(q.x*2.3+time*.05,time*.11))-.47;
  v.y+=dt*(h*lift*2.1+h*.03);
  float e=.02; vec2 s=q*2.1+vec2(0.,-time*.13);
  vec2 curl=vec2(fbm(s+vec2(0,e))-fbm(s-vec2(0,e)),fbm(s-vec2(e,0))-fbm(s+vec2(e,0)))/(2.*e);
  v+=dt*curl*.2*(.25+h);
  vec2 d=(uv-ptr.xy)*vec2(aspect,1.);
  v+=ptrV*exp(-dot(d,d)/.012)*ptr.z;
  o=vec4(clamp(v,-1.6,1.6),0.,1.);
}`

const DIV = HEAD + `uniform sampler2D vel;
void main(){ float l=texture(vel,uv-vec2(px.x,0)).x,r=texture(vel,uv+vec2(px.x,0)).x,b=texture(vel,uv-vec2(0,px.y)).y,t=texture(vel,uv+vec2(0,px.y)).y;
 if(uv.y<px.y) b=-texture(vel,uv).y; o=vec4(.5*(r-l+t-b),0,0,1); }`

const PRESS = HEAD + `uniform sampler2D prs, dvg;
void main(){ float l=texture(prs,uv-vec2(px.x,0)).x,r=texture(prs,uv+vec2(px.x,0)).x,b=texture(prs,uv-vec2(0,px.y)).x,t=texture(prs,uv+vec2(0,px.y)).x;
 o=vec4((l+r+b+t-texture(dvg,uv).x)*.25,0,0,1); }`

const GRAD = HEAD + `uniform sampler2D prs, vel;
void main(){ float l=texture(prs,uv-vec2(px.x,0)).x,r=texture(prs,uv+vec2(px.x,0)).x,b=texture(prs,uv-vec2(0,px.y)).x,t=texture(prs,uv+vec2(0,px.y)).x;
 o=vec4(texture(vel,uv).xy-.5*vec2(r-l,t-b),0,1); }`

const HEAT = HEAD + `uniform sampler2D heat; uniform float level, lean;
void main(){
  float h=texture(heat,uv).x; float x=uv.x*aspect;
  float tall=level*mix(1.,.3+1.9*pow(1.-uv.x,2.2),lean);
  float top=tall*(.55+.95*fbm(vec2(x*1.25-time*.04,time*.07+4.)));
  float want=smoothstep(top+.16,top-.14,uv.y);
  float near=smoothstep(tall*1.5,0.,uv.y);
  h+=(want-h)*min(1.,dt*(.12+2.4*near*near));
  h-=dt*.16*smoothstep(tall*.9,.95,uv.y);
  o=vec4(clamp(h,0.,1.),0,0,1);
}`

const DRAW = HEAD + `uniform sampler2D heat; uniform vec3 c0,c1,c2,c3,c4; uniform float foot, lid, lean;
vec4 w(float v){ vec4 n=vec4(1,2,3,4)-v; vec4 s=n*n*n; float x=s.x,y=s.y-4.*s.x,z=s.z-4.*s.y+6.*s.x; return vec4(x,y,z,6.-x-y-z)/6.; }
float soft(vec2 u){ vec2 sz=1./px; u=u*sz-.5; vec2 f=fract(u); u-=f; vec4 xc=w(f.x),yc=w(f.y); vec4 c=u.xxyy+vec2(-.5,1.5).xyxy;
 vec4 s=vec4(xc.xz+xc.yw,yc.xz+yc.yw); vec4 q=(c+vec4(xc.yw,yc.yw)/s)*px.xxyy; float sx=s.x/(s.x+s.y),sy=s.z/(s.z+s.w);
 return mix(mix(texture(heat,q.yw).x,texture(heat,q.xw).x,sx),mix(texture(heat,q.yz).x,texture(heat,q.xz).x,sx),sy); }
void main(){
  float h=soft(uv); float edge=foot*(.25+1.1*fbm(vec2(uv.x*aspect*1.3+time*.04,time*.06+9.))); h*=smoothstep(edge*.25,edge,uv.y)*smoothstep(0.,.13,lid-uv.y);
  // Leaning fire has text over it: bright at the foot, only embers where it climbs.
  h*=mix(1.,mix(1.,.4,smoothstep(.16,.44,uv.y))*smoothstep(.92,.5,uv.y),lean);
  vec3 c=mix(c0,c1,smoothstep(0.02,.3,h)); c=mix(c,c2,smoothstep(.22,.55,h)); c=mix(c,c3,smoothstep(.48,.8,h)); c=mix(c,c4,smoothstep(.78,1.,h));
  o=vec4(c+(hash(gl_FragCoord.xy+fract(time)*61.)-.5)/160.,1.);
}`

const RAMP = {
  dark: ["#0b0b0c", "#2b0b05", "#a82a08", "#ff4d1c", "#ff6c28"],
  light: ["#ffffff", "#ffe2d0", "#ff9d68", "#ff5f20", "#ff4d1c"],
}
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255)

type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number }

/**
 * `foot`: share of the height, from the bottom, over which the fire dissolves into the page. `level`: where the front sits.
 * `lean`: 0 is even, 1 climbs the left side. `ground`: the colour behind the fire on a dark surface that ignores the theme.
 */
export function EmberFluid({ level = 0.52, foot = 0.2, lean = 0, ground, className }: { level?: number; foot?: number; lean?: number; ground?: string; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl2", { alpha: false, antialias: false, powerPreference: "high-performance" })
    if (!el || !gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches

    const shader = (type: number, src: string) => {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      return s
    }
    const vert = shader(gl.VERTEX_SHADER, VERT)
    const program = (src: string) => {
      const p = gl.createProgram()!
      gl.attachShader(p, vert)
      gl.attachShader(p, shader(gl.FRAGMENT_SHADER, src))
      gl.bindAttribLocation(p, 0, "p")
      gl.linkProgram(p)
      const at: Record<string, WebGLUniformLocation | null> = {}
      return { p, u: (n: string) => (at[n] ??= gl.getUniformLocation(p, n)) }
    }
    const P = { advect: program(ADVECT), force: program(FORCE), div: program(DIV), press: program(PRESS), grad: program(GRAD), heat: program(HEAT), draw: program(DRAW) }
    const quad = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quad)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const target = (w: number, h: number): Target => {
      const tex = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, tex)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null)
      for (const f of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, f, gl.LINEAR)
      for (const f of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, f, gl.CLAMP_TO_EDGE)
      const fbo = gl.createFramebuffer()!
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
      gl.clearColor(0, 0, 0, 1)
      gl.clear(gl.COLOR_BUFFER_BIT)
      return { tex, fbo, w, h }
    }

    let vel: Target[] = [], heat: Target[] = [], prs: Target[] = [], dvg: Target | null = null
    let aspect = 1, time = 40 + Math.random() * 200
    const ptr = { x: 0.5, y: 0.5, vx: 0, vy: 0 }

    const run = (prog: { p: WebGLProgram; u: (n: string) => WebGLUniformLocation | null }, out: Target | null, tex: Record<string, Target>, num: Record<string, number | number[]> = {}, dt = 0.016) => {
      gl.useProgram(prog.p)
      gl.bindFramebuffer(gl.FRAMEBUFFER, out?.fbo ?? null)
      gl.viewport(0, 0, out?.w ?? el.width, out?.h ?? el.height)
      Object.entries(tex).forEach(([name, t], i) => {
        gl.activeTexture(gl.TEXTURE0 + i)
        gl.bindTexture(gl.TEXTURE_2D, t.tex)
        gl.uniform1i(prog.u(name), i)
      })
      const grid = Object.values(tex)[0]
      gl.uniform2f(prog.u("px"), 1 / grid.w, 1 / grid.h)
      gl.uniform1f(prog.u("aspect"), aspect)
      gl.uniform1f(prog.u("dt"), dt)
      gl.uniform1f(prog.u("time"), time)
      for (const [name, v] of Object.entries(num)) {
        if (typeof v === "number") gl.uniform1f(prog.u(name), v)
        else if (v.length === 2) gl.uniform2fv(prog.u(name), v)
        else if (v.length === 3) gl.uniform3fv(prog.u(name), v)
        else gl.uniform4fv(prog.u(name), v)
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const step = (dt: number) => {
      time += dt
      run(P.advect, vel[1], { src: vel[0], vel: vel[0] }, { fade: 0.55 }, dt)
      run(P.force, vel[0], { vel: vel[1], heat: heat[0] }, { ptr: [ptr.x, ptr.y, 1, 0], ptrV: [ptr.vx, ptr.vy] }, dt)
      ptr.vx *= 0.8
      ptr.vy *= 0.8
      run(P.div, dvg, { vel: vel[0] })
      for (let i = 0; i < 18; i++) {
        run(P.press, prs[1], { prs: prs[0], dvg: dvg! })
        prs.reverse()
      }
      run(P.grad, vel[1], { prs: prs[0], vel: vel[0] })
      vel.reverse()
      run(P.advect, heat[1], { src: heat[0], vel: vel[0] }, { fade: 0 }, dt)
      run(P.heat, heat[0], { heat: heat[1] }, { level, lean }, dt)
    }

    const draw = () => {
      // The fire goes out before it reaches the top of the window, where the navigation is.
      const box = el.getBoundingClientRect()
      const lid = 1 - (Math.max(0, -box.top) + 34) / box.height
      const ramp = (ground ? [ground, ...RAMP.dark.slice(1)] : RAMP[document.documentElement.classList.contains("dark") ? "dark" : "light"]).map(rgb)
      run(P.draw, null, { heat: heat[0] }, { c0: ramp[0], c1: ramp[1], c2: ramp[2], c3: ramp[3], c4: ramp[4], foot, lid, lean })
    }

    const free = () => [...vel, ...heat, ...prs, ...(dvg ? [dvg] : [])].forEach((t) => (gl.deleteTexture(t.tex), gl.deleteFramebuffer(t.fbo)))
    const resize = () => {
      const { width, height } = el.getBoundingClientRect()
      if (!width || !height) return
      // The picture is soft, so half resolution is plenty.
      el.width = Math.round(width * 0.6)
      el.height = Math.round(height * 0.6)
      aspect = width / height
      free()
      const vh = 112, vw = Math.round(vh * aspect), hh = 208, hw = Math.round(hh * aspect)
      vel = [target(vw, vh), target(vw, vh)]
      prs = [target(vw, vh), target(vw, vh)]
      dvg = target(vw, vh)
      heat = [target(hw, hh), target(hw, hh)]
      // Start with the fire already moving; on load CSS lifts it into view.
      for (let i = 0; i < 150; i++) step(0.033)
      draw()
    }
    let settle: ReturnType<typeof setTimeout> | undefined
    const ro = new ResizeObserver(() => {
      if (!dvg) return resize()
      clearTimeout(settle)
      settle = setTimeout(resize, 180)
    })
    ro.observe(el)

    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      const x = (e.clientX - r.left) / r.width, y = 1 - (e.clientY - r.top) / r.height
      ptr.vx += Math.max(-0.35, Math.min(0.35, (x - ptr.x) * aspect * 2.2))
      ptr.vy += Math.max(-0.35, Math.min(0.35, (y - ptr.y) * 2.2))
      ptr.x = x
      ptr.y = y
    }
    if (!calm) addEventListener("pointermove", move, { passive: true })

    let frame = 0, last = 0, visible = true
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      if (!visible || !dvg) return
      const dt = Math.min(0.033, (now - last) / 1000 || 0.016)
      last = now
      step(dt)
      draw()
    }
    const io = new IntersectionObserver((seen) => (visible = seen[seen.length - 1].isIntersecting))
    io.observe(el)
    if (!calm) frame = requestAnimationFrame(tick)
    const mo = new MutationObserver(() => dvg && draw())
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })

    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(settle)
      removeEventListener("pointermove", move)
      ro.disconnect()
      io.disconnect()
      mo.disconnect()
      free()
    }
  }, [level, foot, lean, ground])

  return <canvas ref={canvas} aria-hidden className={cn("block size-full", className)} />
}
