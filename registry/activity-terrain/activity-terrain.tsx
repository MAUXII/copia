"use client";

// Based on Activity Terrain by Kokonut UI (https://kokonutui.com/docs/cards/activity-terrain), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
// The strips that close into one land are after GitHub Terrain by Enzo Manuel Mangano (https://www.spottedinprod.com/reactiive).

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const DAYS = 7;
const GAP = 0.18;
// Tallest column, in cells.
const MAX_HEIGHT = 4.2;
const DEG = Math.PI / 180;
// Tilt of the terrain view; flat is looking straight down.
const PITCH_TERRAIN = 56 * DEG;
const YAW_TERRAIN = 18 * DEG;
// How far it turns before the edges start pulling back.
const YAW_LIMIT = 38 * DEG;
const PITCH_LIMIT = 66 * DEG;
// Drag, in radians per px.
const DRAG_YAW = 0.32 * DEG;
const DRAG_PITCH = 0.36 * DEG;
// Spin keeps going after a flick and slows on this half-life, in seconds.
const SPIN_HALF_LIFE = 0.16;
// The speed that coasts from straight on to the terrain's resting turn.
const SPIN_IN = (YAW_TERRAIN * Math.LN2) / SPIN_HALF_LIFE;
// Springs, per second squared and per second.
const PITCH_STIFFNESS = 140;
const PITCH_DAMPING = 2 * Math.sqrt(PITCH_STIFFNESS);
const EDGE_STIFFNESS = 180;
const BUMP_STIFFNESS = 400;
const BUMP_DAMPING = 2 * Math.sqrt(BUMP_STIFFNESS) * 0.7;
const BUMP = 0.45;
// Columns rise in a wave from where you grabbed; the far end lags by this
// share of the whole rise.
const WAVE = 0.7;
const PADDING = 28;
// One press of Shift and an arrow turns it this far.
const KEY_TURN = 10 * DEG;
const REST_EPSILON = 0.0005;
// Cells of air between two strips of a flat board. It closes as the board rises.
const SEAM = 1.7;
const LABELS = ["Mon", "", "Wed", "", "Fri", "", ""];

export interface ActivityTerrainProps {
  /** Count per day, oldest first. */
  data: number[];
  /** The day of the last value, as YYYY-MM-DD. */
  endDate: string;
  /** Accessible name of the board. */
  label?: string;
  /** Show the Less to More key under the board. */
  legend?: boolean;
  /** Weeks in one strip, such as 53. A longer history folds into strips, one under the other, that close up into one land. By default all weeks stand in one strip. */
  wrap?: number;
  /** What is counted, in the singular. */
  unit?: string;
  /** The plural of `unit`. By default it adds an s. */
  unitPlural?: string;
  /** Controlled view: true is the flat heatmap, false the terrain. */
  flat?: boolean;
  /** Start in the flat, heatmap view. */
  defaultFlat?: boolean;
  /** Called when a button or a throw changes the view. */
  onFlatChange?: (flat: boolean) => void;
  /** Colour of the busiest days; the steps below it are mixed from it. By default near black, near white in the dark theme. */
  color?: string;
  /** Colour of a day with nothing in it. */
  emptyColor?: string;
  /** Colour of the day being read. By default emerald. */
  accentColor?: string;
  /** Classes for the card. */
  className?: string;
}

interface Cell {
  index: number;
  col: number;
  /** Counted through all strips. */
  row: number;
  strip: number;
  count: number;
  level: number;
  height: number;
  date: Date;
}

interface Pose {
  yaw: number;
  pitch: number;
  scale: number;
  cx: number;
  cy: number;
}

type Rgb = [number, number, number];

interface Palette {
  levels: Rgb[];
  accent: Rgb;
  text: string;
  font: string;
}

const clamp = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));

// A gentle overshoot, so each column pops as it lands.
function easeOutBack(t: number) {
  const c = 1.4;
  const u = t - 1;
  return 1 + (c + 1) * u * u * u + c * u * u;
}

