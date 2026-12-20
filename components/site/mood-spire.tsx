/* eslint-disable */
"use client";
// Mood Spire, by Originkit. Delivered by Originkit (stack: nextjs) and adapted
// for Copia's hero: a "⌘" legend, keys held down from outside (down), a
// transparent mode and a tap callback. Every change is marked "Copia:".

const RenderTarget = {
  current: () => "preview",
  hasRestrictions: () => false,
  canvas: "canvas",
  export: "export",
  preview: "preview",
  thumbnail: "thumbnail",
};

// Copia: "framer-motion" swapped for "motion/react" (same API).
import { animate } from "motion/react"
import type { AnimationPlaybackControls, Transition, ValueAnimationTransition } from "motion/react"
import { useEffect, useRef, useState } from "react"
import type { CSSProperties } from "react"
import * as THREE from "three"

/* ------------------------------------------------------------------ *
 *  MoodSpire
 *
 *  A column of oversized keycaps standing in the dark, spelling a mood
 *  in a chunky pixel face: white caps with black legends, a cobalt cap
 *  of clear plastic you can see the cross stem through, and a lime cap
 *  lit from inside with a pixel smile. Each colour spills onto the walls
 *  of the caps beside it, the brightest caps bloom into the dark, and
 *  the caps lean a few degrees each, set down by hand.
 *
 *  Built after a "i / feel / so / :)" keycap render (736 x 1308).
 *  Measured off it and kept as the defaults:
 *    - framing: the column fills 80% of the frame's height; the caps'
 *      faces sit square to the lens with no visible perspective between
 *      the top and the bottom one, so the lens is long (6 deg);
 *    - pitch 262 px with a 7 px gap; the dish edge sits at 0.745 of the outline;
 *    - the hand-set lean of each cap, read off how far its top face sits
 *      from the middle of its outline (SCATTER);
 *    - Cherry-style caps: a cylindrical dish, scooped front to back, its
 *      far slope falling into shade under a low key light from the upper
 *      right, which also burns the walls white and throws a wedge of
 *      shadow from each cap onto the top wall of the one below;
 *    - legends in a bold 5 x 7 pixel face with cells 1.36 times wider
 *      than tall, 0.022 of a pitch high, the smile on a coarser grid of
 *      its own; colour bounce from the cobalt and lime caps onto the
 *      walls that face them.
 *
 *  HOW IT IS MADE
 *    Plain three.js. Each cap is one smooth lofted mesh (CitronLegend's
 *    loft: a rounded foot, rounded-square rings up the bulging wall, a
 *    rolled edge, a dished top). Legends are a grid of cells the material
 *    reads exactly from the cap's own object-space position, so they stay
 *    as sharp as pixel art at any size; solid caps carry a fine PBT grain
 *    in their surface. Glass caps are a transmissive shell over an inner
 *    wall, the cross stem and a dark switch, lit from inside by the light
 *    the plastic lets through. Bounce is faked in the
 *    material: a wall facing a neighbour picks up that neighbour's
 *    colour, strongest low down where they nearly touch. Post is a
 *    three-level bloom, tone mapping on the brightest channel (so the
 *    lime keeps its hue), vignette and grain.
 *
 *  Arrangement and view
 *    Column, Row or Square (four caps make a 2 x 2). View turns the whole
 *    arrangement, looks at it from any side, and slides it in the frame.
 *
 *  Interaction
 *    Hover   the cap under the pointer dips; the view leans toward it.
 *    Press   it goes all the way down and springs back; lit caps flare.
 *    Mood    tapping the face key flips the mood: a wave sweeps down the
 *            face and rebuilds the smile into a frown pixel by pixel, the
 *            cap hops and wiggles, cools into Sad Color, dims and droops
 *            into its switch; tap again to cheer it up. The Mood control
 *            sets it from the panel.
 *    Glint   a small light hangs over the pointer, so the gloss on the
 *            caps slides as it moves.
 *    Idle    every few seconds the keys type themselves, in order.
 *
 *  Frames are paced: 60 fps while anything moves, none once settled.
 *
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 736
 * @framerIntrinsicHeight 1308
 * ------------------------------------------------------------------ */

/* ----------------------------------------------------------- types */

export type MoodSpireFinish = "solid" | "glass" | "glow"
export type MoodSpireLayout = "column" | "row" | "square"

export interface MoodSpireKey {
    /** Printed on the cap's top. ":)" or ":(" makes a face key that shows the mood; "<3" prints a heart. */
    legend: string
    /** Solid plastic, clear plastic showing the stem, or lit from inside. */
    finish: MoodSpireFinish
    /** The cap's own colour; empty follows Colors for its finish. */
    color: string
    /** Colour of the legend; empty follows Colors for its finish. */
    ink: string
}

export interface MoodSpireColors {
    /** Solid caps. */
    solid: string
    /** Glass caps. */
    glass: string
    /** Glow caps (a face key fades from this to Sad Color). */
    glow: string
    /** Legends on solid and glow caps. */
    ink: string
    /** Legends on glass caps. */
    glassInk: string
}

export interface MoodSpireView {
    /** °: turns the whole arrangement in the frame. */
    rotate: number
    /** °: looks at the caps from below (+) or above (-), showing those walls. */
    tilt: number
    /** °: looks at the caps from the right (+) or left (-). */
    turn: number
    /** %: moves the arrangement across the frame (+ right). */
    offsetX: number
    /** %: moves the arrangement down the frame (+ down). */
    offsetY: number
}

export interface MoodSpireMood {
    /** What the face keys show. */
    mood: "happy" | "sad"
    /** The colour a face key turns when sad. */
    sadColor: string
    /** Tapping a face key flips the mood. */
    toggle: boolean
}

export interface MoodSpireAdvanced {
    scatter: number
    dish: number
    texture: number
    lens: number
    lightTurn: number
    lightHeight: number
    exposure: number
    bounce: number
    bloom: number
    vignette: number
    grain: number
}

export interface MoodSpireProps {
    /** One cap per item, top to bottom (left to right in a row). */
    keys?: Partial<MoodSpireKey>[]
    /** The dark the caps stand in. */
    background?: string
    /** Stack the caps in a column, a row, or a square block. */
    layout?: MoodSpireLayout
    /** 0-10: gap between neighbouring caps. */
    spacing?: number
    /** %: how big the caps draw in the frame. */
    scale?: number
    /** The angle the caps are seen from and where they sit in the frame. */
    view?: Partial<MoodSpireView>
    /** Cap and legend colours for each finish; a key's own colour overrides them. */
    colors?: Partial<MoodSpireColors>
    /** 0-10: how brightly Glow caps light up and spill colour. */
    glow?: number
    /** s: wait before the caps drop into place. */
    delay?: number
    /** 0-10: how far a cap travels under the pointer. */
    press?: number
    /** 0-10: how far the column leans toward the pointer. */
    parallax?: number
    /** The face keys' mood: a smile or a frown, and the colour that goes with it. */
    mood?: Partial<MoodSpireMood>
    /** 0-10: tempo of the idle typing run; 0 leaves the keys alone. */
    speed?: number
    /** Drives the entrance: each cap drops in from the lens on it, top first. */
    transition?: Transition
    advanced?: Partial<MoodSpireAdvanced>
    /** Copia: draw with a transparent background (Background, vignette and grain are skipped). */
    transparent?: boolean
    /** Copia: called with the cap's index when a cap is tapped. */
    onKeyPress?: (index: number) => void
    /** Copia: indices of the caps held all the way down, driven from outside. */
    down?: number[]
    /** Copia: how the caps come in: dropped from the lens (the original) or
     *  popping up out of their switches, one after another. */
    entrance?: "drop" | "rise"
    /** Copia: s between one cap's entrance and the next. */
    stagger?: number
    /** Copia: how big the legends print (1 is the render's size); a long word still fits the cap. */
    legendSize?: number
    style?: CSSProperties
}

/* ----------------------------------------------------------- defaults */

/** The render's keys; their colours come from Colors. */
const DEFAULT_KEYS: Partial<MoodSpireKey>[] = [
    { legend: "i", finish: "solid" },
    { legend: "feel", finish: "glass" },
    { legend: "so", finish: "solid" },
    { legend: ":)", finish: "glow" },
]

const DEFAULT_COLORS: MoodSpireColors = {
    solid: "#C8CED9",
    glass: "#1F44FF",
    glow: "#9CF55A",
    ink: "#0A0A0A",
    glassInk: "#FFFFFF",
}

/** Colours the keys used to carry as their own defaults. Framer stored them
 *  on every key already placed, so a key still holding one of these is
 *  treated as unset and follows Colors; any other colour is the user's. */
const STOCK_COLORS = ["#C8CED9", "#1F44FF", "#9CF55A", "#0A0A0A", "#050505", "#FFFFFF", "#E6E9EF", "#DCE1EA", "#D2D8E2"]

const DEFAULTS = {
    background: "#000000",
    layout: "square" as const,
    spacing: 3,
    scale: 70,
    glow: 1.2,
    delay: 0.2,
    press: 6,
    parallax: 4,
    speed: 5,
}

/** A firm spring with a little bounce: each cap lands like it was dropped
 *  on the switch, and settles. */
const DEFAULT_TRANSITION: Transition = { type: "spring", stiffness: 260, damping: 19, mass: 1 }

const DEFAULT_VIEW: MoodSpireView = { rotate: 0, tilt: 0, turn: 0, offsetX: 0, offsetY: 0 }

/** Rain-cloud blue: the lime cools and dims into it as the face falls. */
const DEFAULT_MOOD: MoodSpireMood = { mood: "happy", sadColor: "#6F86C7", toggle: true }

const DEFAULT_ADVANCED: MoodSpireAdvanced = {
    scatter: 100,
    dish: 10,
    texture: 100,
    lens: 6,
    lightTurn: 60,
    lightHeight: 10,
    exposure: 100,
    bounce: 100,
    bloom: 100,
    vignette: 35,
    grain: 2,
}

/* ----------------------------------------------------------- constants */

/** Cap height and corner radii, in pitches (pitch = 1). */
const CAP_H = 0.5
const R_BASE = 0.14
const R_TOP = 0.15
const EDGE_R = 0.07
/** The rounded foot at the bottom of the wall: the thin lit lip under each
 *  cap in the render. */
const FOOT = 0.018
/** Walls bulge like a sculpted cap: steep at the base, leaning in toward
 *  the top (the half-width runs base to top along t^WALL_BULGE). */
const WALL_BULGE = 1.5
/** Top half-width as a share of the base: the render's dish edge sits at
 *  0.745 of the outline, and the rolled edge runs on past it. */
const TOP_SHARE = 0.82
/** Share of the frame the stack fills along its long side at 100% Scale. */
const FILL = 0.8
/** Each cap's lean, cycled down the stack: [toward x, toward y] in degrees.
 *  Read off the render: "i" and "so" lean left, the cobalt cap stands
 *  straight, the smile leans right; the caps above tip back a hair. */
