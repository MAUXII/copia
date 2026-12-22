"use client";

// Based on Patch Cable by Kokonut UI (https://kokonutui.com/docs/inputs/patch-cable), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  type PointerEvent as ReactPointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export type PatchSource = {
  id: string;
  name: string;
  /** What this app sends, such as "New payment". */
  detail: string;
  icon: ReactNode;
  /** Cable and plug colour. Left out: `cableColor`. */
  color?: string;
};

export type PatchTarget = {
  id: string;
  name: string;
  /** Where it lands, such as "#sales". */
  detail: string;
  icon: ReactNode;
};

/** Source id to target id. A source with no cable plugged in is left out. */
export type Patches = Record<string, string>;

export type PatchCableHandle = {
  /**
   * Carries a plug across to a socket the way a hand would, or pulls it out
   * and drops it when the target is null.
   */
  carry: (source: string, target: string | null) => void;
};

export type PatchCableProps = {
  /** Apps on the left, each with its own cable. */
  sources: PatchSource[];
  /** Apps on the right, each with a socket. */
  targets: PatchTarget[];
  /** Cables plugged in at the start. */
  defaultValue?: Patches;
  /** Called with every connection after a plug goes in or comes out. */
  onChange?: (patches: Patches) => void;
  /** Cable colour for sources without a `color` of their own. */
  cableColor?: string;
  /** Metal of the jack: tip and collar. */
  tipColor?: string;
  /** The dash of light that runs down a plugged cable. */
  signalColor?: string;
  /** Plug and unplug from code, with the same motion as a hand. */
  ref?: Ref<PatchCableHandle>;
  className?: string;
};

// ---------------------------------------------------------------------------
// Cable physics
// ---------------------------------------------------------------------------

interface Vec {
  x: number;
  y: number;
}

const POINTS = 20;
const GRAVITY = 2600;
const PASSES = 14;
const STEP = 1 / 120;
// The plug from cable end to tip, and to the middle of the grip.
const PLUG = 48;
const GRIP = 13;
// Cable left out when nothing is plugged in; the rest reels in.
const STUB = 9;
// How close the tip has to be for the socket to take it.
const REACH = 46;
// How far in front of the hole a held plug waits.
const HOVER = 7;
// How deep the tip goes in.
const DEPTH = 21;
// How long `carry` takes to bring a plug across, in ms.
const CARRY = 850;
const METAL = "#b9bdc6";

interface Cable {
  id: string;
  from: Vec;
  points: Vec[];
  old: Vec[];
  length: number;
  /** Plug pose: where the cable enters it, and which way it points. */
  tail: Vec;
  angle: number;
  spin: number;
  /** Where the pointer holds the grip, or null. */
  hand: Vec | null;
  handOld: Vec;
  socket: string | null;
  /** The socket a held plug is lined up with. */
  aim: string | null;
}

const distance = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);

/** A point on screen in the panel's own px, also when a parent is scaled. */
function toLocal(root: HTMLElement, x: number, y: number): Vec {
  const box = root.getBoundingClientRect();
  const scale = box.width / root.offsetWidth || 1;
  return {
    x: (x - box.left) / scale - root.clientLeft,
    y: (y - box.top) / scale - root.clientTop,
  };
}

function makeCable(id: string): Cable {
  const zero = () => ({ x: 0, y: 0 });
  return {
    id,
    from: zero(),
    points: Array.from({ length: POINTS }, zero),
    old: Array.from({ length: POINTS }, zero),
    length: STUB,
    tail: zero(),
    angle: Math.PI / 2,
    spin: 0,
    hand: null,
    handOld: zero(),
    socket: null,
    aim: null,
  };
}