// Resistance past an edge: the further out, the less it moves.
function rubber(value: number, min: number, max: number) {
  if (value < min) {
    return min - 0.18 * (1 - Math.exp((value - min) / 0.18));
  }
  if (value > max) {
    return max + 0.18 * (1 - Math.exp((max - value) / 0.18));
  }
  return value;
}

function parseDay(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function buildCells(data: number[], endDate: string, wrap: number) {
  const end = parseDay(endDate);
  const start = new Date(end.getTime() - (data.length - 1) * 86_400_000);
  // Rows run Monday to Sunday.
  const offset = (start.getUTCDay() + 6) % 7;
  const max = Math.max(1, ...data);
  return data.map((count, index): Cell => {
    const slot = index + offset;
    const norm = count / max;
    const week = Math.floor(slot / DAYS);
    const strip = Math.floor(week / wrap);
    return {
      index,
      col: week % wrap,
      row: (slot % DAYS) + strip * DAYS,
      strip,
      count,
      level: count === 0 ? 0 : Math.ceil(norm * 4),
      height: 0.06 + norm ** 0.85 * MAX_HEIGHT,
      date: new Date(start.getTime() + index * 86_400_000),
    };
  });
}

/** Paints one pixel to read a colour, so any CSS colour works, mixes included. */
function toRgb(value: string): Rgb {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return [136, 136, 136];
  }
  ctx.fillStyle = "#888888";
  ctx.fillStyle = value.trim();
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b];
}