const SCATTER: [number, number][] = [
    [-9, -0.5],
    [0, 0],
    [-9, -0.5],
    [7, 0],
    [3, -0.5],
    [-5, 0.5],
]
/** Pitches a cap travels at Press 10 (a real switch: 4 mm of a 19 mm pitch). */
const PRESS_TRAVEL = 0.2
/** Seen square from above, a cap travelling away from the lens barely
 *  changes; at full travel it darkens by this share as it sinks into the
 *  shade between its neighbours, and draws in by PRESS_SHRINK, the way it
 *  slips under their rolled edges. Both scale with Press. */
const SINK_SHADE = 0.38
const PRESS_SHRINK = 0.055
/** Entrance: caps start this share of the lens distance nearer, turned a
 *  little, and drop onto their switches one after another. */
const DROP_SHARE = 0.22
const DROP_SPIN = 6
const STAGGER = 0.09
/** Idle typing: lead-in, the beat between keys and how long each is held, in s. */
const TYPE_LEAD = 0.6
const TYPE_BEAT = 0.24
const TYPE_HOLD = 0.13
const TYPE_REST = 2.8
/** Legends: pixel cell height and width in pitches, the widest a legend may
 *  run before its cells shrink, and the smile's own square cells. */
const CELL_H = 0.022
const CELL_W = 0.03
const LEGEND_MAX = 0.86
const GLYPH_CELL = 0.034
/** How far the ink spreads past each printed cell, as a share of a cell. */
const INK_SPREAD = 0.15
/** Mood: seconds for a face to rebuild itself, how far a sad face key's
 *  glow drops, how far it slumps into its switch (share of travel) and
 *  droops forward (°). A flip also makes the cap hop (share of its size)
 *  and wiggle (°). */
const MOOD_SECONDS = 0.6
const SAD_GLOW = 0.45
const SAD_SLUMP = 0.3
const SAD_DROOP = 6
const MOOD_HOP = 0.12
const MOOD_WOBBLE = 8
/** PBT grain: stipples per pitch in the plastic's surface, and how hard
 *  they tilt it at Texture 100%. */
const GRAIN_FREQ = 190
const GRAIN_AMP = 0.025
/** Most device pixels the scene is drawn at; larger frames render below DPR. */
const MAX_PIXELS = 2.4e6
const DEG = Math.PI / 180
const WHITE = new THREE.Color(1, 1, 1)

const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const num = (x: unknown, fallback: number) => (typeof x === "number" && isFinite(x) ? x : fallback)
const str = (x: unknown, fallback: string) => (typeof x === "string" && x ? x : fallback)

/** A key's own colour, or none when it is empty or one of the stock colours. */
const ownColor = (x: unknown) => (typeof x === "string" && x && !STOCK_COLORS.includes(x.toUpperCase()) ? x : "")

/** A partial or empty item still draws: a missing legend or finish falls
 *  back to the default key in the same slot, and colours the key does not
 *  set itself come from Colors for its finish. */
function resolveKeys(list: unknown, colors: MoodSpireColors): MoodSpireKey[] {
    const arr = Array.isArray(list) && list.length ? (list as Partial<MoodSpireKey>[]) : DEFAULT_KEYS
    return arr.map((k, i) => {
        const d = DEFAULT_KEYS[i % DEFAULT_KEYS.length]
        const finish = k?.finish === "solid" || k?.finish === "glass" || k?.finish === "glow" ? k.finish : d.finish ?? "solid"
        return {
            legend: typeof k?.legend === "string" ? k.legend : d.legend ?? "",
            finish,
            color: ownColor(k?.color) || str(colors[finish], DEFAULT_COLORS[finish]),
            ink: ownColor(k?.ink) || (finish === "glass" ? str(colors.glassInk, DEFAULT_COLORS.glassInk) : str(colors.ink, DEFAULT_COLORS.ink)),
        }
    })
}

/* ----------------------------------------------------------- pixel face */

/** 5 x 7 pixel face, rows top to bottom, "#" lit. */
const FONT: Record<string, string> = {
    a: ".....|.....|.###.|....#|.####|#...#|.####",
    b: "#....|#....|#.##.|##..#|#...#|#...#|####.",
    c: ".....|.....|.###.|#....|#....|#...#|.###.",
    d: "....#|....#|.##.#|#..##|#...#|#...#|.####",
    e: ".....|.....|.###.|#...#|#####|#....|.###.",
    f: "..##.|.#..#|.#...|###..|.#...|.#...|.#...",
    g: ".....|.####|#...#|#...#|.####|....#|.###.",
    h: "#....|#....|#.##.|##..#|#...#|#...#|#...#",
    i: "..#..|.....|.##..|..#..|..#..|..#..|#####",
    j: "...#.|.....|..##.|...#.|...#.|#..#.|.##..",
    k: "#....|#....|#..#.|#.#..|##...|#.#..|#..#.",
    l: ".##..|..#..|..#..|..#..|..#..|..#..|#####",
    m: ".....|.....|##.#.|#.#.#|#.#.#|#...#|#...#",
    n: ".....|.....|#.##.|##..#|#...#|#...#|#...#",
    o: ".....|.....|.###.|#...#|#...#|#...#|.###.",
    p: ".....|.....|####.|#...#|####.|#....|#....",
    q: ".....|.....|.##.#|#..##|.####|....#|....#",
    r: ".....|.....|#.##.|##..#|#....|#....|#....",
    s: ".....|.....|.####|#....|.###.|....#|####.",
    t: ".#...|.#...|###..|.#...|.#...|.#..#|..##.",
    u: ".....|.....|#...#|#...#|#...#|#..##|.##.#",
    v: ".....|.....|#...#|#...#|#...#|.#.#.|..#..",
    w: ".....|.....|#...#|#...#|#.#.#|#.#.#|.#.#.",
    x: ".....|.....|#...#|.#.#.|..#..|.#.#.|#...#",
    y: ".....|.....|#...#|#...#|.####|....#|.###.",
    z: ".....|.....|#####|...#.|..#..|.#...|#####",
    A: ".###.|#...#|#...#|#####|#...#|#...#|#...#",
    B: "####.|#...#|#...#|####.|#...#|#...#|####.",
    C: ".###.|#...#|#....|#....|#....|#...#|.###.",
    D: "####.|#...#|#...#|#...#|#...#|#...#|####.",
    E: "#####|#....|#....|####.|#....|#....|#####",
    F: "#####|#....|#....|####.|#....|#....|#....",
    G: ".###.|#...#|#....|#.###|#...#|#...#|.####",
    H: "#...#|#...#|#...#|#####|#...#|#...#|#...#",
    I: ".###.|..#..|..#..|..#..|..#..|..#..|.###.",
    J: "..###|...#.|...#.|...#.|...#.|#..#.|.##..",
    K: "#...#|#..#.|#.#..|##...|#.#..|#..#.|#...#",
    L: "#....|#....|#....|#....|#....|#....|#####",
    M: "#...#|##.##|#.#.#|#.#.#|#...#|#...#|#...#",
    N: "#...#|#...#|##..#|#.#.#|#..##|#...#|#...#",
    O: ".###.|#...#|#...#|#...#|#...#|#...#|.###.",
    P: "####.|#...#|#...#|####.|#....|#....|#....",
    Q: ".###.|#...#|#...#|#...#|#.#.#|#..#.|.##.#",
    R: "####.|#...#|#...#|####.|#.#..|#..#.|#...#",
    S: ".####|#....|#....|.###.|....#|....#|####.",
    T: "#####|..#..|..#..|..#..|..#..|..#..|..#..",
    U: "#...#|#...#|#...#|#...#|#...#|#...#|.###.",
    V: "#...#|#...#|#...#|#...#|#...#|.#.#.|..#..",
    W: "#...#|#...#|#...#|#.#.#|#.#.#|#.#.#|.#.#.",
    X: "#...#|#...#|.#.#.|..#..|.#.#.|#...#|#...#",
    Y: "#...#|#...#|.#.#.|..#..|..#..|..#..|..#..",
    Z: "#####|....#|...#.|..#..|.#...|#....|#####",
    "0": ".###.|#...#|#..##|#.#.#|##..#|#...#|.###.",
    "1": "..#..|.##..|..#..|..#..|..#..|..#..|.###.",
    "2": ".###.|#...#|....#|...#.|..#..|.#...|#####",
    "3": "#####|...#.|..#..|...#.|....#|#...#|.###.",
    "4": "...#.|..##.|.#.#.|#..#.|#####|...#.|...#.",
    "5": "#####|#....|####.|....#|....#|#...#|.###.",
    "6": "..##.|.#...|#....|####.|#...#|#...#|.###.",
    "7": "#####|....#|...#.|..#..|.#...|.#...|.#...",
    "8": ".###.|#...#|#...#|.###.|#...#|#...#|.###.",
    "9": ".###.|#...#|#...#|.####|....#|...#.|.##..",
    "!": "..#..|..#..|..#..|..#..|..#..|.....|..#..",
    "?": ".###.|#...#|....#|...#.|..#..|.....|..#..",
    ".": ".....|.....|.....|.....|.....|.##..|.##..",
    ",": ".....|.....|.....|.....|.##..|..#..|.#...",
    "'": "..#..|..#..|.#...|.....|.....|.....|.....",
    "-": ".....|.....|.....|#####|.....|.....|.....",
    ":": ".....|.##..|.##..|.....|.##..|.##..|.....",
    "+": ".....|..#..|..#..|#####|..#..|..#..|.....",
    "#": ".#.#.|.#.#.|#####|.#.#.|#####|.#.#.|.#.#.",
    "@": ".###.|#...#|#.###|#.#.#|#.###|#....|.####",
    "&": ".##..|#..#.|#.#..|.#...|#.#.#|#..#.|.##.#",
    "/": ".....|....#|...#.|..#..|.#...|#....|.....",
    "(": "...#.|..#..|.#...|.#...|.#...|..#..|...#.",
    ")": ".#...|..#..|...#.|...#.|...#.|..#..|.#...",
    "*": ".....|..#..|#.#.#|.###.|#.#.#|..#..|.....",
}

/** The render's smile, traced cell by cell: two arched eyes over a stepped
 *  grin, on a 13 x 10 grid. */
const SMILE = [
    ".###.....###.",
    "#...#...#...#",
    "#...#...#...#",
    ".............",
    ".............",
    "#...........#",
    "#...........#",
    ".#.........#.",
    "..#.......#..",
    "...#######...",
].join("|")

/** Its sad twin on the same grid, so the face can rebuild itself cell by
 *  cell: brows raised at their inner ends over a downturned mouth. */
const FROWN = [
    "....#...#....",
    "..##.....##..",
    "##.........##",
    ".............",
    ".............",
    ".............",
    "...#######...",
    "..#.......#..",
    ".#.........#.",
    "#...........#",
].join("|")