/** Where the plug wants to be, or null when it just hangs. */
function plugGoal(c: Cable, sockets: Map<string, Vec>) {
  const plugged = c.socket ? sockets.get(c.socket) : undefined;
  if (plugged) {
    return { x: plugged.x + DEPTH - PLUG, y: plugged.y, angle: 0, pull: 34 };
  }
  if (!c.hand) {
    return null;
  }
  const aimed = c.aim ? sockets.get(c.aim) : undefined;
  if (aimed) {
    return { x: aimed.x - HOVER - PLUG, y: aimed.y, angle: 0, pull: 24 };
  }
  // A carried plug trails a little behind the hand.
  const sway = Math.max(
    -0.7,
    Math.min(0.7, (c.hand.y - c.handOld.y) * 0.05 + 0.12)
  );
  return {
    x: c.hand.x - Math.cos(sway) * GRIP,
    y: c.hand.y - Math.sin(sway) * GRIP,
    angle: sway,
    pull: 46,
  };
}

function restLength(c: Cable, held: boolean) {
  const span = distance(c.from, c.tail);
  return held ? span * 1.14 + 22 : STUB;
}

function movePoints(c: Cable, dt: number) {
  for (let i = 2; i < POINTS; i++) {
    const p = c.points[i];
    const o = c.old[i];
    const vx = (p.x - o.x) * 0.985;
    const vy = (p.y - o.y) * 0.985;
    o.x = p.x;
    o.y = p.y;
    p.x += vx;
    p.y += vy + GRAVITY * dt * dt;
  }
}

function tighten(c: Cable, held: boolean) {
  const rest = c.length / (POINTS - 1);
  const pts = c.points;
  for (let pass = 0; pass < PASSES; pass++) {
    // The cable leaves its box straight, so the first bit is fixed too.
    pts[0].x = c.from.x;
    pts[0].y = c.from.y;
    pts[1].x = c.from.x + Math.min(rest, 5);
    pts[1].y = c.from.y;
    if (held) {
      pts[POINTS - 1].x = c.tail.x;
      pts[POINTS - 1].y = c.tail.y;
    }
    for (let i = 1; i < POINTS - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const d = Math.max(0.001, distance(a, b));
      const off = (d - rest) / d;
      // The plug is the heavy end: it moves the cable more than the cable
      // moves it.
      const share = i === POINTS - 2 ? 0.85 : 0.5;
      const ka = i === 1 ? 0 : share;
      const kb = i === 1 ? 1 : 1 - share;
      a.x += (b.x - a.x) * off * ka;
      a.y += (b.y - a.y) * off * ka;
      b.x -= (b.x - a.x) * off * kb;
      b.y -= (b.y - a.y) * off * kb;
    }
    // A cable resists sharp bends.
    for (let i = 1; i < POINTS - 1; i++) {
      const a = pts[i - 1];
      const p = pts[i];
      const b = pts[i + 1];
      if (i > 1) {
        p.x += ((a.x + b.x) / 2 - p.x) * 0.06;
        p.y += ((a.y + b.y) / 2 - p.y) * 0.06;
      }
    }
  }
}

/**
 * No point can be further from the box than the cable paid out to it. This
 * keeps a short cable from stretching under the weight of its plug.
 */
function leash(c: Cable) {
  const rest = c.length / (POINTS - 1);
  for (let i = 2; i < POINTS; i++) {
    const p = c.points[i];
    const d = distance(p, c.from);
    const most = i * rest + 3;
    if (d > most) {
      p.x = c.from.x + ((p.x - c.from.x) / d) * most;
      p.y = c.from.y + ((p.y - c.from.y) / d) * most;
    }
  }
}

function stepCable(c: Cable, sockets: Map<string, Vec>, dt: number) {
  const goal = plugGoal(c, sockets);
  const held = goal !== null;
  const want = restLength(c, held);
  // Paying out is quick; the reel winds back at its own speed.
  const rate = want > c.length ? 26 : 7;
  c.length += (want - c.length) * Math.min(1, rate * dt);
  if (goal) {
    const ease = 1 - Math.exp(-goal.pull * dt);
    c.tail.x += (goal.x - c.tail.x) * ease;
    c.tail.y += (goal.y - c.tail.y) * ease;
  }
  movePoints(c, dt);
  tighten(c, held);
  if (!held) {
    leash(c);
  }
  const end = c.points[POINTS - 1];
  if (!goal) {
    c.tail.x = end.x;
    c.tail.y = end.y;
  }
  // Loose, the plug points wherever the cable swings it.
  const before = c.points[POINTS - 5];
  const aim = goal
    ? goal.angle
    : Math.atan2(end.y - before.y, end.x - before.x);
  const turn = Math.atan2(Math.sin(aim - c.angle), Math.cos(aim - c.angle));
  c.spin += (turn * 420 - c.spin * 30) * dt;
  c.angle += c.spin * dt;
  c.handOld.x += ((c.hand?.x ?? 0) - c.handOld.x) * Math.min(1, dt * 18);
  c.handOld.y += ((c.hand?.y ?? 0) - c.handOld.y) * Math.min(1, dt * 18);
}

