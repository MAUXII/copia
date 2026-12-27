"use client"

import { useEffect, useRef, useState } from "react"
import * as THREE from "three"
import { cn } from "@/lib/utils"

export type FanPhoto = { src: string; alt: string }

export type PhotoFanProps = {
  /** Portrait photos, the first one on top. */
  photos: FanPhoto[]
  /** Angle between two photos, in degrees. */
  spread?: number
  /** How easily the paper bends, 0 to 1. */
  bend?: number
  /** Runs with the photo that is on top now. */
  onChange?: (index: number) => void
  className?: string
}

const VERTEX = `
uniform vec2 pull;uniform vec2 grip;uniform float fly;varying vec2 v;varying float shade;
void main(){
  v=uv;vec3 p=position;
  // The sheet hangs on the finger. Points far from it stay behind, so the paper rolls along the pull.
  float force=length(pull);
  vec2 way=force>.0001?pull/force:vec2(1.,0.);
  float far=dot(p.xy-grip,-way);
  float t=clamp(far,0.,3.);
  float turn=min(force*1.6,2.6)*t*t*.5;
  float back=(t-sin(min(turn,1.5))*t/max(turn,.001))*step(.001,turn);
  p.xy+=way*back*.9;
  p.z+=turn*t*.34+fly;
  shade=turn*.62-turn*turn*.12;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const FRAGMENT = `
