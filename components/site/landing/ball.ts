// How the closed ball moves: a light, hard ball on a table, in units of its own radius. x right, y up, z away.

type V3 = [number, number, number]

const GRAVITY = 9.5
const REBOUND = 0.8

/** Turns `m` (three rows) by the vector `w`. */
function rotate(m: number[], w: V3) {
  const a = Math.hypot(...w)
  if (a < 1e-6) return m
  const [x, y, z] = [w[0] / a, w[1] / a, w[2] / a], c = Math.cos(a), s = Math.sin(a), t = 1 - c
  const r = [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c]
  return m.map((_, i) => r[i - (i % 3)] * m[i % 3] + r[i - (i % 3) + 1] * m[(i % 3) + 3] + r[i - (i % 3) + 2] * m[(i % 3) + 6])
}

/** The turn that brings `m` back upright. */
function upright(m: number[]): V3 {
  const a = Math.acos(Math.max(-1, Math.min(1, (m[0] + m[4] + m[8] - 1) / 2)))
  if (a < 1e-4) return [0, 0, 0]
  const s = Math.sin(a)
  if (s < 1e-3) return [a, 0, 0]
  const k = -a / (2 * s)
  return [(m[7] - m[5]) * k, (m[2] - m[6]) * k, (m[3] - m[1]) * k]
}

export class Ball {
  x = 0
  y = 0
  vx = 0
  vy = 0
  spin: V3 = [0, 0, 0]
  turned = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  held: { x: number; y: number } | null = null
  /** Called with the speed of every knock. */
  constructor(private knock: (speed: number) => void) {}

  get resting() {
    return !this.held && this.y === 0 && Math.abs(this.x) + Math.abs(this.vx) + Math.abs(this.vy) < 0.004 && Math.hypot(...upright(this.turned)) < 0.004
  }

  /** A bat, at `dx`, `dy` from the middle. */
  hit(dx: number, dy: number) {
    this.vy = Math.min(4.6, Math.max(0, this.vy) * 0.4 + 3.5)
    this.vx += -dx * 2.6
    this.spin = [dy > 0.25 ? -8 : 8, dx * 5, 0]
    this.knock(4)
  }

  step(dt: number, wall: number) {
    if (this.held) {
      this.vx += ((this.held.x - this.x) * 420 - this.vx * 34) * dt
      this.vy += ((this.held.y - this.y) * 420 - this.vy * 34) * dt
      this.x += this.vx * dt
      this.y = Math.max(0, this.y + this.vy * dt)
      this.spin = [this.vy * 0.35, -this.vx * 0.35, -this.vx * 0.3]
      const back = upright(this.turned)
      this.turned = rotate(this.turned, this.spin.map((s, i) => s * dt + back[i] * Math.min(1, dt * 4)) as V3)
      return
    }
    const down = this.y <= 0 && Math.abs(this.vy) < 0.01
    if (!down) this.vy -= GRAVITY * dt
    this.vx *= Math.exp(-dt * (down ? 1.1 : 0.25))
    this.x += this.vx * dt
    this.y += this.vy * dt
    if (this.y < 0) {
      const speed = -this.vy
      this.y = 0
      this.vy = speed > 0.5 ? speed * REBOUND : 0
      if (speed > 0.5) this.knock(speed)
      // The table takes hold of it: what slid begins to roll.
      this.spin = [this.spin[0] * 0.55, this.spin[1] * 0.55, this.spin[2] * 0.4 - this.vx * 0.6]
    }
    if (Math.abs(this.x) > wall) {
      const side = Math.sign(this.x)
      this.x = side * wall
      if (this.vx * side > 0) {
        if (this.vx * side > 0.4) this.knock(this.vx * side)
        this.vx *= -REBOUND
      }
    }
    if (down) {
      // It rolls home and comes to rest with the print up.
      this.vx += (-this.x * 7 - this.vx * 2.6) * dt
      this.spin = [this.spin[0] * Math.exp(-dt * 5), this.spin[1] * Math.exp(-dt * 5), -this.vx]
    }
    const back = upright(this.turned)
    const pull = down ? Math.min(1, dt * 3.2) : 0
    this.turned = rotate(this.turned, this.spin.map((s, i) => s * dt + back[i] * pull) as V3)
    if (down && Math.abs(this.x) + Math.abs(this.vx) < 0.004 && Math.hypot(...back) < 0.006) this.rest()
  }

  rest() {
    this.x = this.y = this.vx = this.vy = 0
    this.spin = [0, 0, 0]
    this.turned = [1, 0, 0, 0, 1, 0, 0, 0, 1]
  }
}

/** The knock of a hollow plastic ball: a high tone that is gone at once, with a click in front. */
export function knocker() {
  let audio: AudioContext | null = null
  return {
    /** Sound may only begin from a press. */
    wake: () => void (audio ??= new AudioContext()).resume(),
    knock: (speed: number) => {
      if (!audio || audio.state !== "running") return
      const now = audio.currentTime
      const loud = Math.min(1, speed / 4.5) ** 1.5 * 0.16
      for (const [pitch, share, length] of [[1180, 1, 0.055], [2690, 0.45, 0.022], [5200, 0.22, 0.008]]) {
        const tone = audio.createOscillator(), gain = audio.createGain()
        tone.frequency.setValueAtTime(pitch * (0.97 + Math.random() * 0.05), now)
        gain.gain.setValueAtTime(loud * share, now)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + length)
        tone.connect(gain).connect(audio.destination)
        tone.start(now)
        tone.stop(now + length)
      }
    },
    close: () => void audio?.close(),
  }
}