function energy(c: Cable) {
  let most = Math.abs(c.spin) * 0.1;
  for (let i = 2; i < POINTS; i++) {
    most = Math.max(most, distance(c.points[i], c.old[i]) * 6);
  }
  return most;
}

/** A smooth line through the points, stopping where the plug's boot starts. */
function pathOf(points: Vec[]) {
  let d = `M${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const q = points[i + 1];
    d += `Q${p.x.toFixed(1)} ${p.y.toFixed(1)} ${((p.x + q.x) / 2).toFixed(1)} ${((p.y + q.y) / 2).toFixed(1)}`;
  }
  const end = points.at(-1) as Vec;
  return `${d}L${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
}

interface Board {
  grab: (id: string, at: Vec) => void;
  drag: (id: string, at: Vec) => string | null;
  /** Lets go, and says which socket took the plug. */
  release: (id: string) => string | null;
  sync: (patches: Patches) => void;
  /** Where a hand would hold this plug right now. */
  grip: (id: string) => Vec | null;
  /** Where a hand would let go: at a socket, or in the air by the outlet. */
  goal: (id: string, target: string | null) => Vec | null;
  brush: (at: Vec, by: Vec) => void;
  destroy: () => void;
}

/** Carries a whole cable along when its outlet moves on the page. */
function moveBy(c: Cable, to: Vec) {
  const dx = to.x - c.from.x;
  const dy = to.y - c.from.y;
  for (const p of [...c.points, ...c.old, c.tail]) {
    p.x += dx;
    p.y += dy;
  }
  c.from = to;
}

function createBoard(root: HTMLElement, ids: string[]): Board {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const cables = new Map(ids.map((id) => [id, makeCable(id)]));
  const sockets = new Map<string, Vec>();
  const drawn = new Map(
    ids.map((id) => [
      id,
      {
        paths: root.querySelectorAll<SVGPathElement>(`[data-cable="${id}"]`),
        plug: root.querySelector<HTMLElement>(`[data-plug="${id}"]`),
        shaft: root.querySelector<SVGElement>(`[data-shaft="${id}"]`),
      },
    ])
  );
  let raf = 0;
  let last = 0;
  let calm = 0;

  const draw = () => {
    for (const c of cables.values()) {
      const parts = drawn.get(c.id);
      if (!parts?.plug) {
        continue;
      }
      const d = pathOf(c.points);
      for (const path of parts.paths) {
        path.setAttribute("d", d);
      }
      const shift = `translate(${c.tail.x.toFixed(2)}px, ${c.tail.y.toFixed(2)}px)`;
      parts.plug.style.transform = `${shift} rotate(${c.angle.toFixed(4)}rad)`;
      // The part of the tip that's in the hole is out of sight.
      const hole = c.socket ? sockets.get(c.socket) : undefined;
      const inside = hole ? c.tail.x + PLUG - hole.x : 0;
      parts.shaft?.style.setProperty(
        "clip-path",
        `inset(-2px ${Math.max(0, inside).toFixed(1)}px -2px -2px)`
      );
    }
  };

  const settle = () => {
    for (let i = 0; i < 260; i++) {
      for (const c of cables.values()) {
        stepCable(c, sockets, STEP);
      }
    }
    draw();
  };

  const frame = (now: number) => {
    raf = 0;
    const dt = Math.min((now - (last || now - 16)) / 1000, 1 / 24);
    last = now;
    const steps = Math.max(1, Math.round(dt / STEP));
    for (let i = 0; i < steps; i++) {
      for (const c of cables.values()) {
        stepCable(c, sockets, STEP);
      }
    }
    draw();
    const most = Math.max(...Array.from(cables.values(), energy));
    calm = most < 0.35 ? calm + 1 : 0;
    if (calm < 24) {
      raf = requestAnimationFrame(frame);
    } else {
      last = 0;
    }
  };
  const wake = () => {
    calm = 0;
    if (still) {
      settle();
    } else if (!raf) {
      raf = requestAnimationFrame(frame);
    }
  };

  /** The first layout: plugged cables start in their sockets, at rest. */
  const hang = () => {
    for (const c of cables.values()) {
      const goal = plugGoal(c, sockets);
      if (goal) {
        c.tail = { x: goal.x, y: goal.y };
        c.angle = 0;
      }
      c.length = restLength(c, goal !== null);
    }
    settle();
  };

  let measured = false;
  const measure = () => {
    const box = root.getBoundingClientRect();
    if (box.width < 2) {
      return;
    }
    const middle = (el: Element): Vec => {
      const r = el.getBoundingClientRect();
      return toLocal(root, r.left + r.width / 2, r.top + r.height / 2);
    };
    for (const el of root.querySelectorAll<HTMLElement>("[data-socket]")) {
      sockets.set(el.dataset.socket ?? "", middle(el));
    }
    for (const el of root.querySelectorAll<HTMLElement>("[data-outlet]")) {
      const c = cables.get(el.dataset.outlet ?? "");
      if (!c) {
        continue;
      }
      const to = middle(el);
      moveBy(c, to);
    }
    if (measured) {
      wake();
    } else {
      measured = true;
      hang();
    }
  };

  const nearest = (tip: Vec) => {
    let best: string | null = null;
    let near = REACH;
    for (const [id, at] of sockets) {
      const d = distance(tip, at);
      if (d < near) {
        near = d;
        best = id;
      }
    }
    return best;
  };

  const observer = new ResizeObserver(measure);

  return {
    grab: (id, at) => {
      const c = cables.get(id);
      if (c) {
        c.hand = at;
        c.handOld = { ...at };
        c.socket = null;
        c.aim = null;
        wake();
      }
    },
    drag: (id, at) => {
      const c = cables.get(id);
      if (!c) {
        return null;
      }
      c.hand = at;
      c.aim = nearest({ x: at.x + PLUG - GRIP, y: at.y });
      wake();
      return c.aim;
    },
    release: (id) => {
      const c = cables.get(id);
      if (!c) {
        return null;
      }
      const took = c.aim;
      c.hand = null;
      c.aim = null;
      c.socket = took;
      wake();
      return took;
    },
    sync: (patches) => {
      for (const c of cables.values()) {
        if (c.hand) {
          // In a hand: where it lands is decided on release.
          continue;
        }
        const next = patches[c.id] ?? null;
        if (c.socket && !next) {
          // Pushed out: it jumps back off the socket before it drops.
          c.old[POINTS - 1].x = c.points[POINTS - 1].x + 5;
          c.old[POINTS - 1].y = c.points[POINTS - 1].y + 2;
        }
        c.socket = next;
      }
      if (measured) {
        wake();
      } else {
        measure();
        observer.observe(root);
      }
    },
    grip: (id) => {
      const c = cables.get(id);
      return c
        ? {
            x: c.tail.x + Math.cos(c.angle) * GRIP,
            y: c.tail.y + Math.sin(c.angle) * GRIP,
          }
        : null;
    },
    goal: (id, target) => {
      if (target !== null) {
        const at = sockets.get(target);
        return at ? { x: at.x - PLUG + GRIP, y: at.y } : null;
      }
      const c = cables.get(id);
      const at = c?.socket ? sockets.get(c.socket) : undefined;
      // Far enough back that no socket reaches for it.
      return at ? { x: at.x - PLUG + GRIP - REACH * 1.4, y: at.y + 14 } : null;
    },
    brush: (at, by) => {
      if (still) {
        return;
      }
      let touched = false;
      for (const c of cables.values()) {
        for (let i = 3; i < POINTS; i++) {
          const near = Math.exp(-(distance(c.points[i], at) ** 2) / 380);
          if (near > 0.1) {
            c.old[i].x -= Math.max(-14, Math.min(14, by.x)) * near * 0.09;
            c.old[i].y -= Math.max(-14, Math.min(14, by.y)) * near * 0.09;
            touched = true;
          }
        }
      }
      if (touched) {
        wake();
      }
    },
    destroy: () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    },
  };
}