/** Copia: the command key on a finer grid of its own, so its four loops
 *  read as loops and it sits as small as a printed modifier legend. */
const CMD = [
    ".#.....#.",
    "#.#...#.#",
    ".#######.",
    "..#...#..",
    "..#...#..",
    "..#...#..",
    ".#######.",
    "#.#...#.#",
    ".#.....#.",
].join("|")
const CMD_CELL = 0.012

const HEART = [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."].join("|")

const SMILES = [":)", ":-)", "☺", "🙂", "😊", "^^"]
const FROWNS = [":(", ":-(", "☹", "☹️", "🙁", "😞", "😢"]
const HEARTS = ["<3", "♥", "❤", "❤️"]

/** A face legend makes a mood key: it shows the mood and can flip it. */
const isFace = (legend: string) => {
    const t = legend.trim()
    return SMILES.includes(t) || FROWNS.includes(t)
}

/** Lit cells of one bitmap, as [col, row]. */
const cellsOf = (bitmap: string): [number, number][] => {
    const out: [number, number][] = []
    bitmap.split("|").forEach((row, y) => {
        for (let x = 0; x < row.length; x++) if (row[x] === "#") out.push([x, y])
    })
    return out
}

/**
 * A legend as a grid of cells, which the material reads exactly (nearest),
 * so the print stays as sharp as pixel art at any size instead of blurring
 * grey the way a shrunken texture does. Letters run proportionally (each
 * glyph as wide as its lit columns, one cell apart); the grid is cut to the
 * ink's own bounds, so it centres on the ink as the render centres every
 * legend. A face carries both moods in one grid.
 */
function buildGlyph(legend: string, size = 1) {
    const text = legend.trim()
    if (!text) return null
    const happy: [number, number][] = []
    let sad: [number, number][] | null = null
    let cw = CELL_W
    let ch = CELL_H
    if (isFace(text)) {
        happy.push(...cellsOf(SMILE))
        sad = cellsOf(FROWN)
        cw = ch = GLYPH_CELL
    } else if (text === "⌘") {
        happy.push(...cellsOf(CMD))
        cw = ch = CMD_CELL
    } else if (HEARTS.includes(text)) {
        happy.push(...cellsOf(HEART))
        cw = ch = GLYPH_CELL
    } else {
        let x = 0
        for (const c of Array.from(text)) {
            if (c === " ") {
                x += 3
                continue
            }
            const g = FONT[c] ?? FONT[c.toLowerCase()] ?? FONT[c.toUpperCase()]
            if (!g) continue
            const lit = cellsOf(g)
            if (!lit.length) continue
            const c0 = Math.min(...lit.map((p) => p[0]))
            const c1 = Math.max(...lit.map((p) => p[0]))
            lit.forEach(([cx, cy]) => happy.push([x + cx - c0, cy]))
            x += c1 - c0 + 2
        }
    }
    if (!happy.length) return null
    const all = sad ? happy.concat(sad) : happy
    const x0 = Math.min(...all.map((p) => p[0]))
    const x1 = Math.max(...all.map((p) => p[0])) + 1
    const y0 = Math.min(...all.map((p) => p[1]))
    const y1 = Math.max(...all.map((p) => p[1])) + 1
    const cols = x1 - x0
    const rows = y1 - y0
    // a long word shrinks to fit the cap rather than running off it
    // (Copia: after Legend Size has grown it)
    const fit = Math.min(Math.max(0.1, size), LEGEND_MAX / (cols * cw))
    const data = new Uint8Array(cols * rows * 4)
    const put = (cells: [number, number][], channel: number) =>
        cells.forEach(([x, y]) => {
            data[((y - y0) * cols + (x - x0)) * 4 + channel] = 255
        })
    put(happy, 0)
    put(sad ?? happy, 1)
    // grid size in cells, one cell's size in pitches, and RGBA per cell
    // (top row first): R lit when happy, G lit when sad
    return { cols, rows, cw: cw * fit, ch: ch * fit, data }
}

/* ----------------------------------------------------------- geometry */

interface CapShape {
    /** Half-width at the base and at the top of the wall. */
    base: number
    top: number
    height: number
    dish: number
    /** Walls only, open at the top: the inside of a clear cap. */
    open?: boolean
}

/**
 * One smooth lofted mesh (CitronLegend's loft): rounded-square rings up the
 * tapered wall, round the rolled edge and in across the dished top to the
 * centre. Every ring shares the same perimeter samples, so the cap is one
 * grid and the normals are smooth everywhere, corners and rim included.
 */
function capGeometry(s: CapShape): THREE.BufferGeometry {
    // even spacing round the ring (corners and sides alike), so the dish
    // shades smoothly instead of showing its diagonals under a low light
    const ARC = 12
    const SIDE = 14
    type Pt = { sx: number; sz: number; c: number; s: number }
    const corners: [number, number][] = [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
    ]
    const samples: { a: Pt; b: Pt; t: number }[] = []
    for (let k = 0; k < 4; k++) {
        const [sx, sz] = corners[k]
        const [nx, nz] = corners[(k + 1) % 4]
        for (let q = 0; q <= ARC; q++) {
            const ang = (k + q / ARC) * (Math.PI / 2)
            const p = { sx, sz, c: Math.cos(ang), s: Math.sin(ang) }
            samples.push({ a: p, b: p, t: 0 })
        }
        const endAng = (k + 1) * (Math.PI / 2)
        const a = { sx, sz, c: Math.cos(endAng), s: Math.sin(endAng) }
        const b = { sx: nx, sz: nz, c: Math.cos(endAng), s: Math.sin(endAng) }
        for (let q = 1; q <= SIDE; q++) samples.push({ a, b, t: q / (SIDE + 1) })
    }
    const M = samples.length
    const rings: [number, number, number][] = [] // half-width, corner radius, y
    const ys = s.height - EDGE_R
    // the foot: a quarter-round from under the cap out to the wall
    const foot = s.open ? 0 : FOOT
    for (let q = 0; q < (foot ? 4 : 0); q++) {
        const a = (q / 4) * (Math.PI / 2)
        const inset = foot * (1 - Math.sin(a))
        rings.push([s.base - inset, R_BASE - inset, foot * (1 - Math.cos(a))])
    }
    for (let q = 0; q <= 10; q++) {
        const t = q / 10
        rings.push([lerp(s.base, s.top, Math.pow(t, WALL_BULGE)), lerp(R_BASE, R_TOP, t), foot + t * (ys - foot)])
    }
    for (let q = 1; q <= (s.open ? 0 : 6); q++) {
        const f = (q / 6) * (Math.PI / 2)
        const inset = EDGE_R * (1 - Math.cos(f))
        rings.push([s.top - inset, Math.max(0.01, R_TOP - inset), ys + EDGE_R * Math.sin(f)])
    }
    const h0 = s.top - EDGE_R
    const r0 = R_TOP - EDGE_R
    for (let q = 1; q <= (s.open ? 0 : 22); q++) {
        const f = 1 - q / 22
        rings.push([h0 * f, Math.max(0.001, r0 * f), s.height])
    }
    const pos = new Float32Array(rings.length * M * 3)
    let o = 0
    const at = (p: Pt, h: number, r: number): [number, number] => [p.sx * (h - r) + r * p.c, p.sz * (h - r) + r * p.s]
    rings.forEach(([h, r, y]) => {
        const rr = Math.min(r, h)
        for (const sm of samples) {
            const [ax, az] = at(sm.a, h, rr)
            const [bx, bz] = at(sm.b, h, rr)
            const x = lerp(ax, bx, sm.t)
            const z = lerp(az, bz, sm.t)
            // A cylindrical dish, as on the render's caps (and Cherry-profile
            // caps generally): scooped front to back, straight side to side.
            // The top edge follows the cut, dipping along the left and right
            // sides; the upper wall eases into it so there is no crease.
            let yy = y
            if (!s.open && s.dish > 0) {
                const into = clamp((y - (ys - 0.16)) / 0.16)
                const v = clamp(Math.abs(z) / s.top)
                yy = y - s.dish * (1 - v * v) * into * into
            }
            pos[o++] = x
            pos[o++] = yy
            pos[o++] = z
        }
    })
    const idx: number[] = []
    for (let k = 0; k < rings.length - 1; k++) {
        for (let m = 0; m < M; m++) {
            const a = k * M + m
            const b = k * M + ((m + 1) % M)
            const c = a + M
            const d = b + M
            idx.push(a, c, b, b, c, d)
        }
    }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3))
    geo.setIndex(idx)
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    return geo
}

/* ----------------------------------------------------------- materials */

/** Spliced into MeshPhysicalMaterial: the legend read cell by cell from
 *  object-space position, the PBT grain, inner glow, colour bounce from the
 *  neighbours, the shade of a sunk cap, and full coverage in alpha for the
 *  composite. */
const PRINT_HEAD = /* glsl */ `
varying vec3 vObjP;
varying vec3 vObjN;
uniform sampler2D uGlyph;
uniform vec2 uGrid;
uniform vec2 uCell;
uniform float uMood;
uniform vec3 uInk;
uniform float uInkGlow;
uniform vec3 uGlowCol;
uniform vec3 uNbrUp;
uniform vec3 uNbrDown;
uniform vec3 uNbrLeft;
uniform vec3 uNbrRight;
uniform float uSink;
uniform float uCapH;
uniform float uGrain;
float msHash(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
}
float msNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = mix(mix(msHash(i), msHash(i + vec3(1.0, 0.0, 0.0)), f.x), mix(msHash(i + vec3(0.0, 1.0, 0.0)), msHash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y);
    float b = mix(mix(msHash(i + vec3(0.0, 0.0, 1.0)), msHash(i + vec3(1.0, 0.0, 1.0)), f.x), mix(msHash(i + vec3(0.0, 1.0, 1.0)), msHash(i + vec3(1.0)), f.x), f.y);
    return mix(a, b, f.z);
}
// One printed cell, read exactly. A face holds both moods (R happy, G
// sad). As uMood runs 0 to 1 a wave sweeps down the face, row by row with
// a little scatter; each cell that changes snaps over in its turn and
// flashes on as it goes, so the face rebuilds itself pixel by pixel.
float msCell(vec2 g) {
    if (g.x < 0.0 || g.y < 0.0 || g.x >= uGrid.x || g.y >= uGrid.y) return 0.0;
    vec2 c = floor(g);
    vec4 t = texture2D(uGlyph, (c + 0.5) / uGrid);
    float th = 0.08 + 0.84 * (0.75 * (c.y + 0.5) / uGrid.y + 0.25 * msHash(vec3(c, 7.0)));
    float k = smoothstep(th - 0.07, th + 0.07, uMood);
    float flash = abs(t.r - t.g) * 4.0 * k * (1.0 - k);
    return max(mix(t.r, t.g, k), flash);
}
// The render's print is bold: ink spreads a little past each cell, so a
// one-cell stroke reads about 1.3 cells thick and the strokes join up.
float msInk(vec2 g) {
    const float B = ${INK_SPREAD.toFixed(3)};
    return max(max(msCell(g + vec2(-B, -B)), msCell(g + vec2(B, -B))), max(msCell(g + vec2(-B, B)), msCell(g + vec2(B, B))));
}
`

