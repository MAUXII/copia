"use client";

// Based on Focal Point Picker by Kokonut UI (https://kokonutui.com/docs/media/focal-point-picker), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type Ref,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/utils";

export interface FocalPoint {
  /** 0 to 1 from the left. */
  x: number;
  /** 0 to 1 from the top. */
  y: number;
}

export interface FocalCrop {
  /** Name of the crop, read out and shown with `showLabels`. */
  label: string;
  /** Width over height. */
  ratio: number;
}

export interface FocalPointPickerHandle {
  /** Glides the point to a new place, over `seconds` (0.28 by default). */
  moveTo: (point: FocalPoint, seconds?: number) => void;
  /** Draws a crop's window on the photo, by its index, or hides it with `null`. */
  showCrop: (index: number | null) => void;
}

export interface FocalPointPickerProps {
  /** The photo. */
  src: string;
  /** Alt text of the photo. */
  alt: string;
  /** The image's natural width over height. Left out, read from the photo once it loads. */
  imageRatio?: number;
  /** Where the point starts. */
  defaultValue?: FocalPoint;
  /** The crops your layouts use; each previews the point live. */
  crops?: FocalCrop[];
  /** Called each time the point moves. */
  onValueChange?: (point: FocalPoint) => void;
  /** Show rule-of-thirds lines while dragging, and snap the point to them. */
  thirds?: boolean;
  /** Show each crop's name under its preview. */
  showLabels?: boolean;
  /** A line of help under the crops. */
  hint?: string;
  /** Show where the point is, in percent, under the crops. */
  showValue?: boolean;
  /** Colour of the point. */
  pointColor?: string;
  /** Colour of the ring around the point and of the thirds lines. */
  markColor?: string;
  /** Extra classes for the root element. */
  className?: string;
  /** `moveTo()` and `showCrop()` drive the picker from code. */
  ref?: Ref<FocalPointPickerHandle>;
}

const DEFAULT_CROPS: FocalCrop[] = [
  { label: "Avatar", ratio: 1 },
  { label: "Banner", ratio: 16 / 9 },
  { label: "Story", ratio: 9 / 16 },
];

const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

const GLIDE_MS = 280;
/** The point lifts when it moves and lands a little past its size. */
const LIFT = { type: "spring", stiffness: 520, damping: 16 } as const;
const CENTER: FocalPoint = { x: 0.5, y: 0.5 };
const THIRDS = [1 / 3, 2 / 3];
// How near a third the point has to be to snap, as a fraction of the photo.
const SNAP = 0.025;

const snapToThird = (v: number) =>
  THIRDS.find((third) => Math.abs(third - v) < SNAP) ?? v;

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

/**
 * The window a cover-fit crop shows, as fractions of the image, centred on
 * the point as far as the edges allow; and the object-position that shows it.
 */
function cropWindow(point: FocalPoint, imageRatio: number, ratio: number) {
  const w = Math.min(1, ratio / imageRatio);
  const h = Math.min(1, imageRatio / ratio);
  const left = clamp(point.x - w / 2, 0, 1 - w);
  const top = clamp(point.y - h / 2, 0, 1 - h);
  return {
    left,
    top,
    w,
    h,
    position: `${w < 1 ? (left / (1 - w)) * 100 : 50}% ${h < 1 ? (top / (1 - h)) * 100 : 50}%`,
  };
}

const pct = (v: number) => `${Math.round(v * 100)}%`;

/**
 * Set where a photo's subject is: drag the point, and every crop your layouts use follows it live.
 * Hover or focus a crop to see what it cuts from the photo.
 */