// ---------------------------------------------------------------------------
// The panel
// ---------------------------------------------------------------------------

/**
 * Two columns of apps joined by patch cables. Pick up a plug, carry it to a
 * socket and it snaps in; the cable hangs and swings all the way.
 */
export function PatchCable({
  sources,
  targets,
  defaultValue = {},
  onChange,
  cableColor = "#7a5cff",
  tipColor = METAL,
  signalColor = "#ffffff",
  ref,
  className,
}: PatchCableProps) {
  const [patches, setPatches] = useState<Patches>(defaultValue);
  const [aim, setAim] = useState<{ source: string; target: string } | null>(
    null
  );
  const [held, setHeld] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const boardRef = useRef<Board | null>(null);
  const handRef = useRef<Vec>({ x: 0, y: 0 });
  // The latest connections, for a drop that comes before the next render.
  const patchesRef = useRef(patches);
  const carrying = useRef<{ id: string; raf: number } | null>(null);
  const sourceIds = sources.map((source) => source.id).join("\n");
  const targetIds = targets.map((target) => target.id).join("\n");

  useEffect(() => {
    if (!rootRef.current) {
      return;
    }
    const board = createBoard(rootRef.current, sourceIds.split("\n"));
    boardRef.current = board;
    return () => {
      if (carrying.current) {
        cancelAnimationFrame(carrying.current.raf);
        carrying.current = null;
        setHeld(null);
        setAim(null);
      }
      boardRef.current = null;
      board.destroy();
    };
  }, [sourceIds, targetIds]);

  // A new set of apps makes a new board, which needs the patches again.
  useEffect(() => {
    boardRef.current?.sync(patches);
  }, [patches, sourceIds, targetIds]);

  const patch = (source: string, target: string | null) => {
    const next: Patches = {};
    for (const [from, to] of Object.entries(patchesRef.current)) {
      // One plug per socket: a new one pushes the old one out.
      if (from !== source && to !== target) {
        next[from] = to;
      }
    }
    if (target) {
      next[source] = target;
    }
    patchesRef.current = next;
    setPatches(next);
    onChange?.(next);
    const from = sources.find((s) => s.id === source)?.name;
    const to = targets.find((t) => t.id === target)?.name;
    setSaid(to ? `${from} plugged into ${to}` : `${from} unplugged`);
  };

  const local = (event: ReactPointerEvent): Vec =>
    rootRef.current
      ? toLocal(rootRef.current, event.clientX, event.clientY)
      : { x: 0, y: 0 };

  const drop = (id: string) => {
    const took = boardRef.current?.release(id) ?? null;
    setHeld(null);
    setAim(null);
    if (took !== (patchesRef.current[id] ?? null)) {
      patch(id, took);
    }
  };
  const moveTo = (id: string, at: Vec) => {
    const target = boardRef.current?.drag(id, at) ?? null;
    setAim((now) => {
      if (target === (now?.target ?? null)) {
        return now;
      }
      return target ? { source: id, target } : null;
    });
  };
  const stopCarry = () => {
    if (carrying.current) {
      cancelAnimationFrame(carrying.current.raf);
      drop(carrying.current.id);
      carrying.current = null;
    }
  };

  const onDown = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    if ((held && !carrying.current) || event.button !== 0) {
      return;
    }
    // A real hand takes over from a carried plug.
    stopCarry();
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(id);
    boardRef.current?.grab(id, local(event));
  };
  const onDrag = (event: ReactPointerEvent<HTMLElement>, id: string) => {
    if (held === id && !carrying.current) {
      moveTo(id, local(event));
    }
  };
  const onDrop = (id: string) => {
    if (held === id && !carrying.current) {
      drop(id);
    }
  };

  useImperativeHandle(ref, () => ({
    carry: (id, target) => {
      if (held && !carrying.current) {
        return;
      }
      stopCarry();
      const board = boardRef.current;
      const from = board?.grip(id);
      const to = board?.goal(id, target);
      if (!(board && from && to)) {
        return;
      }
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        patch(id, target);
        return;
      }
      const job = { id, raf: 0 };
      carrying.current = job;
      setHeld(id);
      board.grab(id, from);
      let start = 0;
      const step = (now: number) => {
        start ||= now;
        const t = Math.min(1, (now - start) / CARRY);
        const ease = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        moveTo(id, {
          x: from.x + (to.x - from.x) * ease,
          // A hand lifts the plug a little on the way over.
          y: from.y + (to.y - from.y) * ease - Math.sin(ease * Math.PI) * 16,
        });
        if (t < 1) {
          job.raf = requestAnimationFrame(step);
        } else {
          stopCarry();
        }
      };
      job.raf = requestAnimationFrame(step);
    },
  }));

  const onKey = (event: KeyboardEvent, id: string) => {
    const at = targets.findIndex((target) => target.id === patches[id]);
    const moves: Record<string, number> = {
      ArrowDown: 1,
      ArrowRight: 1,
      ArrowUp: -1,
      ArrowLeft: -1,
    };
    if (event.key in moves) {
      event.preventDefault();
      const from = at < 0 && moves[event.key] < 0 ? 0 : at;
      const next = (from + moves[event.key] + targets.length) % targets.length;
      patch(id, targets[next].id);
    } else if (["Escape", "Backspace", "Delete"].includes(event.key)) {
      event.preventDefault();
      if (at >= 0) {
        patch(id, null);
      }
    }
  };

  const brush = (event: ReactPointerEvent) => {
    const at = local(event);
    const by = { x: at.x - handRef.current.x, y: at.y - handRef.current.y };
    handRef.current = at;
    if (!held && event.pointerType === "mouse") {
      boardRef.current?.brush(at, by);
    }
  };

  const colorOf = (target: string) => {
    const source =
      aim?.target === target
        ? sources.find((s) => s.id === aim.source)
        : sources.find((s) => patches[s.id] === target && s.id !== held);
    return source ? (source.color ?? cableColor) : undefined;
  };

  return (
    <div
      className={cn(
        "relative w-full max-w-xl select-none rounded-[28px] border border-zinc-200 bg-zinc-50 p-3 pb-6 sm:p-4 sm:pb-6 dark:border-zinc-800 dark:bg-zinc-900",
        className
      )}
      onPointerMove={brush}
      ref={rootRef}
    >
      {/* The wide layout follows the panel's own width, not the window's. */}
      <div className="@container">
        <div className="grid grid-cols-[minmax(0,1fr)_3.75rem_minmax(0,1fr)] @md:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)_minmax(0,1fr)]">
          <ul className="flex flex-col gap-3">
            {sources.map((source) => (
              <li className="relative" key={source.id}>
                <Module
                  detail={source.detail}
                  icon={source.icon}
                  name={source.name}
                />
                {/* The grommet the cable comes out of. */}
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -right-[7px] h-[18px] w-2.5 -translate-y-1/2 rounded-r-[5px] bg-zinc-800 dark:bg-zinc-600"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-1/2 -right-1.5 size-0"
                  data-outlet={source.id}
                />
              </li>
            ))}
          </ul>
          <span />
          <ul className="flex flex-col gap-3">
            {targets.map((target) => {
              const from = sources.find((s) => patches[s.id] === target.id);
              const live = Boolean(from) && from?.id !== held;
              return (
                <li className="relative" key={target.id}>
                  <Module
                    detail={live && from ? from.detail : target.detail}
                    icon={target.icon}
                    inset
                    name={target.name}
                  />
                  <Socket
                    aimed={aim?.target === target.id}
                    color={colorOf(target.id)}
                    id={target.id}
                    live={live}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 size-full overflow-visible"
        fill="none"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {sources.map((source) => (
          <g key={source.id}>
            <path
              className="text-black/10 dark:text-black/45"
              data-cable={source.id}
              stroke="currentColor"
              strokeWidth={8}
              transform="translate(3 8)"
            />
            <path
              data-cable={source.id}
              stroke={`color-mix(in oklab, ${source.color ?? cableColor} 62%, black)`}
              strokeWidth={7.5}
            />
            <path
              data-cable={source.id}
              stroke={source.color ?? cableColor}
              strokeWidth={5}
              transform="translate(-0.3 -0.6)"
            />
            <path
              data-cable={source.id}
              stroke="white"
              strokeOpacity={0.42}
              strokeWidth={1.3}
              transform="translate(-0.7 -1.7)"
            />
            {/* What the app sends, running down the cable. */}
            <path
              className={cn(
                "transition-opacity duration-200 motion-reduce:hidden",
                patches[source.id] && held !== source.id
                  ? "animate-[patch-run_1.9s_cubic-bezier(0.45,0,0.4,1)_infinite]"
                  : "opacity-0"
              )}
              data-cable={source.id}
              pathLength={1}
              stroke={signalColor}
              strokeDasharray="0.07 1.5"
              strokeWidth={3.4}
            />
          </g>
        ))}
      </svg>

      {sources.map((source) => {
        const to = targets.find((t) => t.id === patches[source.id]);
        return (
          <button
            aria-label={`${source.name} cable, ${to ? `plugged into ${to.name}` : "not plugged in"}. Arrow keys plug it in, Escape unplugs it.`}
            className={cn(
              "group/plug absolute -top-[22px] -left-3 z-10 h-11 w-[68px] origin-[12px_22px] touch-none outline-none",
              held === source.id ? "z-20 cursor-grabbing" : "cursor-grab"
            )}
            data-plug={source.id}
            key={source.id}
            onKeyDown={(event) => onKey(event, source.id)}
            onLostPointerCapture={() => onDrop(source.id)}
            onPointerDown={(event) => onDown(event, source.id)}
            onPointerMove={(event) => onDrag(event, source.id)}
            type="button"
          >
            <Plug
              color={source.color ?? cableColor}
              id={source.id}
              tipColor={tipColor}
            />
          </button>
        );
      })}

      <span aria-live="polite" className="sr-only">
        {said}
      </span>
      <style>{KEYFRAMES}</style>
    </div>
  );
}

const KEYFRAMES = `
@keyframes patch-run {
  from { stroke-dashoffset: 0.08; }
  70%, to { stroke-dashoffset: -1.02; }
}
@keyframes patch-arrive {
  0%, 62% { opacity: 0; transform: scale(1); }
  68% { opacity: 0.55; transform: scale(1.05); }
  100% { opacity: 0; transform: scale(1.75); }
}`;

function Module({
  name,
  detail,
  icon,
  inset = false,
}: {
  name: string;
  detail: string;
  icon: ReactNode;
  inset?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex h-[76px] flex-col justify-center gap-1.5 rounded-2xl border border-zinc-200 bg-white pr-3 pl-3 @md:h-20 @md:pl-3.5 dark:border-zinc-700/70 dark:bg-zinc-800",
        inset && "pr-1.5 pl-10 @md:pl-12"
      )}
    >
      <span className="flex items-center gap-1.5 font-medium text-sm text-zinc-900 @md:gap-2 dark:text-zinc-100">
        <span className="flex size-4 shrink-0 items-center justify-center [&_svg]:size-4">
          {icon}
        </span>
        <span className="truncate">{name}</span>
      </span>
      <span
        className="truncate text-xs text-zinc-600 starting:opacity-0 transition-opacity duration-200 dark:text-zinc-400"
        key={detail}
      >
        {detail}
      </span>
    </div>
  );
}

function Socket({
  id,
  color,
  live,
  aimed,
}: {
  id: string;
  color?: string;
  live: boolean;
  aimed: boolean;
}) {
  return (
    <span
      aria-hidden="true"
      className="absolute top-1/2 left-1.5 flex size-7 -translate-y-1/2 items-center justify-center rounded-full bg-gradient-to-b from-zinc-200 to-zinc-400 shadow-[0_1px_1px_rgba(0,0,0,0.25)] @md:left-3 dark:from-zinc-500 dark:to-zinc-700"
      style={{ "--cable": color ?? "transparent" } as CSSProperties}
    >
      {live ? (
        <span className="absolute inset-0 animate-[patch-arrive_1.9s_ease-out_infinite] rounded-full border-2 border-[var(--cable)] motion-reduce:hidden" />
      ) : null}
      <span
        className={cn(
          "absolute -inset-[3px] rounded-full border-2 border-[var(--cable)] transition-[scale,opacity,border-color] duration-200 ease-out",
          live || aimed ? "opacity-100" : "scale-90 opacity-0",
          aimed && "scale-115"
        )}
      />
      <span className="flex size-[22px] items-center justify-center rounded-full bg-zinc-100 ring-1 ring-black/10 dark:bg-zinc-600 dark:ring-black/30">
        <span
          className="size-3 rounded-full bg-zinc-950 shadow-[inset_0_1px_2px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,255,255,0.6)] dark:shadow-[inset_0_1px_2px_rgba(0,0,0,0.9),0_0.5px_0_rgba(255,255,255,0.25)]"
          data-socket={id}
        />
      </span>
    </span>
  );
}

/** A jack plug pointing right. The cable enters it at 0, 0. */
function Plug({
  id,
  color,
  tipColor,
}: {
  id: string;
  color: string;
  tipColor: string;
}) {
  // The original's own greys, or the same steps worked out from another metal.
  const own = tipColor.toLowerCase() === METAL;
  const tone = (grey: string, share: number, into: string) =>
    own ? grey : `color-mix(in srgb, ${tipColor} ${share}%, ${into})`;
  const dark = `color-mix(in oklab, ${color} 62%, black)`;
  const light = `color-mix(in oklab, ${color} 72%, white)`;
  return (
    <svg
      aria-hidden="true"
      className="absolute top-[22px] left-3 overflow-visible"
      fill="none"
      height="1"
      width="1"
    >
      <rect
        className="fill-black/12 dark:fill-black/45"
        height="17"
        rx="5"
        width="30"
        x="0"
        y="-2"
      />
      <rect
        className="stroke-blue-500 opacity-0 group-focus-visible/plug:opacity-100"
        height="26"
        rx="9"
        strokeWidth="2"
        width="41"
        x="-7"
        y="-13"
      />
      <g data-shaft={id}>
        <rect fill={tipColor} height="7" width="17" x="27" y="-3.5" />
        <path
          d="M44 -3.5h1.5l3 2.2a1.6 1.6 0 0 1 0 2.6l-3 2.2H44z"
          fill={tipColor}
        />
        <rect fill={tone("#eef0f4", 23, "white")} height="2" width="19" x="27" y="-2.6" />
        <rect fill={tone("#8b909b", 76, "black")} height="1.4" width="17" x="27" y="2.1" />
        <rect fill={tone("#1f2024", 17, "black")} height="7" width="1.6" x="36" y="-3.5" />
        <rect fill={tone("#1f2024", 17, "black")} height="7" width="1.6" x="41.4" y="-3.5" />
      </g>
      <path d="M-6 -3.2 4 -5v10L-6 3.2z" fill={dark} />
      <rect fill={dark} height="17" rx="4.5" width="24" x="2" y="-8.5" />
      <rect fill={color} height="14" rx="3.8" width="23" x="2.5" y="-8" />
      <rect fill={light} height="2.2" rx="1.1" width="18" x="5" y="-6.6" />
      {[8.5, 12.5, 16.5].map((x) => (
        <rect
          fill={dark}
          height="13"
          key={x}
          opacity="0.55"
          rx="0.8"
          width="1.6"
          x={x}
          y="-6.5"
        />
      ))}
      <rect fill={tone("#9ca1ac", 85, "black")} height="12" rx="1.4" width="4" x="25" y="-6" />
      <rect fill={tone("#e9ebf0", 31, "white")} height="3" rx="1" width="4" x="25" y="-4.6" />
    </svg>
  );
}