const PRINT_BODY = /* glsl */ `
float printA = 0.0;
{
    vec3 on = normalize(vObjN);
    // the legend runs onto the rolled edge where a wide word overhangs the dish
    float topW = smoothstep(0.35, 0.7, on.y);
    vec2 g = vObjP.xz / uCell + 0.5 * uGrid;
    // four taps a third of a screen pixel apart: hard cell edges, no stair-steps
    vec2 d = min(fwidth(g) * 0.33, vec2(0.45));
    float a = 0.25 * (msInk(g - d) + msInk(g + vec2(d.x, -d.y)) + msInk(g + vec2(-d.x, d.y)) + msInk(g + d));
    printA = a * topW;
    diffuseColor.rgb = mix(diffuseColor.rgb, uInk, printA);
}
`

const GRAIN_BODY = /* glsl */ `
{
    // PBT grain: a fine stipple in the surface, set in the plastic's own
    // space, faded out before it gets finer than a pixel (it would shimmer)
    vec3 q = vObjP * ${GRAIN_FREQ.toFixed(1)};
    float k = uGrain * (1.0 - smoothstep(1.2, 2.6, length(fwidth(q)))) * (1.0 - printA);
    if (k > 0.0) {
        vec3 jit = vec3(msNoise(q), msNoise(q + 19.7), msNoise(q + 41.3)) - 0.5;
        normal = normalize(normal + jit * k);
    }
}
`

const EMIT_BODY = /* glsl */ `
{
    vec3 on = normalize(vObjN);
    totalEmissiveRadiance += uInk * uInkGlow * printA;
    // lit from inside: the light comes up through the top; the walls,
    // turned away from it, stay the deep shade the render shows
    float wall = 1.0 - smoothstep(0.5, 0.9, on.y);
    totalEmissiveRadiance += uGlowCol * mix(1.0, 0.1, wall) * (1.0 - printA);
    // a neighbour's colour thrown onto the wall facing it, strongest low
    // down where the two caps nearly touch (object +z is down the frame)
    float low = 1.0 - 0.7 * smoothstep(0.0, uCapH, vObjP.y);
    vec3 nb = uNbrDown * smoothstep(0.15, 0.75, on.z) + uNbrUp * smoothstep(0.15, 0.75, -on.z)
            + uNbrRight * smoothstep(0.15, 0.75, on.x) + uNbrLeft * smoothstep(0.15, 0.75, -on.x);
    totalEmissiveRadiance += nb * wall * low;
}
`

const SHADE_BODY = /* glsl */ `
{
    // contact shade low on the walls, and a sunk cap sits in the dark
    float ao = mix(0.6, 1.0, smoothstep(-0.02, uCapH * 0.7, vObjP.y)) * (1.0 - uSink);
    outgoingLight = (outgoingLight - totalEmissiveRadiance) * ao + totalEmissiveRadiance;
}
`

function hookCap(mat: THREE.MeshPhysicalMaterial, uniforms: Record<string, THREE.IUniform>) {
    mat.customProgramCacheKey = () => "moodspire-cap"
    mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, uniforms)
        sh.vertexShader = sh.vertexShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vObjP;\nvarying vec3 vObjN;")
            .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjP = position;\nvObjN = normal;")
        sh.fragmentShader = sh.fragmentShader
            .replace("#include <common>", "#include <common>\n" + PRINT_HEAD)
            .replace("#include <map_fragment>", "#include <map_fragment>\n" + PRINT_BODY)
            .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + GRAIN_BODY)
            .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n" + EMIT_BODY)
            // printed ink is matte against the satin plastic
            .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.75, printA);")
            // the legend is printed on the outside of the plastic: no light through it
            .replace(
                "#include <transmission_fragment>",
                THREE.ShaderChunk.transmission_fragment.replace("material.transmission = transmission;", "material.transmission = transmission * (1.0 - printA);")
            )
            .replace("#include <opaque_fragment>", SHADE_BODY + "\n#include <opaque_fragment>\ngl_FragColor.a = 1.0;")
    }
}

/** A generated studio for reflections. The caps face the lens, so their
 *  walls mirror what lies beside and a little behind them: a tall bright
 *  strip on the key side, a narrower one on the left (the highlight down
 *  the cobalt cap's left wall), a dim one above, and only a faint box at
 *  the lens so the tops stay the matte grey of the render. */
function buildStudio(renderer: THREE.WebGLRenderer) {
    const env = new THREE.Scene()
    env.background = new THREE.Color(0x010101)
    // k > 1 makes a panel brighter than white: the softbox the walls burn in
    const panel = (w: number, h: number, c: number, x: number, y: number, z: number, k = 1) => {
        const mat = new THREE.MeshBasicMaterial({ color: c, side: THREE.DoubleSide })
        mat.color.multiplyScalar(k)
        const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
        m.position.set(x, y, z)
        m.lookAt(0, 0, 0)
        env.add(m)
        return m
    }
    const parts = [
        panel(6, 6, 0x1a1a1a, 0, 0, 8),
        // a small bright box up and to the right of the lens: the crisp
        // highlight that runs along each glossy rolled edge
        panel(2.2, 1.2, 0xffffff, 2.5, 4, 7, 1.6),
        panel(4, 11, 0xffffff, 7, 1.5, -1.5, 12),
        panel(1.4, 9, 0xffffff, -7, 2, -1, 2.5),
        panel(9, 1.6, 0xffffff, 0, 7, -1, 3),
    ]
    const pmrem = new THREE.PMREMGenerator(renderer)
    const rt = pmrem.fromScene(env, 0.04)
    pmrem.dispose()
    parts.forEach((m) => {
        m.geometry.dispose()
        ;(m.material as THREE.Material).dispose()
    })
    return rt
}

/* ----------------------------------------------------------- post */

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

/** Bright pass with a 4-tap Karis-weighted downsample and a soft knee.
 *  The background the scene was cleared to is taken back out first. */
const BRIGHT_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uTexel;
uniform float uThreshold;
uniform vec3 uBgLin;
vec3 tap(vec2 o, inout float wsum) {
    vec4 s = texture2D(uTex, vUv + uTexel * o);
    vec3 c = max(s.rgb - uBgLin * (1.0 - s.a), 0.0);
    float w = 1.0 / (1.0 + max(c.r, max(c.g, c.b)));
    wsum += w;
    return c * w;
}
void main() {
    float ws = 0.0;
    vec3 c = tap(vec2(-0.5, -0.5), ws) + tap(vec2(0.5, -0.5), ws)
           + tap(vec2(-0.5, 0.5), ws) + tap(vec2(0.5, 0.5), ws);
    c /= ws;
    float l = max(c.r, max(c.g, c.b));
    float knee = 0.3;
    float soft = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    float w = max(soft, l - uThreshold) / max(l, 1e-4);
    gl_FragColor = vec4(c * w, 1.0);
}
`

/** 9-tap Gaussian in five fetches, one axis at a time. */
const BLUR_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
void main() {
    vec2 o1 = uStep * 1.3846153846;
    vec2 o2 = uStep * 3.2307692308;
    vec3 c = texture2D(uTex, vUv).rgb * 0.2270270270;
    c += (texture2D(uTex, vUv + o1).rgb + texture2D(uTex, vUv - o1).rgb) * 0.3162162162;
    c += (texture2D(uTex, vUv + o2).rgb + texture2D(uTex, vUv - o2).rgb) * 0.0702702703;
    gl_FragColor = vec4(c, 1.0);
}
`

/** Bloom, exposure and tone mapping on the brightest channel, then — in
 *  display space, so Background shows exactly as picked — the background
 *  behind the caps, vignette and grain. */
const COMPOSITE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform sampler2D uScene;
uniform sampler2D uBloomA;
uniform sampler2D uBloomB;
uniform sampler2D uBloomC;
uniform float uBloom;
uniform float uExposure;
uniform float uVignette;
uniform float uGrain;
uniform float uAspect;
uniform vec3 uBg;
uniform vec3 uBgLin;
uniform float uClear;

vec3 RRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
}
vec3 aces(vec3 c) {
    const mat3 IN = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 OUT = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    c = OUT * RRTAndODTFit(IN * (c / 0.6));
    return clamp(c, 0.0, 1.0);
}
vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