function shade([r, g, b]: Rgb, amount: number) {
  const k = 1 - amount;
  return `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;
}

function readPalette(node: HTMLElement): Palette {
  const style = getComputedStyle(node);
  const read = (name: string) => style.getPropertyValue(name) || "#888888";
  return {
    levels: [0, 1, 2, 3, 4].map((l) => toRgb(read(`--terrain-${l}`))),
    accent: toRgb(read("--terrain-accent")),
    text: read("--terrain-text"),
    font: style.fontFamily,
  };
}

function project(pose: Pose, x: number, y: number, z: number) {
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  const xr = x * cos - z * sin;
  const zr = x * sin + z * cos;
  return [
    pose.cx + xr * pose.scale,
    pose.cy +
      (zr * Math.cos(pose.pitch) - y * Math.sin(pose.pitch)) * pose.scale,
  ];
}

/** The faces of one column that face the camera, top last. */
function visibleFaces(
  pose: Pose,
  x0: number,
  z0: number,
  h: number
): { points: number[][]; tone: number }[] {
  const x1 = x0 + 1 - GAP;
  const z1 = z0 + 1 - GAP;
  const p = (x: number, y: number, z: number) => project(pose, x, y, z);
  const faces: { points: number[][]; tone: number }[] = [];
  const sin = Math.sin(pose.yaw);
  const cos = Math.cos(pose.yaw);
  if (h > 0.02 && pose.pitch > 0.01) {
    // Of the four walls, the ones whose outward side points at the camera.
    if (cos > 0) {
      faces.push({
        points: [p(x0, 0, z1), p(x1, 0, z1), p(x1, h, z1), p(x0, h, z1)],
        tone: 0.22,
      });
    } else {
      faces.push({
        points: [p(x0, 0, z0), p(x1, 0, z0), p(x1, h, z0), p(x0, h, z0)],
        tone: 0.22,
      });
    }
    if (sin > 0.001) {
      faces.push({
        points: [p(x1, 0, z0), p(x1, 0, z1), p(x1, h, z1), p(x1, h, z0)],
        tone: 0.38,
      });
    } else if (sin < -0.001) {
      faces.push({
        points: [p(x0, 0, z0), p(x0, 0, z1), p(x0, h, z1), p(x0, h, z0)],
        tone: 0.38,
      });
    }
  }
  faces.push({
    points: [p(x0, h, z0), p(x1, h, z0), p(x1, h, z1), p(x0, h, z1)],
    tone: 0,
  });
  return faces;
}

function inside(points: number[][], x: number, y: number) {
  let hit = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      hit = !hit;
    }
  }
  return hit;
}

function polygon(ctx: CanvasRenderingContext2D, points: number[][]) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
}

const formatDay = (date: Date, year: boolean) =>
  date.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
    timeZone: "UTC",
  });
const formatMonth = (date: Date) =>
  date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" });

export function ActivityTerrain({
  data,
  endDate,
  label = "Activity",
  legend = true,
  wrap = Number.POSITIVE_INFINITY,
  unit = "contribution",
  unitPlural = `${unit}s`,
  flat: flatProp,
  defaultFlat = false,
  onFlatChange,
  color,
  emptyColor,
  accentColor,
  className,
}: ActivityTerrainProps) {
  const strip = Math.max(4, Math.round(wrap)) || 4;
  const cells = useMemo(
    () => buildCells(data, endDate, strip),
    [data, endDate, strip]
  );
  const strips = (cells.at(-1)?.strip ?? 0) + 1;
  const allWeeks = (strips > 1 ? (strips - 1) * strip : 0) + (cells.at(-1)?.col ?? 0) + 1;
  const weeks = Math.min(strip, allWeeks);
  const rows = strips * DAYS;
  const total = useMemo(() => data.reduce((sum, n) => sum + n, 0), [data]);
  const [internalFlat, setInternalFlat] = useState(defaultFlat);
  const flat = flatProp ?? internalFlat;
  const [activeIndex, setActiveIndex] = useState(-1);
  const active = cells[activeIndex];
  const [dragging, setDragging] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paletteRef = useRef<Palette | null>(null);
  const sim = useRef({
    yaw: 0,
    yawSpeed: 0,
    // The intro tilts it up from flat once it's on screen.
    pitch: 0,
    pitchSpeed: 0,
    pitchTarget: flat ? 0 : PITCH_TERRAIN,
    bumps: new Float64Array(cells.length),
    bumpSpeeds: new Float64Array(cells.length),
    hovered: -1,
    origin: { col: 0, row: 3 },
    width: 0,
    height: 0,
    dpr: 1,
    drag: null as null | {
      id: number;
      x: number;
      y: number;
      yaw: number;
      pitch: number;
      moved: boolean;
      samples: { t: number; x: number; y: number }[];
    },
    raf: 0,
    last: 0,
    visible: false,
    started: false,
    reduceMotion: false,
  });
  const cellsRef = useRef(cells);
  cellsRef.current = cells;
  if (sim.current.bumps.length !== cells.length) {
    sim.current.bumps = new Float64Array(cells.length);
    sim.current.bumpSpeeds = new Float64Array(cells.length);
  }

  // How deep the board is, and how far down it a cell lies. The seams close as it rises.
  const depthOf = useCallback(
    (lift: number) => rows + (strips - 1) * SEAM * (1 - clamp(lift, 0, 1)),
    [rows, strips]
  );
  const zOf = useCallback(
    (cell: Cell, lift: number) =>
      cell.row +
      cell.strip * SEAM * (1 - clamp(lift, 0, 1)) -
      depthOf(lift) / 2,
    [depthOf]
  );

  // How tall each column stands right now: the rise travels as a wave out
  // from the origin, and each column overshoots a touch as it lands.
  const columnHeight = useCallback(
    (cell: Cell, lift: number) => {
      const s = sim.current;
      const span = Math.hypot(weeks, rows) || 1;
      const d =
        Math.hypot(cell.col - s.origin.col, cell.row - s.origin.row) / span;
      const local = clamp(lift * (1 + WAVE) - d * WAVE, 0, 1);
      return cell.height * easeOutBack(local) + s.bumps[cell.index];
    },
    [rows, weeks]
  );

  const pose = useCallback((): Pose & { lift: number } => {
    const s = sim.current;
    const lift = clamp(s.pitch / PITCH_TERRAIN, 0, 1.2);
    // Fit the whole board, at its current turn and tilt, into the canvas.
    const w = weeks;
    const deep = depthOf(lift);
    const corners = [
      [0, 0],
      [w, 0],
      [0, deep],
      [w, deep],
    ];
    const probe: Pose = { yaw: s.yaw, pitch: s.pitch, scale: 1, cx: 0, cy: 0 };
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const [x, z] of corners) {
      for (const y of [0, MAX_HEIGHT * Math.min(lift, 1)]) {
        const [px, py] = project(probe, x - w / 2, y, z - deep / 2);
        minX = Math.min(minX, px);
        maxX = Math.max(maxX, px);
        minY = Math.min(minY, py);
        maxY = Math.max(maxY, py);
      }
    }
    const scale = Math.min(
      (s.width - PADDING * 2) / (maxX - minX),
      (s.height - PADDING * 2) / (maxY - minY)
    );
    return {
      yaw: s.yaw,
      pitch: s.pitch,
      scale,
      cx: s.width / 2 - ((minX + maxX) / 2) * scale,
      cy: s.height / 2 - ((minY + maxY) / 2) * scale + 6,
      lift,
    };
  }, [depthOf, weeks]);

  // Back to front: the further a column's base, the earlier it's drawn.
  const ordered = useCallback(
    (p: Pose & { lift: number }) => {
      const sin = Math.sin(p.yaw);
      const cos = Math.cos(p.yaw);
      const depth = (c: Cell) =>
        (c.col + 0.5 - weeks / 2) * sin + (zOf(c, p.lift) + 0.5) * cos;
      return [...cellsRef.current].sort((a, b) => depth(a) - depth(b));
    },
    [weeks, zOf]
  );

  const drawLabels = useCallback(
    (
      ctx: CanvasRenderingContext2D,
      p: Pose,
      lift: number,
      palette: Palette
    ) => {
      // Labels lie on the ground, so they'd hide behind the columns; they
      // fade out as the terrain rises, and the readout names each day.
      const alpha = clamp(1 - lift * 1.6, 0, 1);
      if (alpha === 0) {
        return;
      }
      const list = cellsRef.current;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = palette.text;
      ctx.font = `11px ${palette.font}`;
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      let month = -1;
      let end = Number.NEGATIVE_INFINITY;
      for (const cell of list) {
        if (cell.row % DAYS !== 0 && cell.index !== 0) {
          continue;
        }
        const top = zOf({ ...cell, row: cell.strip * DAYS }, lift);
        // Every strip starts with its year.
        if (strips > 1 && cell.col === 0) {
          const [x, y] = project(p, -weeks / 2, 0, top - 0.75);
          // The first week can still lie in December, so the middle of the strip decides.
          const middle = new Date(cell.date.getTime() + (weeks / 2) * 7 * 86_400_000);
          const year = `${middle.getUTCFullYear()}`;
          ctx.fillText(year, x, y);
          end = x + ctx.measureText(year).width;
          month = cell.date.getUTCMonth();
          continue;
        }
        const m = cell.date.getUTCMonth();
        if (m !== month && cell.col < weeks - 1) {
          month = m;
          const [x, y] = project(p, cell.col - weeks / 2, 0, top - 0.75);
          // A small board has no room for all of them.
          if (strips > 1 && x < end + 7) {
            continue;
          }
          ctx.fillText(formatMonth(cell.date), x, y);
          end = x + ctx.measureText(formatMonth(cell.date)).width;
        }
      }
      ctx.textAlign = "right";
      for (let row = 0; row < DAYS; row++) {
        // A folded board is too dense for the days of the week.
        if (LABELS[row] && strips === 1) {
          const [x, y] = project(p, -0.35 - weeks / 2, 0, row + 0.4 - DAYS / 2);
          ctx.fillText(LABELS[row], x, y);
        }
      }
      ctx.globalAlpha = 1;
    },
    [strips, weeks, zOf]
  );

  const draw = useCallback(() => {
    const s = sim.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!(canvas && ctx && s.width)) {
      return;
    }
    // Colours come from CSS, read once per theme rather than every frame.
    paletteRef.current ??= readPalette(canvas);
    const palette = paletteRef.current;
    const p = pose();
    ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
    ctx.clearRect(0, 0, s.width, s.height);
    drawLabels(ctx, p, p.lift, palette);
    ctx.lineJoin = "round";
    for (const cell of ordered(p)) {
      const h = columnHeight(cell, p.lift);
      const color =
        cell.index === s.hovered ? palette.accent : palette.levels[cell.level];
      for (const face of visibleFaces(
        p,
        cell.col - weeks / 2,
        zOf(cell, p.lift),
        h
      )) {
        polygon(ctx, face.points);
        const fill = shade(color, face.tone);
        ctx.fillStyle = fill;
        ctx.fill();
        // A hairline in the same colour closes the seams between faces.
        ctx.strokeStyle = fill;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }
    }
  }, [columnHeight, drawLabels, ordered, pose, weeks, zOf]);

  const hitTest = useCallback(
    (x: number, y: number) => {
      const p = pose();
      const list = ordered(p);
      for (let i = list.length - 1; i >= 0; i--) {
        const cell = list[i];
        const h = columnHeight(cell, p.lift);
        for (const face of visibleFaces(
          p,
          cell.col - weeks / 2,
          zOf(cell, p.lift),
          h
        )) {
          if (inside(face.points, x, y)) {
            return cell;
          }
        }
      }
      return null;
    },
    [columnHeight, ordered, pose, weeks, zOf]
  );

  const stepSprings = useCallback((dt: number) => {
    const s = sim.current;
    let energy = 0;
    if (!s.drag) {
      // Spin coasts, then the edge pulls it back in range.
      s.yawSpeed *= 0.5 ** (dt / SPIN_HALF_LIFE);
      let target = s.yaw;
      if (s.pitchTarget === 0) {
        // Flat is always square on.
        target = 0;
      } else if (s.yaw > YAW_LIMIT) {
        target = YAW_LIMIT;
      } else if (s.yaw < -YAW_LIMIT) {
        target = -YAW_LIMIT;
      }
      if (target !== s.yaw) {
        s.yawSpeed +=
          ((target - s.yaw) * EDGE_STIFFNESS -
            s.yawSpeed * 2 * Math.sqrt(EDGE_STIFFNESS)) *
          dt;
      }
      s.yaw += s.yawSpeed * dt;
      energy = Math.max(energy, Math.abs(s.yawSpeed), Math.abs(target - s.yaw));

      const force =
        (s.pitchTarget - s.pitch) * PITCH_STIFFNESS -
        s.pitchSpeed * PITCH_DAMPING;
      s.pitchSpeed += force * dt;
      s.pitch += s.pitchSpeed * dt;
      energy = Math.max(
        energy,
        Math.abs(s.pitchSpeed),
        Math.abs(s.pitchTarget - s.pitch)
      );
    }
    for (let i = 0; i < s.bumps.length; i++) {
      const target = i === s.hovered && s.pitch > 0.1 ? BUMP : 0;
      s.bumpSpeeds[i] +=
        ((target - s.bumps[i]) * BUMP_STIFFNESS -
          s.bumpSpeeds[i] * BUMP_DAMPING) *
        dt;
      s.bumps[i] += s.bumpSpeeds[i] * dt;
      energy = Math.max(
        energy,
        Math.abs(s.bumpSpeeds[i]) * 0.1,
        Math.abs(target - s.bumps[i])
      );
    }
    return energy;
  }, []);

  const tick = useCallback(
    (now: number) => {
      const s = sim.current;
      s.raf = 0;
      const dt = s.last ? Math.min((now - s.last) / 1000, 1 / 30) : 1 / 60;
      s.last = now;
      const energy = stepSprings(dt);
      draw();
      if ((s.drag || energy > REST_EPSILON) && s.visible) {
        s.raf = requestAnimationFrame(tick);
      } else {
        s.last = 0;
      }
    },
    [draw, stepSprings]
  );

  // Swing round from straight on as it tilts up, coasting to a stop at
  // the resting turn.
  const turnIn = useCallback(() => {
    const s = sim.current;
    if (Math.abs(s.yaw) > 2 * DEG) {
      return;
    }
    if (s.reduceMotion) {
      s.yaw = YAW_TERRAIN;
    } else {
      s.yawSpeed = SPIN_IN;
    }
  }, []);

  const wake = useCallback(() => {
    const s = sim.current;
    if (s.reduceMotion) {
      // No travel: everything lands where it's going.
      s.pitch = s.pitchTarget;
      // Flat is always square on.
      s.yaw = s.pitchTarget === 0 ? 0 : clamp(s.yaw, -YAW_LIMIT, YAW_LIMIT);
      s.pitchSpeed = 0;
      s.yawSpeed = 0;
      s.bumps.fill(0);
      draw();
      return;
    }
    if (!s.raf && s.visible) {
      s.raf = requestAnimationFrame(tick);
    }
  }, [draw, tick]);

  useEffect(() => {
    const s = sim.current;
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const readMotion = () => {
      s.reduceMotion = motion.matches;
      wake();
    };
    s.reduceMotion = motion.matches;
    motion.addEventListener("change", readMotion);
    const resize = new ResizeObserver(([entry]) => {
      s.width = entry.contentRect.width;
      s.height = entry.contentRect.height;
      s.dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(s.width * s.dpr);
      canvas.height = Math.round(s.height * s.dpr);
      draw();
    });
    resize.observe(canvas);

    let onScreen = false;
    const update = () => {
      s.visible = onScreen && !document.hidden;
      if (s.visible) {
        if (!s.started) {
          s.started = true;
          if (s.pitchTarget > 0) {
            turnIn();
          }
        }
        wake();
      } else if (s.raf) {
        cancelAnimationFrame(s.raf);
        s.raf = 0;
        s.last = 0;
      }
    };
    const intersection = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      update();
    });
    intersection.observe(canvas);
    document.addEventListener("visibilitychange", update);

    // Repaint when the theme flips, since the canvas reads its colours.
    const repaint = () => {
      paletteRef.current = null;
      draw();
    };
    const theme = new MutationObserver(repaint);
    // The theme class can sit on any ancestor, not only on <html>.
    for (let el: Element | null = canvas; el; el = el.parentElement) {
      theme.observe(el, {
        attributes: true,
        attributeFilter: ["class", "style", "data-theme"],
      });
    }
    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    scheme.addEventListener("change", repaint);

    return () => {
      resize.disconnect();
      intersection.disconnect();
      theme.disconnect();
      motion.removeEventListener("change", readMotion);
      scheme.removeEventListener("change", repaint);
      document.removeEventListener("visibilitychange", update);
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [draw, turnIn, wake]);

  // New counts repaint, even when the board keeps its size.
  useEffect(() => {
    if (cells.length) {
      wake();
    }
  }, [cells, wake]);

  const requestView = (nextFlat: boolean) => {
    setInternalFlat(nextFlat);
    if (nextFlat !== flat) {
      onFlatChange?.(nextFlat);
    }
  };

  // Travels to the view, from the buttons or from the `flat` prop. A throw has
  // already picked its target, so it only lands here if the parent said no.
  useEffect(() => {
    const s = sim.current;
    const target = flat ? 0 : PITCH_TERRAIN;
    if (dragging || s.pitchTarget === target) {
      return;
    }
    s.origin = { col: flat ? weeks : 0, row: 3 };
    s.pitchTarget = target;
    s.yawSpeed = 0;
    if (!flat) {
      turnIn();
    }
    wake();
  }, [dragging, flat, turnIn, wake, weeks]);

  const localPoint = (event: PointerEvent) => {
    const canvas = canvasRef.current;
    if (!canvas) {
      return { x: 0, y: 0 };
    }
    const rect = canvas.getBoundingClientRect();
    // A parent may scale the card; the board is laid out in its own px.
    const scale = rect.width / canvas.offsetWidth || 1;
    return {
      x: (event.clientX - rect.left) / scale,
      y: (event.clientY - rect.top) / scale,
    };
  };

  const hover = (cell: Cell | null) => {
    const s = sim.current;
    const index = cell ? cell.index : -1;
    if (index !== s.hovered) {
      s.hovered = index;
      setActiveIndex(index);
      if (s.reduceMotion) {
        draw();
      } else {
        wake();
      }
    }
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }
    const s = sim.current;
    if (s.drag) {
      // One finger at a time.
      return;
    }
    const { x, y } = localPoint(event);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Scripted pointers can't be captured; the drag still works.
    }
    const cell = hitTest(x, y);
    if (cell) {
      s.origin = { col: cell.col, row: cell.row };
    }
    s.drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      yaw: s.yaw,
      pitch: s.pitch,
      moved: false,
      samples: [{ t: event.timeStamp, x: event.clientX, y: event.clientY }],
    };
    s.yawSpeed = 0;
    s.pitchSpeed = 0;
    setDragging(true);
    hover(cell);
    wake();
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const s = sim.current;
    const drag = s.drag;
    if (!drag || drag.id !== event.pointerId) {
      if (event.pointerType === "mouse") {
        const { x, y } = localPoint(event);
        hover(hitTest(x, y));
      }
      return;
    }
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) {
      return;
    }
    s.yaw = rubber(drag.yaw + dx * DRAG_YAW, -YAW_LIMIT, YAW_LIMIT);
    s.pitch = rubber(drag.pitch + dy * DRAG_PITCH, 0, PITCH_LIMIT);
    drag.samples.push({
      t: event.timeStamp,
      x: event.clientX,
      y: event.clientY,
    });
    if (drag.samples.length > 5) {
      drag.samples.shift();
    }
    if (s.reduceMotion) {
      draw();
    } else {
      wake();
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const s = sim.current;
    const drag = s.drag;
    if (!drag || drag.id !== event.pointerId) {
      return;
    }
    s.drag = null;
    setDragging(false);
    if (!drag.moved) {
      wake();
      return;
    }
    // Velocity from the last few samples, in px per second.
    const first = drag.samples[0];
    const lastSample = drag.samples.at(-1) ?? first;
    const dt = Math.max((lastSample.t - first.t) / 1000, 0.016);
    const vx = (lastSample.x - first.x) / dt;
    const vy = (lastSample.y - first.y) / dt;
    const recent = event.timeStamp - lastSample.t < 80;
    s.yawSpeed = recent ? vx * DRAG_YAW : 0;
    s.pitchSpeed = recent ? vy * DRAG_PITCH : 0;
    // Land on whichever view the throw is heading for.
    const projected = s.pitch + s.pitchSpeed * 0.15;
    const nextFlat = projected < PITCH_TERRAIN / 2;
    s.pitchTarget = nextFlat ? 0 : PITCH_TERRAIN;
    requestView(nextFlat);
    wake();
  };

  const handlePointerLeave = (event: PointerEvent<HTMLCanvasElement>) => {
    if (!sim.current.drag && event.pointerType === "mouse") {
      hover(null);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLCanvasElement>) => {
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    const move = moves[event.key];
    if (!move) {
      return;
    }
    event.preventDefault();
    if (event.shiftKey) {
      // The keyboard's drag: left and right turn it, up and down tilt it.
      if (move[1]) {
        requestView(move[1] < 0);
      } else if (!flat) {
        const s = sim.current;
        if (s.reduceMotion) {
          s.yaw += move[0] * KEY_TURN;
        } else {
          s.yawSpeed = (move[0] * KEY_TURN * Math.LN2) / SPIN_HALF_LIFE;
        }
        wake();
      }
      return;
    }
    const list = cellsRef.current;
    const current = list[sim.current.hovered] ?? list.at(-1);
    if (!current) {
      return;
    }
    const col = current.col + move[0];
    const row = current.row + move[1];
    const next = list.find((c) => c.col === col && c.row === row);
    hover(next ?? current);
  };

  const counted = (n: number) =>
    `${n.toLocaleString("en-US")} ${n === 1 ? unit : unitPlural}`;
  const span =
    strips > 1 && strip >= 52
      ? `${strips} years`
      : allWeeks === 1
        ? "week"
        : `${allWeeks} weeks`;
  const shown = active ? active.count : total;
  const when = active ? `on ${formatDay(active.date, strips > 1)}` : `in the last ${span}`;

  const colors: Record<string, string> = {};
  if (color) {
    colors["--terrain-4"] = color;
    [15, 38, 70].forEach((share, i) => {
      colors[`--terrain-${i + 1}`] =
        `color-mix(in srgb, var(--terrain-4) ${share}%, var(--terrain-0))`;
    });
  }
  if (emptyColor) {
    colors["--terrain-0"] = emptyColor;
  }
  if (accentColor) {
    colors["--terrain-accent"] = accentColor;
  }

  // The canvas reads its colours once, so a new prop has to say so.
  useEffect(() => {
    paletteRef.current = null;
    draw();
  }, [accentColor, color, draw, emptyColor]);

  return (
    <div
      className={cn(
        "w-full max-w-2xl select-none rounded-[28px] bg-muted text-foreground",
        "[--terrain-0:#e6e6e9] [--terrain-1:#cfcfd4] [--terrain-2:#a1a1aa] [--terrain-3:#52525b] [--terrain-4:#18181b] [--terrain-accent:#10b981] [--terrain-text:#a1a1aa]",
        "dark:[--terrain-0:#343438] dark:[--terrain-1:#4a4a50] dark:[--terrain-2:#77777f] dark:[--terrain-3:#a9a9b2] dark:[--terrain-4:#f4f4f5] dark:[--terrain-accent:#34d399] dark:[--terrain-text:#71717a]",
        className
      )}
      style={colors as CSSProperties}
    >
      <div className="flex items-start justify-between gap-4 px-6 pt-5">
        <p aria-live="polite" className="min-w-0">
          <span className="block font-semibold text-[28px] tabular-nums leading-8 tracking-[-0.03em]">
            {shown.toLocaleString("en-US")}
          </span>{" "}
          <span className="block text-[13px] leading-[1.35] text-muted-foreground">
            {shown === 1 ? unit : unitPlural} {when}
          </span>
        </p>
        <div className="relative grid shrink-0 grid-cols-2 rounded-full bg-foreground/[.07] p-[3px] text-[13px]">
          <span
            aria-hidden="true"
            className={cn(
              "absolute inset-y-[3px] left-[3px] w-[calc(50%-3px)] rounded-full bg-background transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none dark:bg-foreground/15",
              !flat && "translate-x-full"
            )}
          />
          {(
            [
              ["Flat", true],
              ["Terrain", false],
            ] as const
          ).map(([name, value]) => (
            <button
              aria-pressed={flat === value}
              className={cn(
                "relative cursor-pointer rounded-full px-3 py-1 font-semibold tracking-[-0.01em] outline-none [transition:color_.2s_ease-out,scale_.22s_cubic-bezier(.23,1,.32,1)] focus-visible:ring-2 focus-visible:ring-ring active:scale-[.95] motion-reduce:active:scale-100",
                flat === value
                  ? "text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              )}
              key={name}
              onClick={() => flat !== value && requestView(value)}
              type="button"
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      <canvas
        aria-label={`${label}: ${counted(total)} in the last ${span}. Use the arrow keys to read each day, and Shift with the arrow keys to turn it.`}
        className={cn(
          "block h-72 w-full touch-pan-y rounded-b-[28px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
          dragging ? "cursor-grabbing" : "cursor-grab"
        )}
        onBlur={() => {
          // Keyboard reading ends with focus; don't leave a day lit.
          if (!sim.current.drag) {
            hover(null);
          }
        }}
        onKeyDown={handleKeyDown}
        onLostPointerCapture={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerDown={handlePointerDown}
        onPointerLeave={handlePointerLeave}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        ref={canvasRef}
        // Not an image: a screen reader has to pass the arrow keys through.
        role="application"
        tabIndex={0}
      />

      {legend && (
        <div className="flex items-center justify-end gap-1 px-6 pb-5 text-[13px] text-muted-foreground">
          <span className="mr-1">Less</span>
          {[0, 1, 2, 3, 4].map((level) => (
            <span
              className="size-2.5 rounded-[3px]"
              key={level}
              style={{ background: `var(--terrain-${level})` }}
            />
          ))}
          <span className="ml-1">More</span>
        </div>
      )}
    </div>
  );
}