uniform sampler2D map;uniform float ratio,light;varying vec2 v;varying float shade;
void main(){
  vec2 q=v-.5;float want=.8;
  if(ratio>want)q.x*=want/ratio;else q.y*=ratio/want;
  vec3 c=texture2D(map,q+.5).rgb;
  // Light comes from the top left. A slope to it shines, and the other side is dark.
  c*=light*(1.-clamp(shade,0.,.62)*.75);
  c+=smoothstep(.12,.3,shade)*(1.-smoothstep(.3,.6,shade))*.1;
  gl_FragColor=vec4(c,1.);
  #include <colorspace_fragment>
}`
const SHADOW = `varying vec2 v;uniform float dark;void main(){vec2 q=abs(v-.5)*2.;float a=(1.-smoothstep(.62,1.,q.x))*(1.-smoothstep(.68,1.,q.y));gl_FragColor=vec4(0.,0.,0.,a*dark);}`

type Card = { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; shadow: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; x: number; y: number; a: number; vx: number; vy: number; va: number; px: number; py: number; gone: number }

/** Photos in a fan, like cards in a hand. Pull the top one: it bends like paper, and when you let go it flies off to the back. */
export function PhotoFan({ photos, spread = 6.2, bend = 0.6, onChange, className }: PhotoFanProps) {
  const root = useRef<HTMLDivElement>(null)
  const look = useRef({ spread, bend })
  const change = useRef(onChange)
  const toss = useRef<(way: number) => void>(() => {})
  const [top, setTop] = useState(0)
  useEffect(() => {
    look.current = { spread, bend }
    change.current = onChange
  }, [spread, bend, onChange])

  useEffect(() => {
    const el = root.current
    if (!el) return
    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
    } catch {
      return
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    renderer.setPixelRatio(Math.min(2, devicePixelRatio))
    renderer.domElement.className = "absolute inset-0 size-full"
    renderer.domElement.setAttribute("aria-hidden", "true")
    el.prepend(renderer.domElement)
    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 60)
    const paper = new THREE.PlaneGeometry(1.6, 2, 26, 32)
    const flat = new THREE.PlaneGeometry(2.05, 2.5)
    const loader = new THREE.TextureLoader()
    const maps: THREE.Texture[] = []
    const cards: Card[] = photos.map((photo) => {
      const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.DoubleSide, uniforms: { map: { value: null }, ratio: { value: 0.8 }, light: { value: 1 }, pull: { value: new THREE.Vector2() }, grip: { value: new THREE.Vector2() }, fly: { value: 0 } } })
      maps.push(
        loader.load(photo.src, (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = 4
          material.uniforms.map.value = t
          material.uniforms.ratio.value = t.image.width / t.image.height
          wake()
        }),
      )
      const mesh = new THREE.Mesh(paper, material)
      mesh.frustumCulled = false
      const shadow = new THREE.Mesh(flat, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: SHADOW, uniforms: { dark: { value: 0.2 } } }))
      scene.add(shadow, mesh)
      return { mesh, shadow, x: 3.4, y: -2.6, a: -0.9, vx: 0, vy: 0, va: 0, px: 0, py: 0, gone: 0 }
    })
    let order = cards.map((_, i) => i)
    let frame = 0
    let last = 0
    let age = 0
    let hold: { card: Card; dx: number; dy: number; x: number; y: number; lx: number; ly: number; vx: number; vy: number } | null = null
    const size = () => {
      const [w, h] = [el.clientWidth || 1, el.clientHeight || 1]
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      // The whole fan has to fit, wide or tall.
      camera.position.z = Math.max(3.25 / 2, 4.9 / 2 / camera.aspect) / Math.tan((14 * Math.PI) / 180)
      camera.updateProjectionMatrix()
      wake()
    }
    const at = (e: PointerEvent) => {
      const box = el.getBoundingClientRect()
      const tall = Math.tan((14 * Math.PI) / 180) * camera.position.z
      return { x: (((e.clientX - box.left) / box.width) * 2 - 1) * tall * camera.aspect, y: -(((e.clientY - box.top) / box.height) * 2 - 1) * tall }
    }
    const paint = (time: number) => {
      frame = 0
      const dt = last ? Math.min(0.032, (time - last) / 1000) : 1 / 60
      last = time
      age += dt
      const { spread, bend } = look.current
      let busy = age < 2
      order.forEach((index, i) => {
        const card = cards[index]
        // All sheets turn around one point below the left corner, so they open like a hand of cards.
        const a = ((i * spread) * Math.PI) / 180
        const pin = { x: -0.95, y: -1.5 }
        const [ox, oy] = [0.95, 1.5]
        const c = Math.cos(a)
        const s = Math.sin(a)
        const seat = { x: pin.x + ox * c - oy * s + 0.62, y: pin.y + ox * s + oy * c, a: a - 0.03 }
        const mine = hold?.card === card
        if (mine && hold) {
          const [gx, gy] = [hold.x + hold.dx, hold.y + hold.dy]
          card.vx = (gx - card.x) / dt
          card.vy = (gy - card.y) / dt
          card.x = gx
          card.y = gy
          card.a += ((gx - seat.x) * -0.16 - card.a) * Math.min(1, dt * 9)
        } else if (card.gone > 0) {
          // On its way out. Once it is far enough it goes to the back of the fan.
          card.gone += dt
          card.x += card.vx * dt
          card.y += card.vy * dt
          card.vy -= 5 * dt
          card.a += card.va * dt
          if (card.gone > 0.42) {
            card.gone = 0
            order = [...order.filter((n) => n !== index), index]
            const seatEnd = ((cards.length - 1) * spread * Math.PI) / 180
            card.x = -2.4
            card.y = -1.2
            card.a = seatEnd + 0.6
            card.vx = card.vy = card.va = 0
            setTop(order[0])
            change.current?.(order[0])
          }
        } else {
          const late = age < 1.4 ? Math.max(0, Math.min(1, age * 2.4 - (order.length - i) * 0.11)) : 1
          const k = 120 * late
          for (let n = 0; n < 2; n++) {
            const h = dt / 2
            card.vx += ((seat.x - card.x) * k - card.vx * 17) * h
            card.vy += ((seat.y - card.y) * k - card.vy * 17) * h
            card.va += ((seat.a - card.a) * k - card.va * 17) * h
            card.x += card.vx * h
            card.y += card.vy * h
            card.a += card.va * h
          }
        }
        // Air pushes against the sheet. That is what bends it, and it swings back when it stops.
        const drag = Math.min(1, dt * 14)
        const soft = bend * (calm ? 0 : 1)
        card.px += ((mine || card.gone ? THREE.MathUtils.clamp(card.vx * 0.2 + (mine && hold ? (card.x - seat.x) * 0.55 : 0), -1.7, 1.7) : 0) * soft - card.px) * drag
        card.py += ((mine || card.gone ? THREE.MathUtils.clamp(card.vy * 0.2 + (mine && hold ? (card.y - seat.y) * 0.55 : 0), -1.7, 1.7) : 0) * soft - card.py) * drag
        const z = (order.length - i) * 0.012 + (mine || card.gone ? 0.35 : 0)
        card.mesh.position.set(card.x, card.y, z)
        card.mesh.rotation.z = card.a
        const [ca, sa] = [Math.cos(-card.a), Math.sin(-card.a)]
        const u = card.mesh.material.uniforms
        u.pull.value.set(card.px * ca - card.py * sa, card.px * sa + card.py * ca)
        u.light.value = 1 - Math.min(0.12, i * 0.012)
        card.mesh.renderOrder = (order.length - i) * 2 + (mine || card.gone ? 100 : 0)
        const lift = mine || card.gone ? 1 : 0
        card.shadow.position.set(card.x + 0.02 + lift * 0.06, card.y - 0.03 - lift * 0.1, z - 0.006)
        card.shadow.rotation.z = card.a
        card.shadow.renderOrder = card.mesh.renderOrder - 1
        card.shadow.material.uniforms.dark.value = lift ? 0.13 : 0.2
        if (mine || card.gone || Math.abs(card.vx) + Math.abs(card.vy) + Math.abs(card.va) + Math.abs(card.px) + Math.abs(card.py) > 0.004) busy = true
      })
      renderer.render(scene, camera)
      if (busy) frame = requestAnimationFrame(paint)
      else last = 0
    }
    function wake() {
      frame ||= requestAnimationFrame(paint)
    }
    const throwIt = (card: Card, vx: number, vy: number) => {
      const speed = Math.hypot(vx, vy)
      const need = 8.5
      const f = speed < need ? need / Math.max(speed, 0.01) : Math.min(1, 16 / speed)
      card.vx = vx * f
      card.vy = vy * f
      card.va = -Math.sign(card.vx || 1) * 1.7
      card.gone = 0.001
      wake()
    }
    const down = (e: PointerEvent) => {
      if (e.button) return
      const card = cards[order[0]]
      if (card.gone) return
      const p = at(e)
      const [dx, dy] = [p.x - card.x, p.y - card.y]
      const [c, s] = [Math.cos(-card.a), Math.sin(-card.a)]
      const grip = { x: dx * c - dy * s, y: dx * s + dy * c }
      if (Math.abs(grip.x) > 0.85 || Math.abs(grip.y) > 1.05) return
      e.preventDefault()
      if (e.isTrusted) el.setPointerCapture(e.pointerId)
      card.mesh.material.uniforms.grip.value.set(grip.x, grip.y)
      hold = { card, dx: -dx, dy: -dy, ...p, lx: p.x, ly: p.y, vx: 0, vy: 0 }
      wake()
    }
    const move = (e: PointerEvent) => {
      if (!hold) return
      const p = at(e)
      hold.vx = hold.vx * 0.6 + (p.x - hold.x) * 24
      hold.vy = hold.vy * 0.6 + (p.y - hold.y) * 24
      Object.assign(hold, p)
      wake()
    }
    const up = () => {
      if (!hold) return
      const { card, x, y, lx, ly, vx, vy } = hold
      hold = null
      // Far or fast enough: it goes. If not, it comes back.
      if (Math.hypot(x - lx, y - ly) > 0.75 || Math.hypot(vx, vy) > 4.5) throwIt(card, vx + (x - lx) * 3, vy + (y - ly) * 3)
      wake()
    }
    toss.current = (way) => {
      const card = cards[order[0]]
      if (card.gone || hold) return
      card.mesh.material.uniforms.grip.value.set(0.6 * way, -0.8)
      throwIt(card, 7 * way, -3)
    }
    el.addEventListener("pointerdown", down)
    el.addEventListener("pointermove", move)
    el.addEventListener("pointerup", up)
    el.addEventListener("pointercancel", up)
    const observer = new ResizeObserver(size)
    observer.observe(el)
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      el.removeEventListener("pointerdown", down)
      el.removeEventListener("pointermove", move)
      el.removeEventListener("pointerup", up)
      el.removeEventListener("pointercancel", up)
      maps.forEach((m) => m.dispose())
      cards.forEach((c) => (c.mesh.material.dispose(), c.shadow.material.dispose()))
      paper.dispose()
      flat.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [photos])

  return (
    <div
      ref={root}
      role="group"
      aria-roledescription="stack of photos"
      aria-label={photos[top]?.alt}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return
        e.preventDefault()
        toss.current(e.key === "ArrowRight" ? 1 : -1)
      }}
      className={cn("relative h-full w-full cursor-grab touch-none overflow-hidden rounded-2xl outline-none select-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing", className)}
    >
      <span aria-live="polite" className="sr-only">{photos[top]?.alt}</span>
    </div>
  )
}
