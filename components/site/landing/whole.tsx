"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { Ball, knocker } from "./ball"

/** Half the height of the screen, measured in radii of the closed ball. */
const ROOM = 1.86
/** How long one eye is a star, there and back, in milliseconds. */
const WINK = 820

const VERT = `#version 300 es
in vec2 p; void main(){ gl_Position=vec4(p,0.,1.); }`

// A ball cut into slices, like the mark, ray marched. `gap` 1: slices across the screen. 0: one printed ball.
const FRAG = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 size, ptr; uniform float time, gap, dark; uniform sampler2D print; uniform vec2 at, look; uniform mat3 turned; uniform float face, wow, blink, wink;
const float N=9., R=1.; const float T=2.*R/N;
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
float pitch(){ return T+gap*.60; }
vec3 place(vec3 p,float i){
  p.x-=i*pitch();
  p.y-=gap*(sin(i*.85+time*.7)*.07+ptr.y*.10*exp(-pow(i*.45-ptr.x*2.,2.)));
  p.x+=i*T; return p;
}
float slab(vec3 q,float i){
  float round_=mix(.0015,.02,smoothstep(0.,.25,gap));
  return smax(length(q)-R, abs(q.x-i*T)-T*.5+gap*.012, round_);
}
vec2 map(vec3 p){
  if(gap<=0.) return vec2(length(p)-R,0.);
  float c=clamp(floor(p.x/pitch()+.5),-4.,4.); vec2 r=vec2(1e3,0.);
  for(float k=-1.;k<=1.;k++){ float i=clamp(c+k,-4.,4.); float d=slab(place(p,i),i); if(d<r.x) r=vec2(d,i); }
  return r;
}
vec3 normal(vec3 p){ vec2 e=vec2(.0012,-.0012); return normalize(e.xyy*map(p+e.xyy).x+e.yyx*map(p+e.yyx).x+e.yxy*map(p+e.yxy).x+e.xxx*map(p+e.xxx).x); }
float box(vec3 r,vec3 dir,vec3 up,vec2 half_,float soft){ vec3 s=normalize(cross(up,dir)),u=cross(dir,s); float z=dot(r,dir); if(z<=0.) return 0.; vec2 q=abs(vec2(dot(r,s),dot(r,u))/z)-half_; return smoothstep(soft,-soft,max(q.x,q.y)); }
float grain(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
float oval(vec2 p,vec2 r){ float k=length(p/r); return k*(k-1.)/max(length(p/(r*r)),1e-4); }
float star(vec2 p,float r){
  const vec2 a=vec2(.809016994,-.587785252), b=vec2(-.809016994,-.587785252);
  p.x=abs(p.x); p-=2.*max(dot(a,p),0.)*a; p-=2.*max(dot(b,p),0.)*b; p.x=abs(p.x); p.y-=r;
  vec2 e=.42*vec2(-a.y,a.x)-vec2(0.,1.); float h=clamp(dot(p,e)/dot(e,e),0.,r); return length(p-e*h)*sign(p.y*e.x-p.x*e.y);
}
float part(float t,float from,float to){ return smoothstep(from,to,t); }
// The ink on one side. m 0: the print. m 1: a face made out of it. The letters thin away, the outer stars
// grow into the eyes, and the last line is struck through by a line that bends into the smile. px: one pixel.
float inked(vec2 ll,float m,float px){
  vec2 p=ll-.5; float ink=0.;
  float thin=p.y>.08?part(m,0.,.42):p.y>-.05?part(m,.05,.47):part(m,.10,.52);
  if(thin<1.&&max(abs(p.x),abs(p.y))<.5){
    float v=textureLod(print,ll,max(0.,log2(px*1024.))).r, aa=px*42.;
    // It fades before it is thin enough to break up.
    ink=smoothstep(-aa,aa,v-mix(.5,.80,thin))*(1.-part(thin,.30,.95));
  }
  p-=look*vec2(.10,.085)*part(m,.2,1.);
  float e=part(m,.10,.78), dot_=part(e,0.,.42), tall=part(e,.34,1.);
  vec2 q=vec2(abs(p.x),p.y)-mix(vec2(.1426,-.0918),vec2(.104,.036+.022*wow),e);
  // Star, dot, eye.
  float eye=mix(star(q,.0325),oval(q,vec2(mix(.025,.032,tall),mix(.025,.061+.009*wow,tall)*mix(1.,blink,tall))),dot_);
  // The wink: one eye draws in to a dot and opens as the star it came from.
  float w=p.x>0.?wink*tall*(1.-wow):0.;
  if(w>0.){ float in_=part(w,0.,.5), out_=part(w,.4,1.); eye=mix(oval(q,mix(vec2(.032,.061*blink),vec2(.026),in_)),star(q,mix(.030,.064,out_)),out_); }
  float mid=.0325*(1.-part(m,.04,.40)); if(mid>.001) eye=min(eye,star(p-vec2(0.,-.0918),mid));
  float g=part(m,.22,1.);
  if(g>0.){
    // One arc for both mouths: it opens out flat, bends into a smile, and closes into a ring.
    float rad=mix(mix(1.2,.106,part(g,.0,1.)),.036,wow), low=mix(mix(-.19,-.136,g),-.158,wow), wide_=mix(.165,.100,g)*part(g,0.,.16), half_=mix(min(wide_/rad,3.14159),3.14159,wow);
    vec2 c=p-vec2(0.,low+rad); float a=clamp(atan(c.x,-c.y),-half_,half_);
    eye=min(eye,length(c-rad*vec2(sin(a),-cos(a)))-.0102*part(g,0.,.20));
  }
  return max(ink,smoothstep(px,-px,eye));
}
mat3 turn(float yaw,float pit){ return mat3(cos(yaw),0,-sin(yaw),0,1,0,sin(yaw),0,cos(yaw))*mat3(1,0,0,0,cos(pit),sin(pit),0,-sin(pit),cos(pit)); }
void main(){
  vec2 uv=(gl_FragCoord.xy-.5*size)/size.y*2.;
  float asp=size.x/size.y;
  // Narrow screens step back so the row still runs off both edges.
  float zoom=mix(1.86,1.5,gap)*max(1.,mix(1.3/asp,1.,gap)); uv*=zoom; uv.y+=gap*.24;
  float whole=smoothstep(.13,0.,gap);
  // The ground: a shadow falling away from the light, or a little warm bounce in the dark.
  // It thins out as the ball goes up.
  float high=1./(1.+at.y*1.6);
  vec2 g=(uv-vec2(at.x+.30,-1.03))/vec2(.86*(1.+at.y*.35),.085), c=(uv-vec2(at.x+.03,-1.015))/vec2(.34+at.y*.3,.035+at.y*.05);
  float shade=(exp(-dot(g,g))*.34+exp(-dot(c,c))*.5*high)*whole*high;
  vec4 col=mix(vec4(vec3(.16,.07,.02)*shade,shade),vec4(vec3(1.,.45,.12)*exp(-dot(g,g)*.55)*.20*whole*high,0.),dark);

  uv-=at;
  mat3 cam=turn(mix(.30,.66,smoothstep(0.,.7,gap))+ptr.x*.16,.13+ptr.y*.09);
  vec3 ro=cam*vec3(uv*.55,-7.), rd=normalize(cam*vec3(uv*.45/7.,1.));
  // Every slice sits near the x axis: rays that pass it wide are done here.
  float k=dot(rd.yz,rd.yz), tc=-dot(ro.yz,rd.yz)/k, wide=length(ro.yz+rd.yz*tc);
  if(wide>1.24){ o=col; return; }
  float reach=1.3/sqrt(k), t=tc-reach, far=tc+reach, near=1e3, tn=t; bool hit=false; vec2 h;
  for(int i=0;i<72;i++){ h=map(ro+rd*t); if(h.x<near){near=h.x;tn=t;} if(h.x<.001){hit=true;break;} t+=h.x*.88; if(t>far) break; }
  float px=1.6*zoom/size.y, cover=hit?1.:clamp(1.-near/px,0.,1.);
  if(cover<=0.){ o=col; return; }

  vec3 hot=vec3(1.,.30,.11), peach=vec3(1.,.77,.54), deep=vec3(.42,.07,.02);
  vec3 p=ro+rd*tn, n=normal(p), v=-rd, r=reflect(rd,n); float id=map(p).y; vec3 q=place(p,id);
  float cut=smoothstep(.80,.97,abs(n.x))*smoothstep(-.012,-.03,length(q)-R)*step(.004,gap);
  float fres=pow(1.-max(dot(n,v),0.),4.);
  float ao=clamp(map(p+n*.12).x/.12,0.,1.)*.6+.4;
  vec3 L=normalize(cam*vec3(.42,.75,-.62)); float lit=dot(n,L);
  float key=box(r,normalize(cam*vec3(-.55,.75,-.45)),vec3(0,1,0),vec2(.5,.16),.14), rim=box(r,normalize(cam*vec3(.95,.1,.25)),vec3(0,1,0),vec2(.14,.9),.08);
  vec3 shell=mix(vec3(.93,.92,.91)*(.62+.38*max(lit,0.)),vec3(.022,.021,.022)+.03*max(lit,0.),dark);
  shell+=(key*.85+rim*.55)*mix(.25,1.,dark)*(.35+fres); shell+=fres*hot*.8*dark;
  // Matte celluloid. It is hollow and thin, so light wraps round it and the shade side glows red orange instead of going grey.
  // Window light from the upper left, as on a table by the wall.
  float w=dot(n,normalize(cam*vec3(-.66,.42,-.62)))*.5+.5;
  vec3 ball=mix(vec3(.47,.12,.0),vec3(.93,.37,.01),smoothstep(.10,.56,w));
  ball=mix(ball,vec3(1.,.545,.03),smoothstep(.46,.80,w)); ball=mix(ball,vec3(1.,.72,.21),smoothstep(.78,1.,w)*.9);
  float under=smoothstep(.25,-.95,dot(n,normalize(cam*vec3(-.25,1.,.1)))); ball=mix(ball,vec3(1.,.25,.01),under*.62);
  ball+=vec3(1.,.55,.18)*fres*.12;
  // A fine grain, like the sanded surface of the real thing.
  ball*=1.+(grain(floor(gl_FragCoord.xy))-.5)*.028;
  vec3 f=transpose(turned)*transpose(turn(.30,.13))*q;
  // Printed on both sides. The back is turned over the top, so it reads upright in a somersault, and it never changes.
  bool front=f.z<0.; if(!front) f.yz=-f.yz;
  vec2 ll=vec2(atan(f.x,-f.z),asin(clamp(f.y,-1.,1.)))/1.8+.5;
  float ink=inked(ll,front?face:0.,.95*zoom/size.y);
  // The seam where the two halves are glued.
  ball*=1.-.10*smoothstep(.010,.003,abs(dot(front?f:vec3(f.x,-f.yz),normalize(vec3(.42,.30,.86)))))*step(gap,0.);
  ball=mix(ball,vec3(.16,.035,.02),ink*.95);
  // The colour runs through the slices from the first to the last while they close.
  float dye=(.80-gap)/.42*1.1-(q.x+1.)*.5;
  shell=mix(shell*ao,ball*mix(1.,ao,.5),smoothstep(0.,.018,dye));
  // Inside it is molten: bright in the middle, cooling to the rim.
  float rr=length(q.yz)/sqrt(max(R*R-q.x*q.x,.02));
  vec3 core=mix(peach,hot,smoothstep(.05,.62,rr)); core=mix(core,deep,smoothstep(.66,1.02,rr)*.85);
  core*=.975+.025*sin(rr*46.-time*1.2); core+=key*.10;
  col=mix(col,vec4(mix(shell,core*mix(1.,ao,.35),cut),1.),cover);
  o=col;
}`

// The letters of a stamp: one stroke, the same thickness however wide the letter. Each fits a 1 by 1 box, y down.
const STROKES: Record<string, string> = {
  A: "M0 1L.5 0L1 1M.18 .68H.82",
  B: "M0 .5H.62C.86 .5 .98 .38 .98 .25S.86 0 .62 0H0V1H.66C.9 1 1 .88 1 .75S.9 .5 .62 .5",
  C: "M1 .24C.93 .09 .76 0 .54 0C.2 0 0 .2 0 .5S.2 1 .54 1C.76 1 .93 .91 1 .76",
  D: "M0 0V1H.45C.82 1 1 .8 1 .5S.82 0 .45 0Z",
  E: "M1 0H0V1H1M0 .49H.86",
  G: "M1 .22C.93 .08 .76 0 .54 0C.2 0 0 .2 0 .5S.2 1 .54 1C.82 1 1 .86 1 .56H.58",
  I: "M0 0V1",
  L: "M0 0V1H1",
  M: "M0 1V0L.5 .72L1 0V1",
  N: "M0 1V0L1 1V0",
  O: "M.5 0C.18 0 0 .2 0 .5S.18 1 .5 1S1 .8 1 .5S.82 0 .5 0Z",
  P: "M0 1V0H.62C.88 0 1 .12 1 .29S.88 .58 .62 .58H0",
  R: "M0 1V0H.62C.88 0 1 .12 1 .28S.88 .55 .62 .55H0M.56 .55L1 1",
}

// The letters on the ball. Not a picture of them: how far each point is from the middle of the stroke (white: on it,
// grey: at its edge), so the shader can thin the pen down to nothing. The stars are drawn in the shader.
function drawPrint(name: string) {
  const c = document.createElement("canvas")
  c.width = c.height = 1024
  const g = c.getContext("2d")!
  g.fillRect(0, 0, 1024, 1024)
  g.lineCap = "round"
  g.lineJoin = "round"
  g.globalCompositeOperation = "lighten"
  const line = (text: string, y: number, high: number, wide: number, space: number, stroke: number) => {
    const widths = [...text].map((l) => (l === " " ? wide * 0.35 : l === "I" ? 0 : l === "M" ? wide * 1.12 : wide))
    let x = 512 - (widths.reduce((a, b) => a + b, 0) + space * (text.length - 1)) / 2
    const path = new Path2D()
    ;[...text].forEach((letter, i) => {
      if (letter !== " ") path.addPath(new Path2D(STROKES[letter]), new DOMMatrix([widths[i] || 1, 0, 0, high, x, y]))
      x += widths[i] + space
    })
    const steps = 64
    for (let i = 1; i <= steps; i++) {
      const v = Math.round((i / steps) * 255)
      g.strokeStyle = `rgb(${v} ${v} ${v})`
      g.lineWidth = Math.max(0.5, stroke * 2 * (1 - i / steps))
      g.stroke(path)
    }
  }
  line("COPIA", 326, 82, 96, 50, 17)
  // Wide letters for a short name, narrower ones for a long one.
  line(name, 458, 74, name.length > 5 ? 47 : 62, name.length > 5 ? 27 : 46, 15)
  line("DREAM BIG", 680, 55, 31, 26, 11.5)
  return c
}

/** The slices of a ball. Closed, it wakes up when the pointer is over it, and can be hit, picked up and thrown. `progress` goes from 0 (apart, across the whole screen) to 1 (one piece). See-through around them. */
export function Whole({ name, progress, className }: { name: string; progress: () => number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const read = useRef(progress)
  useEffect(() => void (read.current = progress), [progress])

  useEffect(() => {
    const el = canvas.current
    const gl = el?.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "high-performance" })
    if (!el || !gl) return
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const prog = gl.createProgram()!
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const s = gl.createShader(type)!
      gl.shaderSource(s, src)
      gl.compileShader(s)
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s))
      gl.attachShader(prog, s)
    }
    gl.bindAttribLocation(prog, 0, "p")
    gl.linkProgram(prog)
    gl.useProgram(prog)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const at = Object.fromEntries(["size", "ptr", "time", "gap", "dark", "at", "look", "turned", "face", "wow", "blink", "wink"].map((n) => [n, gl.getUniformLocation(prog, n)]))

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
    let dirty = true
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawPrint(name))
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    let gap = 1
    const aim = { x: 0, y: 0 }, ptr = { x: 0, y: 0 }
    const sound = knocker()
    const ball = new Ball(sound.knock)
    // The pointer from the middle of the canvas, in radii. `over`: on the ball. `awake`: until when the face stays without it.
    const pen = { x: 0, y: 0, over: false }
    let awake = 0, greeted = false, winked = false, last = 0, face = 0, wow = 0, blinkAt = 0, winkAt = 0
    const look = { x: 0, y: 0 }
    const room = () => ROOM * Math.max(1, 1.3 / (el.width / el.height))
    const toward = (from: number, to: number, rate: number, dt: number) => from + (to - from) * (1 - Math.exp(-dt * rate))

    const draw = (now: number) => {
      const p = Math.min(1, Math.max(0, read.current()))
      const want = 1 - p * p * (3 - 2 * p)
      const was = gap
      const dt = Math.min(0.033, Math.max(0, now - last) / 1000)
      last = now
      gap += (want - gap) * (still ? 1 : 0.12)
      if (gap < 0.003) gap = 0
      if (gap > 0) {
        if (!ball.resting) ball.rest()
        awake = 0
        greeted = false
      } else {
        // It says hello once, a moment after it has closed.
        if (!greeted && !still) {
          greeted = true
          awake = -(now + 900)
        }
        if (awake < 0 && now > -awake) awake = now + 1900
        if (!ball.resting) for (let i = 0; i < 4; i++) ball.step(dt / 4, Math.max(0.05, room() * (el.width / el.height) - 1))
      }
      const alive = gap === 0 && (pen.over || !!ball.held || ball.y > 0 || now < awake)
      const nextFace = Math.max(0, Math.min(1, face + ((alive ? 1 : -1) * dt) / (still ? 0.01 : 0.68)))
      const closed = gap === 0 && was === 0 && ball.resting && nextFace === face && face === 0
      // Closed, asleep and at rest nothing moves, so nothing is drawn.
      if (!dirty && closed && Math.abs(aim.x - ptr.x) + Math.abs(aim.y - ptr.y) < 0.002) return
      dirty = false
      face = nextFace
      wow = toward(wow, ball.y > 0.02 || ball.held ? 1 : 0, 13, dt)
      const seen = Math.max(1, Math.hypot(pen.x - ball.x, pen.y - ball.y))
      look.x = toward(look.x, pen.over && !ball.held ? (pen.x - ball.x) / seen : 0, 10, dt)
      look.y = toward(look.y, pen.over && !ball.held ? (pen.y - ball.y) / seen : 0, 10, dt)
      if (now > blinkAt + 150) blinkAt = now + 1600 + Math.random() * 2600
      const blink = still ? 1 : Math.max(0.09, Math.abs(Math.min(1, Math.max(-1, (now - blinkAt - 75) / 75))))
      // It winks with its hello, and later now and then while the face is there, never on top of a blink.
      if (face < 1 && (now < winkAt || now > winkAt + WINK)) winkAt = 0
      else if (!winkAt) {
        winkAt = now + (winked ? 1200 + Math.random() * 2800 : 300)
        winked = true
      } else if (now > winkAt + WINK) winkAt = now + 5000 + Math.random() * 4000
      if (winkAt && now < winkAt + WINK && blinkAt > winkAt - 200) blinkAt = Math.max(blinkAt, winkAt + WINK + 700)
      const through = winkAt ? (now - winkAt) / WINK : 0
      const wink = still ? 0 : Math.min(1, Math.max(0, Math.min(through, 1 - through) / 0.3))
      ptr.x += (aim.x - ptr.x) * 0.06
      ptr.y += (aim.y - ptr.y) * 0.06
      const dark = document.documentElement.classList.contains("dark")
      gl.viewport(0, 0, el.width, el.height)
      gl.uniform2f(at.size, el.width, el.height)
      gl.uniform2f(at.ptr, ptr.x, ptr.y)
      gl.uniform1f(at.time, still ? 0 : now / 1000)
      gl.uniform1f(at.gap, gap)
      gl.uniform1f(at.dark, dark ? 1 : 0)
      gl.uniform2f(at.at, ball.x, ball.y)
      gl.uniform2f(at.look, look.x, look.y)
      gl.uniformMatrix3fv(at.turned, true, ball.turned)
      gl.uniform1f(at.face, face)
      gl.uniform1f(at.wow, wow)
      gl.uniform1f(at.blink, blink)
      gl.uniform1f(at.wink, wink)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }

    const point = (e: PointerEvent) => {
      const b = el.getBoundingClientRect(), k = room()
      pen.x = (((e.clientX - b.left) / b.width) * 2 - 1) * k * (b.width / b.height)
      pen.y = (1 - ((e.clientY - b.top) / b.height) * 2) * k
      return gap === 0 && Math.hypot(pen.x - ball.x, pen.y - ball.y) < 1
    }
    let press: { x: number; y: number; dx: number; dy: number; id: number } | null = null
    const over = (e: PointerEvent) => {
      const on = point(e)
      pen.over = on && e.pointerType === "mouse"
      if (press && press.id === e.pointerId) {
        if (!ball.held && !still && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) ball.held = { x: ball.x, y: ball.y }
        if (ball.held) ball.held = { x: pen.x - press.dx, y: Math.max(0, pen.y - press.dy) }
      }
      el.style.cursor = ball.held ? "grabbing" : on ? "grab" : ""
    }
    const downOn = (e: PointerEvent) => {
      if (!point(e) || e.button) return
      sound.wake()
      press = { x: e.clientX, y: e.clientY, dx: pen.x - ball.x, dy: pen.y - ball.y, id: e.pointerId }
      el.setPointerCapture(e.pointerId)
      e.preventDefault()
    }
    const letGo = (e: PointerEvent) => {
      if (!press || press.id !== e.pointerId) return
      if (ball.held) {
        ball.vx = Math.max(-9, Math.min(9, ball.vx))
        ball.vy = Math.max(-6, Math.min(5, ball.vy))
      } else if (e.type === "pointerup" && !still) ball.hit(press.dx, press.dy)
      ball.held = null
      press = null
      awake = performance.now() + 2600
    }
    const leave = () => (pen.over = false)
    el.addEventListener("pointermove", over)
    el.addEventListener("pointerdown", downOn)
    el.addEventListener("pointerup", letGo)
    el.addEventListener("pointercancel", letGo)
    el.addEventListener("pointerleave", leave)

    const size = () => {
      const b = el.getBoundingClientRect()
      // Capped: the picture costs a ray per pixel.
      const s = Math.min(Math.min(devicePixelRatio || 1, 1.5), Math.sqrt(1.1e6 / Math.max(1, b.width * b.height)))
      el.width = Math.round(b.width * s)
      el.height = Math.round(b.height * s)
      dirty = true
      draw(performance.now())
    }
    const ro = new ResizeObserver(size)
    ro.observe(el)
    let frame = 0
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick)
      draw(now)
    }
    const io = new IntersectionObserver((seen) => {
      // Several notes may arrive at once: only the last one is true now.
      const e = seen[seen.length - 1]
      cancelAnimationFrame(frame)
      if (e.isIntersecting) frame = requestAnimationFrame(tick)
    })
    io.observe(el)
    const mo = new MutationObserver(() => (dirty = true))
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] })
    const move = (e: PointerEvent) => {
      aim.x = (e.clientX / innerWidth) * 2 - 1
      aim.y = 1 - (e.clientY / innerHeight) * 2
    }
    if (!still) addEventListener("pointermove", move, { passive: true })
    return () => {
      mo.disconnect()
      cancelAnimationFrame(frame)
      removeEventListener("pointermove", move)
      el.removeEventListener("pointermove", over)
      el.removeEventListener("pointerdown", downOn)
      el.removeEventListener("pointerup", letGo)
      el.removeEventListener("pointercancel", letGo)
      el.removeEventListener("pointerleave", leave)
      sound.close()
      ro.disconnect()
      io.disconnect()
    }
  }, [name])

  return <canvas ref={canvas} aria-hidden className={cn("block size-full touch-pan-y select-none", className)} />
}