void main() {
    vec4 s = texture2D(uScene, vUv);
    // the scene was cleared to Background; take it back out so the caps are premultiplied
    vec3 lin = max(s.rgb - uBgLin * (1.0 - s.a), 0.0);
    // weighted to the wide levels and held back over the caps themselves: a
    // halo out into the dark, as the render's, not a haze over the legends
    vec3 bloom = texture2D(uBloomA, vUv).rgb * 0.3 + texture2D(uBloomB, vUv).rgb * 0.6 + texture2D(uBloomC, vUv).rgb * 0.9;
    // Copia: in transparent mode the halo fades out before the canvas
    // edge, so a small frame never shows its own rectangle
    float edge = min(min(vUv.x, 1.0 - vUv.x) * uAspect, min(vUv.y, 1.0 - vUv.y));
    bloom *= mix(1.0, smoothstep(0.0, 0.22, edge), uClear);
    lin += bloom * uBloom * mix(1.0, 0.05, s.a);
    lin *= uExposure;
    float m = max(lin.r, max(lin.g, lin.b));
    vec3 c = toSRGB(m > 1e-5 ? lin * (aces(vec3(m)).r / m) : lin);
    c += uBg * (1.0 - s.a) * (1.0 - uClear);
    vec2 cc = (vUv - 0.5) * vec2(uAspect, 1.0);
    float rr = dot(cc, cc) / (0.25 * (uAspect * uAspect + 1.0));
    c *= 1.0 - uVignette * smoothstep(0.2, 1.0, rr);
    float g = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    c += g * uGrain;
    // Copia: transparent mode keeps the caps' coverage; the bloom halo
    // stays premultiplied light added over whatever is behind the canvas
    gl_FragColor = vec4(c, mix(1.0, s.a, uClear));
}
`


/* ----------------------------------------------------------- component */

interface Cap {
    group: THREE.Group
    mesh: THREE.Mesh
    mat: THREE.MeshPhysicalMaterial
    uni: Record<string, THREE.IUniform>
    glyph: THREE.DataTexture
    legend: string
    /** A face key: shows the mood and flips it when tapped. */
    face: boolean
    /** Glass caps only: what the clear plastic shows. */
    inner: THREE.Mesh[]
    innerMats: THREE.Material[]
    /** Glass caps only: the key light let through the plastic, lighting the stem. */
    lamp: THREE.PointLight | null
}

/** Columns and rows of an arrangement: one column, one row, or the squarest block. */
function gridOf(layout: unknown, n: number) {
    const cols = layout === "row" ? n : layout === "square" ? Math.ceil(Math.sqrt(n)) : 1
    return { cols, rows: Math.ceil(n / cols) }
}

/**
 * @framerSupportedLayoutWidth any
 * @framerSupportedLayoutHeight any
 * @framerIntrinsicWidth 736
 * @framerIntrinsicHeight 1308
 */
function __OriginkitBase_MoodSpire({
    keys = [{"legend":"i","finish":"solid"},{"legend":"feel","finish":"glass"},{"legend":"so","finish":"solid"},{"legend":":)","finish":"glow"}],
    background = DEFAULTS.background,
    layout = DEFAULTS.layout,
    spacing = DEFAULTS.spacing,
    scale = DEFAULTS.scale,
    view,
    colors,
    glow = DEFAULTS.glow,
    delay = DEFAULTS.delay,
    press = DEFAULTS.press,
    parallax = DEFAULTS.parallax,
    mood,
    speed = DEFAULTS.speed,
    transition = {"type":"spring","stiffness":260,"damping":19,"mass":1},
    advanced,
    onKeyPress,
    down,
    legendSize = 1,
    entrance = "drop",
    stagger = STAGGER,
    transparent = false,
    style,
}: MoodSpireProps) {
    const viewAt = { ...DEFAULT_VIEW, ...view }
    const moodAt = { ...DEFAULT_MOOD, ...mood }
    const colorsAt = { ...DEFAULT_COLORS, ...colors }
    const adv = { ...DEFAULT_ADVANCED, ...advanced }

    const hostRef = useRef<HTMLDivElement>(null)
    const [ready, setReady] = useState(false)
    const isCanvas = RenderTarget.current() === RenderTarget.canvas

    // Live prop mirror: the loop reads it, so a control change never rebuilds the GL context.
    const live = { keys, background, layout, spacing, scale, view: viewAt, colors: colorsAt, glow, delay, press, parallax, mood: moodAt, speed, transition, adv, isCanvas, onKeyPress, transparent, down, legendSize, entrance, stagger }
    const propsRef = useRef(live)
    propsRef.current = live
    const dirtyRef = useRef(true)
    dirtyRef.current = true

    useEffect(() => {
        const host = hostRef.current
        if (!host) return

        let renderer: THREE.WebGLRenderer
        try {
            // Copia: alpha only in transparent mode
            renderer = new THREE.WebGLRenderer({ antialias: false, alpha: !!propsRef.current.transparent, powerPreference: "low-power" })
        } catch {
            return
        }
        renderer.setPixelRatio(1)
        renderer.shadowMap.enabled = true
        // Filtered PCF: the light grazes the caps, and the wider filter keeps
        // the dishes free of streaks where they curve away from it.
        renderer.shadowMap.type = THREE.PCFShadowMap
        // Shadows are redrawn only when a cap moves, not every frame.
        renderer.shadowMap.autoUpdate = false
        // three clears its transmission pass to half-white whenever the clear
        // alpha is below 1, which would light the cobalt cap from behind. The
        // scene is cleared to Background at alpha 0 (alpha is the caps'
        // coverage, for the composite), so report 1 and let the clear stand.
        renderer.getClearAlpha = () => 1
        const canvas = renderer.domElement
        canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%;display:block"
        host.appendChild(canvas)

        const floatOk = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float")
        const type = floatOk ? THREE.HalfFloatType : THREE.UnsignedByteType
        const postOpts = { type, depthBuffer: false, stencilBuffer: false }
        const rtScene = new THREE.WebGLRenderTarget(1, 1, { type, samples: 4 })
        const rts = Array.from({ length: 6 }, () => new THREE.WebGLRenderTarget(1, 1, postOpts))
        const [rtA, rtB, rtC, rtD, rtE, rtF] = rts

        /* ---- scene */

        const scene = new THREE.Scene()
        const camera = new THREE.PerspectiveCamera(DEFAULT_ADVANCED.lens, 1, 0.5, 400)
        const env = buildStudio(renderer)
        scene.environment = env.texture
        scene.environmentIntensity = 0.35
        // Every cap hangs off one group, so View Rotate turns the arrangement
        // under the light, the way turning the real thing would.
        const stack = new THREE.Group()
        scene.add(stack)

        // Key light low from the right and a little above: right walls burn,
        // tops take half, and each cap shades the top wall of the one below.
        const key = new THREE.DirectionalLight(0xffffff, 17)
        key.castShadow = true
        key.shadow.mapSize.set(2048, 2048)
        key.shadow.bias = -0.0003
        key.shadow.normalBias = 0.03
        key.shadow.radius = 5
        key.shadow.blurSamples = 12
        scene.add(key, key.target)
        // A dim cool fill from the front-left, so the shaded walls keep their form.
        const fill = new THREE.DirectionalLight(0xdfe6ff, 0.8)
        fill.position.set(-4, -1, 6)
        scene.add(fill)
        // A small soft light that hangs over the pointer: as it moves, the
        // gloss on every cap slides with it, the way a lamp moves on plastic.
        const glint = new THREE.PointLight(0xffffff, 0, 2.6, 2)
        glint.position.set(0, 0, CAP_H + 0.9)
        scene.add(glint)

        // Shared by every cap; rebuilt only when Spacing or Dish change.
        let shapeKey = ""
        let shape: CapShape = { base: 0.485, top: 0.485 * TOP_SHARE, height: CAP_H, dish: 0.035 }
        let capGeo = capGeometry(shape)
        let innerGeo = capGeometry({ ...shape, base: shape.base - 0.07, top: shape.top - 0.09, height: CAP_H - 0.06, open: true })
        let housingGeo = capGeometry({ base: shape.base - 0.06, top: shape.base - 0.08, height: 0.12, dish: 0 })
        // The cross stem: a tube with a rolled rim and the "+" slot inside it,
        // and four rounded ribs reaching out to the inner walls. Rounded, so
        // through the plastic they catch the light as the render's do.
        const tubeGeo = new THREE.CylinderGeometry(0.11, 0.11, CAP_H - 0.1, 32, 1, true).translate(0, (CAP_H - 0.1) / 2 - 0.02, 0)
        const rimGeo = new THREE.TorusGeometry(0.11, 0.04, 14, 44).rotateX(Math.PI / 2).translate(0, CAP_H - 0.12, 0)
        const slotGeo = new THREE.CapsuleGeometry(0.03, 0.13, 6, 12).rotateZ(Math.PI / 2).translate(0, CAP_H - 0.16, 0)
        let ribGeo: THREE.BufferGeometry = new THREE.BoxGeometry(1, 1, 1)

        const blankGlyph = new THREE.DataTexture(new Uint8Array(4), 1, 1)
        blankGlyph.needsUpdate = true

        let caps: Cap[] = []
        let capsKey = ""

        const makeInner = (cap: Cap) => {
            const stemMat = new THREE.MeshPhysicalMaterial({ roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2 })
            // the inner walls, seen through the top as a thick frame round the stem
            const shellMat = new THREE.MeshPhysicalMaterial({ roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.6 })
            // the switch under it, pale: seen through the tinted plastic it
            // fills the cap with bright cobalt, and the glossy stem reads
            // darker against it, edged in highlights, as in the render
            const housingMat = new THREE.MeshStandardMaterial({ color: 0xb4bed4, roughness: 0.35 })
            const shell = new THREE.Mesh(innerGeo, shellMat)
            const tube = new THREE.Mesh(tubeGeo, stemMat)
            tube.material.side = THREE.DoubleSide
            const rim = new THREE.Mesh(rimGeo, stemMat)
            const slotA = new THREE.Mesh(slotGeo, stemMat)
            const slotB = new THREE.Mesh(slotGeo, stemMat)
            slotB.rotation.y = Math.PI / 2
            const ribs = [0, 1, 2, 3].map((q) => {
                const r = new THREE.Mesh(ribGeo, stemMat)
                r.rotation.y = (q * Math.PI) / 2
                r.userData.rib = true
                return r
            })
            const housing = new THREE.Mesh(housingGeo, housingMat)
            housing.position.y = -0.14
            cap.inner = [shell, tube, rim, slotA, slotB, ...ribs, housing]
            cap.innerMats = [stemMat, shellMat, housingMat]
            // the glass in front shades nothing: the light is meant to pass
            cap.inner.forEach((m) => {
                m.castShadow = false
                m.receiveShadow = false
                cap.mesh.add(m)
            })
            // The key light comes through the plastic and scatters inside it,
            // so the stem is lit from within, from the key's side. Short
            // reach: it lights this cap's insides and nothing else.
            const lamp = new THREE.PointLight(0xffffff, 2, 0.8, 2)
            lamp.position.set(0.18, CAP_H * 0.92, -0.18)
            cap.mesh.add(lamp)
            cap.lamp = lamp
        }

        const dropInner = (cap: Cap) => {
            cap.inner.forEach((m) => cap.mesh.remove(m))
            cap.innerMats.forEach((m) => m.dispose())
            cap.inner = []
            cap.innerMats = []
            if (cap.lamp) {
                cap.mesh.remove(cap.lamp)
                cap.lamp.dispose()
                cap.lamp = null
            }
        }

        const placeRibs = () => {
            // from the tube out to the inner wall, hanging from under the top
            const reach = shape.top - 0.05
            ribGeo.dispose()
            const len = reach - 0.16
            ribGeo = new THREE.CapsuleGeometry(0.065, len, 8, 16).rotateZ(Math.PI / 2).translate(0.12 + len / 2, CAP_H - 0.13, 0)
            caps.forEach((c) =>
                c.inner.forEach((m) => {
                    if (m.userData.rib) m.geometry = ribGeo
                })
            )
        }

        const setLegend = (c: Cap, legend: string, size: number) => {
            if (c.glyph !== blankGlyph) c.glyph.dispose()
            const g = buildGlyph(legend, size)
            if (g) {
                const t = new THREE.DataTexture(g.data, g.cols, g.rows)
                t.magFilter = THREE.NearestFilter
                t.minFilter = THREE.NearestFilter
                t.generateMipmaps = false
                t.needsUpdate = true
                c.glyph = t
                ;(c.uni.uGrid.value as THREE.Vector2).set(g.cols, g.rows)
                ;(c.uni.uCell.value as THREE.Vector2).set(g.cw, g.ch)
            } else {
                c.glyph = blankGlyph
                ;(c.uni.uGrid.value as THREE.Vector2).set(0, 0)
                ;(c.uni.uCell.value as THREE.Vector2).set(1, 1)
            }
            c.uni.uGlyph.value = c.glyph
            // Copia: the size is part of what was printed
            c.legend = legend + "\u0001" + size
            c.face = isFace(legend)
        }

        const buildCaps = (list: MoodSpireKey[], size: number) => {
            // keep the caps that are still there; only the count rebuilds
            while (caps.length > list.length) {
                const c = caps.pop()
                if (!c) break
                dropInner(c)
                stack.remove(c.group)
                c.mat.dispose()
                if (c.glyph !== blankGlyph) c.glyph.dispose()
            }
            while (caps.length < list.length) {
                const uni: Record<string, THREE.IUniform> = {
                    uGlyph: { value: blankGlyph },
                    uGrid: { value: new THREE.Vector2() },
                    uCell: { value: new THREE.Vector2(1, 1) },
                    uMood: { value: 0 },
                    uInk: { value: new THREE.Color() },
                    uInkGlow: { value: 0 },
                    uGlowCol: { value: new THREE.Color(0, 0, 0) },
                    uNbrUp: { value: new THREE.Color(0, 0, 0) },
                    uNbrDown: { value: new THREE.Color(0, 0, 0) },
                    uNbrLeft: { value: new THREE.Color(0, 0, 0) },
                    uNbrRight: { value: new THREE.Color(0, 0, 0) },
                    uSink: { value: 0 },
                    uCapH: { value: CAP_H },
                    uGrain: { value: 0 },
                }
                const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.4 })
                hookCap(mat, uni)
                const mesh = new THREE.Mesh(capGeo, mat)
                // caps are built height-up (y); the lens looks down that axis
                mesh.rotation.x = Math.PI / 2
                mesh.castShadow = true
                mesh.receiveShadow = true
                mesh.userData.index = caps.length
                const group = new THREE.Group()
                group.add(mesh)
                stack.add(group)
                caps.push({ group, mesh, mat, uni, glyph: blankGlyph, legend: "\u0000", face: false, inner: [], innerMats: [], lamp: null })
            }
            caps.forEach((c, i) => {
                const k = list[i]
                if (k.legend + "\u0001" + size !== c.legend) setLegend(c, k.legend, size)
                const glass = k.finish === "glass"
                if (glass && !c.inner.length) makeInner(c)
                if (!glass && c.inner.length) dropInner(c)
                // Solid: PBT under a glossy coat, so the studio runs along its
                // edges in crisp lines. Glass: polished clear polycarbonate,
                // tinted through its depth. Glow: frosted inside a thin gloss,
                // so it keeps its colour and still catches a highlight.
                const m = c.mat
                const glow = k.finish === "glow"
                m.transmission = glass ? 1 : 0
                // thin, so the stem shows through sharp and undistorted
                m.thickness = 0.05
                m.ior = 1.5
                m.attenuationDistance = 0.6
                m.roughness = glass ? 0.02 : glow ? 0.55 : 0.3
                m.clearcoat = glass ? 1 : glow ? 0.35 : 0.75
                m.clearcoatRoughness = glass ? 0.02 : glow ? 0.25 : 0.1
                m.specularIntensity = glow ? 0.15 : 1
                m.envMapIntensity = glass ? 1.5 : glow ? 0.8 : 1.4
                m.needsUpdate = true
            })
            placeRibs()
        }

        const rebuildShape = (gap: number, dish: number) => {
            const base = 0.5 - gap / 2
            shape = { base, top: base * TOP_SHARE, height: CAP_H, dish }
            capGeo.dispose()
            innerGeo.dispose()
            housingGeo.dispose()
            capGeo = capGeometry(shape)
            innerGeo = capGeometry({ ...shape, base: base - 0.07, top: shape.top - 0.09, height: CAP_H - 0.06, open: true })
            housingGeo = capGeometry({ base: base - 0.06, top: base - 0.08, height: 0.12, dish: 0 })
            caps.forEach((c) => {
                c.mesh.geometry = capGeo
                if (c.inner.length) {
                    c.inner[0].geometry = innerGeo
                    c.inner[c.inner.length - 1].geometry = housingGeo
                }
            })
            placeRibs()
        }

        /* ---- post */

        const postScene = new THREE.Scene()
        const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
        const quadGeo = new THREE.PlaneGeometry(2, 2)
        const shader = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
            new THREE.ShaderMaterial({ vertexShader: QUAD_VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false })
        const uBgLin = { value: new THREE.Vector3() }
        const bright = shader(BRIGHT_FRAGMENT, {
            uTex: { value: rtScene.texture },
            uTexel: { value: new THREE.Vector2() },
            // only what burns past white blooms, so cap edges stay crisp
            uThreshold: { value: 1.25 },
            uBgLin,
        })
        const blur = shader(BLUR_FRAGMENT, { uTex: { value: null }, uStep: { value: new THREE.Vector2() } })
        const composite = shader(COMPOSITE_FRAGMENT, {
            uScene: { value: rtScene.texture },
            uBloomA: { value: rtA.texture },
            uBloomB: { value: rtD.texture },
            uBloomC: { value: rtF.texture },
            uBloom: { value: 0.5 },
            uExposure: { value: 1 },
            uVignette: { value: 0.35 },
            uGrain: { value: 0.04 },
            uAspect: { value: 1 },
            uBg: { value: new THREE.Vector3() },
            uBgLin,
            uClear: { value: 0 },
        })
        const quad = new THREE.Mesh(quadGeo, composite)
        quad.frustumCulled = false
        postScene.add(quad)
        const pass = (mat: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) => {
            quad.material = mat
            renderer.setRenderTarget(target)
            renderer.render(postScene, postCam)
        }

        /* ---- size */

        let W = 1
        let H = 1
        let quality = 1
        let needs = true
        const resize = () => {
            const r = host.getBoundingClientRect()
            W = Math.max(1, Math.round(host.clientWidth || r.width))
            H = Math.max(1, Math.round(host.clientHeight || r.height))
            let dpr = Math.min(window.devicePixelRatio || 1, 2)
            if (W * H * dpr * dpr > MAX_PIXELS) dpr = Math.sqrt(MAX_PIXELS / (W * H))
            dpr *= quality
            const cw = Math.max(1, Math.round(W * dpr))
            const chh = Math.max(1, Math.round(H * dpr))
            renderer.setSize(cw, chh, false)
            rtScene.setSize(cw, chh)
            // Bloom at a half, a quarter and an eighth.
            rts.forEach((rt, i) => {
                const sh = (i >> 1) + 1
                rt.setSize(Math.max(1, cw >> sh), Math.max(1, chh >> sh))
            })
            camera.aspect = W / H
            composite.uniforms.uAspect.value = W / H
            needs = true
        }
        const ro = new ResizeObserver(resize)
        ro.observe(host)
        resize()

        /* ---- input */

        const pt = { cx: 0, cy: 0, u: 0.5, v: 0.5, over: false, down: false, moved: false, tapped: false }

        const onMove = (e: PointerEvent) => {
            pt.cx = e.clientX
            pt.cy = e.clientY
            pt.over = true
            pt.moved = true
        }
        const onDown = (e: PointerEvent) => {
            onMove(e)
            pt.down = true
            pt.tapped = true
        }
        const onUp = (e: PointerEvent) => {
            pt.down = false
            // a lifted finger leaves nothing hovering
            if (e.pointerType === "touch") pt.over = false
            pt.moved = true
        }
        const onLeave = () => {
            pt.over = false
            pt.down = false
            pt.moved = true
        }
        const onScroll = () => {
            if (pt.over) pt.moved = true
        }
        host.addEventListener("pointermove", onMove)
        host.addEventListener("pointerdown", onDown)
        host.addEventListener("pointerup", onUp)
        host.addEventListener("pointercancel", onLeave)
        host.addEventListener("pointerleave", onLeave)
        window.addEventListener("scroll", onScroll, { passive: true, capture: true })

        let visible = true
        const io =
            typeof IntersectionObserver === "function"
                ? new IntersectionObserver((es) => {
                      visible = es.some((e) => e.isIntersecting)
                  })
                : null
        io?.observe(host)
        const reduce = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null

        /* ---- entrance */

        const MAX_KEYS = 64
        const rise = new Float32Array(MAX_KEYS)
        const pressPos = new Float32Array(MAX_KEYS)
        const pressVel = new Float32Array(MAX_KEYS)
        const flare = new Float32Array(MAX_KEYS)
        // a flip of the mood makes the face cap hop and wiggle: two springs
        const hop = new Float32Array(MAX_KEYS)
        const hopV = new Float32Array(MAX_KEYS)
        const wob = new Float32Array(MAX_KEYS)
        const wobV = new Float32Array(MAX_KEYS)
        // each cap lands with a little press, once
        const landed = new Uint8Array(MAX_KEYS)
        let anims: AnimationPlaybackControls[] = []
        let running = 0
        let entered = false
        const enter = (n: number) => {
            const p = propsRef.current
            if (p.isCanvas || (reduce && reduce.matches)) {
                rise.fill(1)
                needs = true
                return
            }
            const t = p.transition as ValueAnimationTransition<number>
            const d0 = Math.max(0, num(p.delay, DEFAULTS.delay))
            for (let i = 0; i < n; i++) {
                running++
                anims.push(
                    animate(0, 1, {
                        ...t,
                        delay: d0 + i * clamp(num(p.stagger, STAGGER), 0, 2),
                        onUpdate: (v: number) => {
                            rise[i] = v
                        },
                        onComplete: () => {
                            running--
                            rise[i] = 1
                            // a spring can settle between drawn frames on a slow
                            // device; draw the landed cap once more
                            needs = true
                        },
                    })
                )
            }
            // caps added after the entrance simply stand
            rise.fill(1, n)
            needs = true
        }

        /* ---- loop */

        const ray = new THREE.Raycaster()
        const ndc = new THREE.Vector2()
        const aim = new THREE.Vector3()
        const bg = new THREE.Color()
        const disp = new THREE.Color()
        const sadCol = new THREE.Color()
        const colLin: THREE.Color[] = Array.from({ length: MAX_KEYS }, () => new THREE.Color())
        const spill = new Float32Array(MAX_KEYS)
        const jitter = Array.from({ length: MAX_KEYS }, (_, i) => Math.sin(i * 12.9898) * 0.04)
        let raf = 0
        let last = -1
        let lastDraw = -1e9
        let gapEma = 16
        let startAt = -1
        // the first frame is drawn with every cap in place but before the
        // frame is shown, so every shader and the shadow map are built
        // before the entrance starts instead of stalling its first frames
        let warm = true
        const glintAt = new THREE.Vector3(0, 0, CAP_H + 0.9)
        const glintGoal = new THREE.Vector3(0, 0, CAP_H + 0.9)
        let glintK = 0
        let leanX = 0
        let leanY = 0
        let typeClock = 0
        let announced = false
        let hover = -1
        let wasActive = true
        // The mood: where the faces are headed (0 happy, 1 sad) and how far
        // they have got; the Mood control sets it, a tap on a face flips it.
        let moodProp = ""
        let moodGoal = 0
        let moodT = -1
        const meshes: THREE.Object3D[] = []

        const frame = (now: number) => {
            raf = requestAnimationFrame(frame)
            const dt = last < 0 ? 0 : Math.min(0.05, (now - last) / 1000)
            // the mood runs on the wall clock, so a slow device still lands it on time
            const moodDt = last < 0 ? 0 : Math.min(0.25, (now - last) / 1000)
            last = now
            if (startAt < 0) startAt = now
            if (!visible && announced) return
            const p = propsRef.current
            const A = p.adv
            const V = p.view
            const MD = p.mood
            const still = !!(reduce && reduce.matches) || p.isCanvas

            if (dirtyRef.current) {
                dirtyRef.current = false
                needs = true
                renderer.shadowMap.needsUpdate = true
            }

            /* caps, rebuilt only when what feeds them changes */
            const list = resolveKeys(p.keys, p.colors).slice(0, MAX_KEYS)
            const n = list.length
            const gap = (clamp(num(p.spacing, DEFAULTS.spacing), 0, 10) / 100) * 1.1
            const dish = (clamp(num(A.dish, DEFAULT_ADVANCED.dish), 0, 15) / 100) * CAP_H
            const sk = `${gap},${dish}`
            if (sk !== shapeKey) {
                shapeKey = sk
                rebuildShape(gap, dish)
            }
            const lsize = clamp(num(p.legendSize, 1), 0.1, 4)
            const ck = JSON.stringify(list) + lsize
            if (ck !== capsKey) {
                capsKey = ck
                buildCaps(list, lsize)
                meshes.length = 0
                caps.forEach((c) => meshes.push(c.mesh))
                needs = true
            }

            /* pointer: the rect is read once per frame, only when it moved */
            const moved = pt.moved
            if (pt.moved) {
                pt.moved = false
                const r = host.getBoundingClientRect()
                pt.u = clamp((pt.cx - r.left) / Math.max(1, r.width), -0.2, 1.2)
                pt.v = clamp((pt.cy - r.top) / Math.max(1, r.height), -0.2, 1.2)
                needs = true
            }

            /* camera: the View angle, leaning toward the pointer */
            const par = clamp(num(p.parallax, DEFAULTS.parallax), 0, 10) / 10
            const kl = 1 - Math.exp(-dt * 4) // secondary motion: slower than the press
            const leanTY = pt.over ? (pt.u - 0.5) * 2 * par * 9 * DEG : 0
            const leanTX = pt.over ? (pt.v - 0.5) * 2 * par * 9 * DEG : 0
            leanY += (leanTY - leanY) * kl
            leanX += (leanTX - leanX) * kl
            const leaning = Math.abs(leanTY - leanY) > 2e-4 || Math.abs(leanTX - leanX) > 2e-4

            const lens = clamp(num(A.lens, DEFAULT_ADVANCED.lens), 4, 60)
            camera.fov = lens
            camera.updateProjectionMatrix()
            const sc = clamp(num(p.scale, DEFAULTS.scale), 20, 120) / 100
            const { cols, rows } = gridOf(p.layout, n)
            const rot = clamp(num(V.rotate, 0), -180, 180) * DEG
            stack.rotation.z = rot
            // contain the arrangement, turned as it is: its long side fills
            // FILL of the frame at 100%
            const bw0 = cols - gap
            const bh0 = rows - gap
            const cr = Math.abs(Math.cos(rot))
            const sr = Math.abs(Math.sin(rot))
            const bw = bw0 * cr + bh0 * sr
            const bh = bw0 * sr + bh0 * cr
            const aspect = W / H
            const halfH = Math.max(bh / (2 * FILL), bw / (2 * FILL * aspect))
            const dist = halfH / Math.tan((lens * DEG) / 2) / sc
            const yaw = clamp(num(V.turn, 0), -60, 60) * DEG + leanY
            const pitch = clamp(clamp(num(V.tilt, 0), -60, 60) * DEG + leanX, -75 * DEG, 75 * DEG)
            aim.set(0, 0, CAP_H * 0.6)
            camera.position.set(
                aim.x + Math.sin(yaw) * Math.cos(pitch) * dist,
                aim.y - Math.sin(pitch) * dist,
                aim.z + Math.cos(yaw) * Math.cos(pitch) * dist
            )
            camera.up.set(0, 1, 0)
            camera.lookAt(aim)
            camera.updateMatrixWorld()
            // Offset slides the picture in the frame without changing the view
            // of the caps: the projection is shifted, not the camera.
            const ox = clamp(num(V.offsetX, 0), -50, 50) / 100
            const oy = clamp(num(V.offsetY, 0), -50, 50) / 100
            camera.projectionMatrix.elements[8] -= 2 * ox
            camera.projectionMatrix.elements[9] += 2 * oy
            camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()

            /* light, read live */
            const lt = num(A.lightTurn, DEFAULT_ADVANCED.lightTurn) * DEG
            const lh = clamp(num(A.lightHeight, DEFAULT_ADVANCED.lightHeight), 5, 89) * DEG
            key.position.set(Math.cos(lh) * Math.cos(lt), Math.cos(lh) * Math.sin(lt), Math.sin(lh)).multiplyScalar(30)
            key.target.position.set(0, 0, 0)
            const ext = Math.hypot(bw0, bh0) / 2 + 1
            const sc2 = key.shadow.camera
            if (sc2.right !== ext) {
                sc2.left = -ext
                sc2.right = ext
                sc2.top = ext
                sc2.bottom = -ext
                sc2.near = 1
                sc2.far = 60
                sc2.updateProjectionMatrix()
            }

            /* hover: re-picked only when the pointer or the caps moved */
            const sunk = (clamp(num(p.press, DEFAULTS.press), 0, 10) / 10) * PRESS_TRAVEL
            if (moved || wasActive || pt.tapped) {
                hover = -1
                if (pt.over && pt.u >= 0 && pt.u <= 1 && pt.v >= 0 && pt.v <= 1) {
                    ndc.set(pt.u * 2 - 1, 1 - pt.v * 2)
                    ray.setFromCamera(ndc, camera)
                    const hit = ray.intersectObjects(meshes, false)[0]
                    if (hit) hover = hit.object.userData.index as number
                    // where the pointer meets the plane of the cap tops
                    const d = ray.ray.direction
                    const o = ray.ray.origin
                    if (Math.abs(d.z) > 1e-4) {
                        const t = (CAP_H - o.z) / d.z
                        glintGoal.set(o.x + d.x * t, o.y + d.y * t, CAP_H + 0.9)
                    }
                }
            }

            /* mood: the control sets it; a tap on a face key flips it */
            const moodName = MD.mood === "sad" ? "sad" : "happy"
            if (moodName !== moodProp) {
                moodProp = moodName
                moodGoal = moodName === "sad" ? 1 : 0
            }
            if (pt.tapped) {
                pt.tapped = false
                // Copia: report which cap was tapped
                if (hover >= 0 && hover < n) p.onKeyPress?.(hover)
                if (hover >= 0 && hover < n && !still) {
                    if (caps[hover].face && MD.toggle !== false) {
                        moodGoal = 1 - moodGoal
                        // happy hops up and shakes itself off; sad gives a small shudder
                        hopV[hover] += moodGoal ? -10 : 26
                        wobV[hover] += moodGoal ? 14 : 24
                    }
                }
            }
            if (moodT < 0 || still) moodT = moodGoal
            const moodFrom = moodT
            moodT += clamp(moodGoal - moodT, -moodDt / MOOD_SECONDS, moodDt / MOOD_SECONDS)
            const moodMoving = moodT !== moodFrom
            const moodE = moodT * moodT * (3 - 2 * moodT)

            /* idle typing: the keys type themselves in order, then rest */
            const tempo = still ? 0 : clamp(num(p.speed, DEFAULTS.speed), 0, 10) / 5
            const cycle = TYPE_LEAD + n * TYPE_BEAT + TYPE_REST
            const typing = tempo > 0 && running === 0 && entered
            if (typing) typeClock = (typeClock + dt * tempo) % cycle

            /* press springs: quick and a little bouncy, like a real switch */
            let springing = false
            const sdt = dt / 2
            for (let i = 0; i < n; i++) {
                const tk = TYPE_LEAD + i * TYPE_BEAT + jitter[i]
                // Copia: a cap held down from outside counts as typed
                const held = !still && Array.isArray(p.down) && p.down.includes(i) ? 1 : 0
                const auto = Math.max(held, typing && typeClock >= tk && typeClock < tk + TYPE_HOLD ? 1 : 0)
                // a sad face slumps a little way into its switch
                const slump = caps[i].face ? SAD_SLUMP * moodE : 0
                const target = Math.max(i === hover && sunk > 0 ? (pt.down ? 1 : 0.32) : 0, auto, slump)
                if (!(target === 0 && pressPos[i] === 0 && pressVel[i] === 0)) {
                    for (let s = 0; s < 2; s++) {
                        const a = 1100 * (target - pressPos[i]) - 34 * pressVel[i]
                        pressVel[i] += a * sdt
                        pressPos[i] += pressVel[i] * sdt
                    }
                    if (Math.abs(target - pressPos[i]) < 1e-3 && Math.abs(pressVel[i]) < 1e-2) {
                        pressPos[i] = target
                        pressVel[i] = 0
                    } else springing = true
                }
                // a cap landing from the entrance gives its switch a little press
                if (!landed[i] && rise[i] >= 0.97 && running > 0) {
                    landed[i] = 1
                    pressVel[i] += 5
                    springing = true
                }
                if (hop[i] !== 0 || hopV[i] !== 0 || wob[i] !== 0 || wobV[i] !== 0) {
                    for (let s = 0; s < 2; s++) {
                        hopV[i] += (-620 * hop[i] - 22 * hopV[i]) * sdt
                        hop[i] += hopV[i] * sdt
                        wobV[i] += (-520 * wob[i] - 11 * wobV[i]) * sdt
                        wob[i] += wobV[i] * sdt
                    }
                    if (Math.abs(hop[i]) + Math.abs(hopV[i]) * 0.05 + Math.abs(wob[i]) + Math.abs(wobV[i]) * 0.05 < 1e-3) {
                        hop[i] = hopV[i] = wob[i] = wobV[i] = 0
                    } else springing = true
                }
                const ft = target > 0.9 ? 1 : 0
                const f0 = flare[i]
                flare[i] += (ft - f0) * (1 - Math.exp(-dt * (ft ? 16 : 3.5)))
                if (Math.abs(ft - flare[i]) < 1e-3) flare[i] = ft
                if (flare[i] !== f0) springing = true
            }

            /* the glint follows the pointer quickly (it is the spot under it) */
            const gk = 1 - Math.exp(-dt * 22)
            const gTarget = pt.over && !still ? 1 : 0
            const g0x = glintAt.x
            const g0k = glintK
            glintAt.lerp(glintGoal, gk)
            glintK += (gTarget - glintK) * (1 - Math.exp(-dt * 8))
            if (Math.abs(gTarget - glintK) < 1e-3) glintK = gTarget
            const glinting = Math.abs(glintAt.x - g0x) > 1e-4 || glintK !== g0k || glintAt.distanceToSquared(glintGoal) > 1e-6

            /* pacing: 60 fps while anything moves, none once settled */
            const active = running > 0 || springing || leaning || moodMoving || glinting
            wasActive = active
            if (!needs && !active) return
            if (!needs && now - lastDraw < 1000 / 60 - 2) return
            const gapMs = now - lastDraw
            if (active && gapMs < 100 && running === 0 && !warm) {
                gapEma += (gapMs - gapEma) * 0.1
                // Running long for a while after the entrance: draw fewer
                // pixels, once, and stay there. Stepping the size up and down
                // reallocates every buffer mid-motion, which is itself a
                // stutter, so it never steps back while the page is open.
                if (gapEma > 30 && quality === 1 && now - startAt > 4000) {
                    quality = 0.8
                    resize()
                }
            }
            lastDraw = now
            needs = false

            /* caps: place, lean, drop, press */
            const scat = clamp(num(A.scatter, DEFAULT_ADVANCED.scatter), 0, 300) / 100
            const gl = clamp(num(p.glow, DEFAULTS.glow), 0, 10) / 10
            const bounceK = clamp(num(A.bounce, DEFAULT_ADVANCED.bounce), 0, 300) / 100
            const grain = (clamp(num(A.texture, DEFAULT_ADVANCED.texture), 0, 300) / 100) * GRAIN_AMP
            const drop = dist * DROP_SHARE
            sadCol.set(MD.sadColor || DEFAULT_MOOD.sadColor)
            for (let i = 0; i < n; i++) {
                const c = caps[i]
                const k = list[i]
                const r = warm ? 1 : rise[i]
                const x = (i % cols) - (cols - 1) / 2
                const y = (rows - 1) / 2 - Math.floor(i / cols)
                const [sx, sy] = SCATTER[i % SCATTER.length]
                // Copia: "rise" pushes the cap up out of its switch instead of
                // dropping it from the lens; the spring's overshoot is the pop
                const rising = p.entrance === "rise"
                const lift = rising ? -(1 - r) * CAP_H : (1 - r) * drop
                c.group.position.set(x, y, lift - pressPos[i] * sunk)
                // lean about the cap's own base: top toward x, then toward y; a
                // sad face droops forward, and a mood flip wiggles it
                const droop = c.face ? SAD_DROOP * moodE : 0
                const spin = (rising ? 0 : (1 - r) * DROP_SPIN * (i % 2 ? -1 : 1)) + wob[i] * MOOD_WOBBLE
                c.group.rotation.set((sy * scat + droop) * DEG, sx * scat * DEG, spin * DEG, "YXZ")
                // grows in over the first part of the fall, eased out, so it
                // never pops in at full size
                const grow = rising ? Math.max(0, r) : clamp(r * 3)
                const depth = pressPos[i] * (sunk / PRESS_TRAVEL)
                const sized = rising ? grow : 1 - (1 - grow) * (1 - grow) * (1 - grow)
                c.group.scale.setScalar(Math.max(1e-3, sized * (1 - PRESS_SHRINK * depth) * (1 + MOOD_HOP * hop[i])))
                c.group.visible = r > 0.001

                colLin[i].set(k.color)
                // a face key cools into Sad Color as its face falls
                if (c.face) colLin[i].lerp(sadCol, moodE)
                c.mat.color.copy(colLin[i])
                c.mat.attenuationColor.copy(colLin[i])
                // glass: a pale tint on the surface and the colour through its
                // depth, so the stem inside keeps its highlights
                if (k.finish === "glass") c.mat.color.lerp(WHITE, 0.12)
                ;(c.uni.uInk.value as THREE.Color).set(k.ink)
                c.uni.uInkGlow.value = k.finish === "glass" ? 0.15 + 0.9 * flare[i] : 0
                c.uni.uMood.value = c.face ? moodT : 0
                c.uni.uGrain.value = k.finish === "glass" ? 0 : k.finish === "glow" ? grain * 0.5 : grain
                const sadK = c.face ? lerp(1, SAD_GLOW, moodE) : 1
                const glowK = k.finish === "glow" ? (0.32 + 0.7 * flare[i]) * gl * 1.6 * sadK : 0
                ;(c.uni.uGlowCol.value as THREE.Color).copy(colLin[i]).multiplyScalar(glowK)
                c.uni.uSink.value = clamp(depth * SINK_SHADE, 0, 0.6)
                // how strongly this cap's colour reaches its neighbours' walls
                spill[i] = k.finish === "glow" ? 0.25 + 1.6 * glowK : k.finish === "glass" ? 0.32 : 0.05
                if (c.inner.length) {
                    const stem = c.innerMats[0] as THREE.MeshPhysicalMaterial
                    const shell = c.innerMats[1] as THREE.MeshPhysicalMaterial
                    stem.color.copy(colLin[i]).multiplyScalar(0.7)
                    // the inner walls catch the light through the outer ones,
                    // so the cap's sides glow cobalt rather than going dark
                    shell.color.copy(colLin[i]).lerp(WHITE, 0.2)
                }
            }
            glint.position.copy(glintAt)
            glint.intensity = 2.2 * glintK

            // neighbours in the arrangement, by column and row
            const at = (cc: number, rr: number) => (cc >= 0 && cc < cols && rr >= 0 && rr * cols + cc < n ? rr * cols + cc : -1)
            const tint = (out: THREE.Color, j: number) => {
                if (j < 0) out.setRGB(0, 0, 0)
                else out.copy(colLin[j]).multiplyScalar(spill[j] * bounceK * (warm ? 1 : clamp(rise[j])))
            }
            for (let i = 0; i < n; i++) {
                const u = caps[i].uni
                const cc = i % cols
                const rr = Math.floor(i / cols)
                tint(u.uNbrUp.value as THREE.Color, at(cc, rr - 1))
                tint(u.uNbrDown.value as THREE.Color, at(cc, rr + 1))
                tint(u.uNbrLeft.value as THREE.Color, at(cc - 1, rr))
                tint(u.uNbrRight.value as THREE.Color, at(cc + 1, rr))
            }
            renderer.shadowMap.needsUpdate = true

            /* scene */
            if (p.transparent) bg.setRGB(0, 0, 0)
            else bg.set(p.background)
            renderer.setRenderTarget(rtScene)
            renderer.setClearColor(bg, 0)
            renderer.clear()
            // Copia: the transmission pass restores the clear alpha through the
            // getClearAlpha hack above (1), and autoClear would then wipe this target
            // to alpha 1, so Background ran through ACES and came out darker. The
            // target was cleared just above; skip the auto clear.
            renderer.autoClear = false
            renderer.render(scene, camera)
            renderer.autoClear = true

            /* bloom */
            uBgLin.value.set(bg.r, bg.g, bg.b)
            ;(bright.uniforms.uTexel.value as THREE.Vector2).set(1 / rtScene.width, 1 / rtScene.height)
            pass(bright, rtA)
            const step = blur.uniforms.uStep.value as THREE.Vector2
            const levels: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget, THREE.WebGLRenderTarget][] = [
                [rtA, rtB, rtA],
                [rtA, rtC, rtD],
                [rtD, rtE, rtF],
            ]
            levels.forEach(([src, mid, dst], i) => {
                blur.uniforms.uTex.value = src.texture
                step.set((i === 0 ? 1 : 2) / src.width, 0)
                pass(blur, mid)
                blur.uniforms.uTex.value = mid.texture
                step.set(0, (i === 0 ? 1 : 2) / mid.height)
                pass(blur, dst)
            })

            /* composite */
            disp.copy(bg).convertLinearToSRGB()
            ;(composite.uniforms.uBg.value as THREE.Vector3).set(disp.r, disp.g, disp.b)
            composite.uniforms.uBloom.value = (0.55 * clamp(num(A.bloom, DEFAULT_ADVANCED.bloom), 0, 300)) / 100
            composite.uniforms.uExposure.value = clamp(num(A.exposure, DEFAULT_ADVANCED.exposure), 20, 300) / 100
            composite.uniforms.uVignette.value = clamp(num(A.vignette, DEFAULT_ADVANCED.vignette), 0, 100) / 100
            composite.uniforms.uGrain.value = p.transparent ? 0 : clamp(num(A.grain, DEFAULT_ADVANCED.grain), 0, 30) / 100
            composite.uniforms.uClear.value = p.transparent ? 1 : 0
            if (p.transparent) composite.uniforms.uVignette.value = 0
            pass(composite, null)

            if (warm) {
                // built and drawn once out of sight; now hide the caps and
                // let the entrance bring them in
                warm = false
                needs = true
                return
            }
            if (!announced) {
                announced = true
                setReady(true)
            }
            if (!entered) {
                entered = true
                enter(n)
            }
        }
        raf = requestAnimationFrame(frame)

        return () => {
            cancelAnimationFrame(raf)
            anims.forEach((a) => a.stop())
            anims = []
            host.removeEventListener("pointermove", onMove)
            host.removeEventListener("pointerdown", onDown)
            host.removeEventListener("pointerup", onUp)
            host.removeEventListener("pointercancel", onLeave)
            host.removeEventListener("pointerleave", onLeave)
            window.removeEventListener("scroll", onScroll, { capture: true })
            io?.disconnect()
            ro.disconnect()
            caps.forEach((c) => {
                dropInner(c)
                c.mat.dispose()
                if (c.glyph !== blankGlyph) c.glyph.dispose()
            })
            blankGlyph.dispose()
            ;[capGeo, innerGeo, housingGeo, tubeGeo, rimGeo, slotGeo, ribGeo, quadGeo].forEach((g) => g.dispose())
            ;[bright, blur, composite].forEach((m) => m.dispose())
            ;[rtScene, ...rts].forEach((rt) => rt.dispose())
            env.dispose()
            key.dispose()
            fill.dispose()
            glint.dispose()
            renderer.dispose()
            renderer.forceContextLoss()
            canvas.remove()
        }
    }, [])

    return (
        <div
            style={{
                ...style,
                position: "relative",
                width: "100%",
                height: "100%",
                overflow: "hidden",
                background: transparent ? "transparent" : background,
            }}
        >
            <div
                ref={hostRef}
                style={{
                    position: "absolute",
                    inset: 0,
                    opacity: ready || isCanvas ? 1 : 0,
                    transition: "opacity 0.4s ease",
                    touchAction: "pan-y",
                    userSelect: "none",
                    cursor: "pointer",
                }}
            />
        </div>
    )
}

const __originkitPresetProps = {
  "background": "#000000",
  "layout": "square",
  "spacing": 3,
  "scale": 70,
  "glow": 1.2,
  "delay": 0.2,
  "press": 6,
  "parallax": 4,
  "speed": 5
};

export default function MoodSpire(props: Record<string, unknown>) {
  return <__OriginkitBase_MoodSpire {...(__originkitPresetProps as Record<string, unknown>)} {...props} />;
}