export function FocalPointPicker({
  src,
  alt,
  imageRatio: imageRatioProp,
  defaultValue = CENTER,
  crops = DEFAULT_CROPS,
  onValueChange,
  thirds = false,
  showLabels = false,
  hint,
  showValue = false,
  pointColor = "#f54900",
  markColor = "#ffffff",
  className,
  ref,
}: FocalPointPickerProps) {
  const reduceMotion = useReducedMotion();
  const [point, setPoint] = useState(defaultValue);
  const [dragging, setDragging] = useState(false);
  // The crop whose window is drawn on the source, from hovering its preview.
  const [shown, setShown] = useState<number | null>(null);
  // A click glides the point, over this many ms; a drag follows the finger exactly.
  const [glideMs, setGlideMs] = useState(0);
  // Moving from code, which shows the thirds as a drag does.
  const [moving, setMoving] = useState(false);
  const [measured, setMeasured] = useState<number | null>(null);
  const imageRatio = imageRatioProp ?? measured ?? 3 / 2;
  const frameRef = useRef<HTMLDivElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pointRef = useRef<HTMLButtonElement>(null);
  const latest = useRef(point);
  // From the pointer to the point, so grabbing it off-centre doesn't move it.
  const grip = useRef({ x: 0, y: 0 });
  const movingTimer = useRef(0);

  const move = (next: FocalPoint) => {
    if (next.x === latest.current.x && next.y === latest.current.y) {
      return;
    }
    latest.current = next;
    setPoint(next);
    onValueChange?.(next);
  };

  const measure = () => {
    const img = imageRef.current;
    if (img?.naturalWidth) {
      setMeasured(img.naturalWidth / img.naturalHeight);
    }
  };

  // The photo can finish loading before React listens for it.
  useEffect(measure, [src]);
  useEffect(() => () => window.clearTimeout(movingTimer.current), []);

  useImperativeHandle(ref, () => ({
    moveTo: (next, seconds = GLIDE_MS / 1000) => {
      if (dragging) {
        return;
      }
      setGlideMs(seconds * 1000);
      setMoving(true);
      window.clearTimeout(movingTimer.current);
      movingTimer.current = window.setTimeout(
        () => setMoving(false),
        seconds * 1000
      );
      move({ x: clamp(next.x, 0, 1), y: clamp(next.y, 0, 1) });
    },
    showCrop: setShown,
  }));

  const pointAt = (clientX: number, clientY: number) => {
    const rect = frameRef.current?.getBoundingClientRect();
    if (!rect) {
      return point;
    }
    const x = clamp((clientX - rect.left) / rect.width + grip.current.x, 0, 1);
    const y = clamp((clientY - rect.top) / rect.height + grip.current.y, 0, 1);
    return thirds ? { x: snapToThird(x), y: snapToThird(y) } : { x, y };
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) {
      return;
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    grip.current = { x: 0, y: 0 };
    setDragging(true);
    if (pointRef.current?.contains(event.target as Node)) {
      const rect = event.currentTarget.getBoundingClientRect();
      grip.current = {
        x: latest.current.x - (event.clientX - rect.left) / rect.width,
        y: latest.current.y - (event.clientY - rect.top) / rect.height,
      };
      setGlideMs(0);
      return;
    }
    setGlideMs(GLIDE_MS);
    move(pointAt(event.clientX, event.clientY));
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging) {
      return;
    }
    setGlideMs(0);
    move(pointAt(event.clientX, event.clientY));
  };

  const endDrag = () => setDragging(false);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 0.1 : 0.01;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const by = moves[event.key];
    if (!by) {
      return;
    }
    event.preventDefault();
    setGlideMs(0);
    const p = latest.current;
    move({
      x: clamp(Math.round((p.x + by[0]) * 100) / 100, 0, 1),
      y: clamp(Math.round((p.y + by[1]) * 100) / 100, 0, 1),
    });
  };

  const glide = glideMs ? `transform ${glideMs}ms ${EASE}` : "none";
  const shownRatio = shown === null ? undefined : crops[shown]?.ratio;
  const shownCrop =
    shownRatio === undefined
      ? null
      : cropWindow(point, imageRatio, shownRatio);
  const lifted = dragging || moving;
  const showThirds = thirds && (dragging || moving);

  return (
    <div
      className={cn(
        "w-full max-w-lg select-none overflow-hidden rounded-[28px] bg-muted text-foreground",
        className
      )}
      style={{ "--focal-mark": markColor } as CSSProperties}
    >
      <div
        className="relative cursor-crosshair touch-none overflow-hidden"
        onLostPointerCapture={endDrag}
        onPointerCancel={endDrag}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        ref={frameRef}
        style={{ aspectRatio: imageRatio }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          alt={alt}
          className="pointer-events-none absolute inset-0 size-full object-cover"
          draggable={false}
          onLoad={measure}
          ref={imageRef}
          src={src}
        />

        {/* Rule of thirds, while the point moves. The line it sits on is brighter. */}
        {thirds && (
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute inset-0 transition-opacity duration-200 motion-reduce:transition-none",
              showThirds ? "opacity-100" : "opacity-0"
            )}
          >
            {THIRDS.map((third) => (
              <span key={third}>
                <span
                  className={cn(
                    "absolute inset-y-0 w-px -translate-x-1/2 bg-(color:--focal-mark)",
                    point.x === third ? "opacity-80" : "opacity-20"
                  )}
                  style={{ left: `${third * 100}%` }}
                />
                <span
                  className={cn(
                    "absolute inset-x-0 h-px -translate-y-1/2 bg-(color:--focal-mark)",
                    point.y === third ? "opacity-80" : "opacity-20"
                  )}
                  style={{ top: `${third * 100}%` }}
                />
              </span>
            ))}
          </div>
        )}

        {/* The hovered crop's window closes in from the whole photo; what it cuts is dimmed. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute rounded-[18px] shadow-[0_0_0_9999px_rgb(0_0_0/0.55)] transition-[left,top,width,height,opacity] duration-200 motion-reduce:transition-none",
            shownCrop ? "opacity-100" : "opacity-0"
          )}
          style={{
            left: `${(shownCrop?.left ?? 0) * 100}%`,
            top: `${(shownCrop?.top ?? 0) * 100}%`,
            width: `${(shownCrop?.w ?? 1) * 100}%`,
            height: `${(shownCrop?.h ?? 1) * 100}%`,
            transitionTimingFunction: EASE,
          }}
        />

        {/* Full-size layer moved by the point, so dragging skips layout. */}
        <div
          className="pointer-events-none absolute inset-0 motion-reduce:transition-none!"
          style={{
            transform: `translate(${point.x * 100}%, ${point.y * 100}%)`,
            transition: glide,
          }}
        >
          <button
            aria-label={`Focal point, ${pct(point.x)} from the left, ${pct(point.y)} from the top. Move with the arrow keys.`}
            className={cn(
              "pointer-events-auto absolute top-0 left-0 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-grab place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-white",
              dragging && "cursor-grabbing"
            )}
            onKeyDown={handleKeyDown}
            ref={pointRef}
            type="button"
          >
            <motion.span
              animate={{ scale: lifted ? 1.3 : 1 }}
              className="size-6 rounded-full border-[3px] border-(color:--focal-mark) shadow-[0_2px_8px_rgb(0_0_0/0.35)]"
              initial={false}
              style={{ backgroundColor: pointColor }}
              transition={reduceMotion ? { duration: 0 } : LIFT}
            />
          </button>
        </div>
      </div>

      <div className="flex items-start gap-3 p-5 pt-4">
        {crops.map((crop, i) => {
          const c = cropWindow(point, imageRatio, crop.ratio);
          return (
            <button
              aria-label={crop.label}
              className="group min-w-0 cursor-pointer text-left outline-none transition-[scale] duration-200 ease-out active:scale-[.97] motion-reduce:active:scale-100"
              key={crop.label}
              onBlur={() => setShown(null)}
              onClick={(event) => {
                // A tap doesn't focus a button in Safari; focus is what shows the window on touch.
                event.currentTarget.focus();
                setShown(i);
              }}
              onFocus={() => setShown(i)}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") {
                  setShown(i);
                }
              }}
              onPointerLeave={() => setShown(null)}
              style={{ flex: `${crop.ratio} 1 0` }}
              type="button"
            >
              <span
                className={cn(
                  "relative block overflow-hidden rounded-[14px] bg-foreground/[.06] ring-offset-2 ring-offset-muted transition-shadow duration-200 ease-out group-focus-visible:ring-2 group-focus-visible:ring-foreground",
                  shown === i && "ring-2 ring-foreground"
                )}
                style={{ aspectRatio: crop.ratio }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  alt=""
                  className="pointer-events-none absolute inset-0 size-full object-cover motion-reduce:transition-none!"
                  draggable={false}
                  src={src}
                  style={{
                    objectPosition: c.position,
                    transition: glideMs
                      ? `object-position ${glideMs}ms ${EASE}`
                      : "none",
                  }}
                />
              </span>
              {showLabels && (
                <span className="mt-2 block truncate text-[13px] text-muted-foreground">
                  {crop.label}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {(hint || showValue) && (
        <div className="flex items-center justify-between gap-3 px-5 pb-5 text-[13px]">
          <span className="text-muted-foreground">{hint}</span>
          {showValue && (
            <span className="shrink-0 font-semibold tabular-nums">
              {pct(point.x)} {pct(point.y)}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
