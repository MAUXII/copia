"use client";

// Based on Synced Transcript by Kokonut UI (https://kokonutui.com/docs/media/synced-transcript), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { ArrowDown, ArrowUp, Pause, Play } from "lucide-react";
import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  type PointerEvent,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

const SPEEDS = [1, 1.5, 2];
const WHITESPACE = /\s+/;
/** Keys that scroll the transcript when something in it has focus. */
const SCROLL_KEYS = ["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End"];

export interface TranscriptSegment {
  /** Who is speaking. */
  speaker: string;
  /** Seconds from the start. */
  start: number;
  /** When the last word ends, in seconds. */
  end: number;
  /** What they say. Its words share the time between `start` and `end`. */
  text: string;
}

export interface SyncedTranscriptHandle {
  /** Starts playback, from the top if it had finished. */
  play: () => void;
  /** Stops playback. */
  pause: () => void;
  /** Jumps to a time in seconds and follows the spoken word again. */
  seek: (seconds: number) => void;
}

export interface SyncedTranscriptProps {
  /** What is said, in order. Keep it out of render, so words are split once. */
  segments: TranscriptSegment[];
  /** Name of the recording, above the words. */
  title?: string;
  /** The recording itself. Left out, playback is simulated by a clock. */
  src?: string;
  /** Length in seconds. Defaults to the recording's, or to the end of the last segment. */
  duration?: number;
  /** Called with the current time, in seconds, each time it changes. */
  onTimeChange?: (seconds: number) => void;
  /** Colour of the play button, the progress bar and Back to now. Defaults to the theme's foreground. */
  accentColor?: string;
  /** Colour of what sits on the accent. Defaults to the theme's background. */
  accentTextColor?: string;
  /** Colour of the highlight behind the spoken word. Defaults to 11% of the foreground. */
  highlightColor?: string;
  /** Colour of the words already spoken. Defaults to the theme's foreground. */
  spokenColor?: string;
  /** Gives your code `play()`, `pause()` and `seek()`. */
  ref?: Ref<SyncedTranscriptHandle>;
  /** Classes for the root element. */
  className?: string;
}

interface Word {
  text: string;
  start: number;
  /** Index across the whole transcript. */
  index: number;
}

const clamp = (v: number, lo: number, hi: number) =>
  Math.min(hi, Math.max(lo, v));

function formatTime(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

// Spreads a segment's time over its words by length, so long words last longer.
function splitWords(segments: TranscriptSegment[]) {
  let index = 0;
  return segments.map((segment) => {
    const parts = segment.text.split(WHITESPACE).filter(Boolean);
    const total = parts.reduce((sum, w) => sum + w.length + 1, 0);
    let t = segment.start;
    return parts.map((text) => {
      const word = { text, start: t, index };
      t += ((text.length + 1) / total) * (segment.end - segment.start);
      index += 1;
      return word;
    });
  });
}

// What each paragraph needs to know: all spoken, none yet, or which word.
// Past and future paragraphs get a constant, so they skip re-rendering.
function paragraphActive(segment: number, current: number, active: number) {
  if (segment < current) {
    return Number.MAX_SAFE_INTEGER;
  }
  return segment === current ? active : -1;
}

// Only the paragraph holding the spoken word re-renders as time moves.
const Paragraph = memo(function Paragraph({
  words,
  active,
}: {
  words: Word[];
  /** The spoken word's global index. */
  active: number;
}) {
  return (
    <>
      {words.map((word) => (
        <span
          className={cn(
            "transition-colors duration-150 ease-out",
            word.index <= active
              ? "text-[var(--st-spoken,var(--foreground))]"
              : "text-foreground/35"
          )}
          data-index={word.index}
          key={word.index}
        >
          {word.text}{" "}
        </span>
      ))}
    </>
  );
});

export function SyncedTranscript({
  segments,
  title,
  src,
  duration: durationProp,
  onTimeChange,
  accentColor,
  accentTextColor,
  highlightColor,
  spokenColor,
  ref,
  className,
}: SyncedTranscriptProps) {
  const [audioDuration, setAudioDuration] = useState<number>();
  const duration =
    durationProp ??
    (src ? audioDuration : undefined) ??
    Math.ceil((segments.at(-1)?.end ?? 0) + 0.6);
  const words = useMemo(() => splitWords(segments), [segments]);
  const flat = useMemo(() => words.flat(), [words]);

  const [time, setTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speedIndex, setSpeedIndex] = useState(0);
  const [following, setFollowing] = useState(true);
  // Where the spoken word is when the reader has scrolled away from it.
  const [away, setAway] = useState<"up" | "down" | null>(null);
  const timeRef = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const markRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastTop = useRef<number | null>(null);
  const wasFollowing = useRef(true);
  // Bumped when the text reflows, so the highlight finds its word again.
  const [reflow, setReflow] = useState(0);
  const rate = SPEEDS[speedIndex];

  // The recording plays along; its own clock then drives the words.
  useEffect(() => {
    const audio = audioRef.current;
    if (!(playing && src && audio)) {
      return;
    }
    let live = true;
    audio.play().catch(() => {
      // Blocked or missing: show it as paused instead of running in silence.
      if (live) {
        setPlaying(false);
      }
    });
    return () => {
      live = false;
      audio.pause();
    };
  }, [playing, src]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate, src]);

  useEffect(() => {
    if (!playing) {
      return;
    }
    let frame = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const audio = audioRef.current;
      const next = Math.min(
        duration,
        audio
          ? audio.currentTime
          : timeRef.current + (Math.max(0, now - last) / 1000) * rate
      );
      last = now;
      timeRef.current = next;
      setTime(next);
      if (next >= duration || audio?.ended) {
        setPlaying(false);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration, rate]);

  // Told once per change of time, however often the callback itself changes.
  const onTimeChangeRef = useRef(onTimeChange);
  useEffect(() => {
    onTimeChangeRef.current = onTimeChange;
  }, [onTimeChange]);
  useEffect(() => {
    onTimeChangeRef.current?.(time);
  }, [time]);

  const seek = useCallback(
    (seconds: number) => {
      const next = clamp(seconds, 0, duration);
      timeRef.current = next;
      if (audioRef.current) {
        audioRef.current.currentTime = next;
      }
      setTime(next);
    },
    [duration]
  );

  // The last word that has started, or -1 before the first.
  let active = -1;
  for (const word of flat) {
    if (word.start <= time) {
      active = word.index;
    } else {
      break;
    }
  }
  const activeSegment = words.findIndex((ws) =>
    ws.some((w) => w.index === active)
  );

  const scrollToWord = useCallback((el: HTMLElement, smooth: boolean) => {
    const box = scrollRef.current;
    if (!box) {
      return;
    }
    const view = box.getBoundingClientRect();
    // Rects are in screen px, scrollTop is not: they differ inside a CSS scale.
    const scale = view.height / box.offsetHeight || 1;
    // Keep the spoken line a third of the way down, like lyrics.
    const top =
      box.scrollTop +
      (el.getBoundingClientRect().top - view.top) / scale -
      box.clientHeight / 3;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    box.scrollTo({ top, behavior: smooth && !reduce ? "smooth" : "auto" });
  }, []);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) {
      return;
    }
    let width = content.offsetWidth;
    let height = content.offsetHeight;
    const observer = new ResizeObserver(() => {
      if (content.offsetWidth !== width || content.offsetHeight !== height) {
        width = content.offsetWidth;
        height = content.offsetHeight;
        setReflow((n) => n + 1);
      }
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  // One highlight slides from word to word; it jumps, unanimated, to a new line.
  useLayoutEffect(() => {
    // Following again after scrolling away has to bring the word back, even
    // when it is still on the same line.
    const resumed = following && !wasFollowing.current;
    wasFollowing.current = following;
    const mark = markRef.current;
    const el = contentRef.current?.querySelector<HTMLElement>(
      `[data-index="${active}"]`
    );
    if (!(mark && el)) {
      if (mark) {
        mark.style.opacity = "0";
      }
      // Back before the first word: show the top again.
      if (following && (lastTop.current !== null || resumed)) {
        scrollRef.current?.scrollTo({ top: 0 });
      }
      lastTop.current = null;
      return;
    }
    const sameLine = lastTop.current === el.offsetTop;
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;
    mark.style.transition = sameLine && !reduce
      ? "transform 140ms cubic-bezier(0.23, 1, 0.32, 1), width 140ms cubic-bezier(0.23, 1, 0.32, 1), opacity 150ms ease-out"
      : "opacity 150ms ease-out";
    // The span holds the word and a space, which collapses at the end of a
    // line. Measure the word alone, undoing any CSS scale.
    const range = document.createRange();
    range.selectNodeContents(el.firstChild ?? el);
    const width =
      (range.getBoundingClientRect().width * el.offsetWidth) /
      (el.getBoundingClientRect().width || 1);
    mark.style.transform = `translate(${el.offsetLeft - 3}px, ${el.offsetTop}px)`;
    mark.style.width = `${width + 6}px`;
    mark.style.height = `${el.offsetHeight}px`;
    mark.style.opacity = "1";
    if (following && (resumed || !sameLine)) {
      scrollToWord(el, lastTop.current !== null);
    }
    lastTop.current = el.offsetTop;
  }, [active, following, reflow, scrollToWord]);

  // When the reader scrolls away, note which way the spoken word went.
  const checkAway = useCallback(() => {
    const box = scrollRef.current;
    const el = contentRef.current?.querySelector<HTMLElement>(
      `[data-index="${active}"]`
    );
    if (!(box && el) || following) {
      setAway(null);
      return;
    }
    const word = el.getBoundingClientRect();
    const view = box.getBoundingClientRect();
    if (word.bottom < view.top) {
      setAway("up");
    } else if (word.top > view.bottom) {
      setAway("down");
    } else {
      setAway(null);
    }
  }, [active, following]);

  useEffect(() => {
    checkAway();
  }, [checkAway]);

  const takeOver = () => setFollowing(false);

  // Scrolling by the bar or the keys counts as looking elsewhere too.
  const handleScrollbar = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget;
    if (
      event.target === box &&
      event.pointerType === "mouse" &&
      event.nativeEvent.offsetX >= box.clientWidth
    ) {
      takeOver();
    }
  };

  const handleScrollKey = (event: KeyboardEvent<HTMLElement>) => {
    if (SCROLL_KEYS.includes(event.key)) {
      takeOver();
    }
  };

  const follow = () => {
    setFollowing(true);
    setAway(null);
  };

  const handleWordClick =
    (segment: TranscriptSegment) => (event: MouseEvent<HTMLButtonElement>) => {
      const target = (event.target as HTMLElement).closest("[data-index]");
      const index = Number(target?.getAttribute("data-index") ?? -1);
      // Keyboard presses have no word under them; start the paragraph.
      seek(index >= 0 ? (flat[index]?.start ?? segment.start) : segment.start);
      setFollowing(true);
    };

  const handleProgress = (event: PointerEvent<HTMLDivElement>) => {
    if (event.type === "pointerdown") {
      if (event.button !== 0) {
        return;
      }
      event.currentTarget.setPointerCapture(event.pointerId);
    } else if (!event.currentTarget.hasPointerCapture(event.pointerId)) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    seek(((event.clientX - rect.left) / rect.width) * duration);
    setFollowing(true);
  };

  const togglePlay = () => {
    if (!playing && timeRef.current >= duration) {
      seek(0);
    }
    setPlaying((p) => !p);
  };

  useImperativeHandle(ref, () => ({
    play: () => {
      if (!playing) {
        togglePlay();
      }
    },
    pause: () => setPlaying(false),
    seek: (seconds) => {
      seek(seconds);
      setFollowing(true);
    },
  }));

  const handleProgressKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, number> = {
      ArrowLeft: -5,
      ArrowDown: -5,
      ArrowRight: 5,
      ArrowUp: 5,
      Home: -duration,
      End: duration,
    };
    if (event.key === " ") {
      event.preventDefault();
      togglePlay();
      return;
    }
    const move = moves[event.key];
    if (move !== undefined) {
      event.preventDefault();
      seek(time + move);
      setFollowing(true);
    }
  };

  // Only the colours you pass; the rest keep their light and dark pair.
  const colours = Object.fromEntries(
    Object.entries({
      "--st-accent": accentColor,
      "--st-accent-text": accentTextColor,
      "--st-highlight": highlightColor,
      "--st-spoken": spokenColor,
    }).filter(([, value]) => value)
  ) as CSSProperties;

  return (
    <div
      className={cn(
        "w-full max-w-[380px] select-none rounded-[28px] bg-muted text-foreground",
        className
      )}
      style={colours}
    >
      {src && (
        <audio
          onDurationChange={(event) => {
            const seconds = event.currentTarget.duration;
            setAudioDuration(Number.isFinite(seconds) ? seconds : undefined);
          }}
          onPause={(event) => {
            // Paused from outside, by a media key or another tab.
            if (event.currentTarget.paused) {
              setPlaying(false);
            }
          }}
          preload="metadata"
          ref={audioRef}
          src={src}
        />
      )}
      {title && (
        <p className="truncate px-6 pt-5 font-semibold text-[17px] leading-tight tracking-[-0.01em]">
          {title}
        </p>
      )}

      <div className="relative">
        <section
          aria-label="Transcript"
          className="h-[196px] overflow-y-auto px-6 py-6 outline-none [scrollbar-width:none] [mask-image:linear-gradient(to_bottom,transparent,black_36px,black_calc(100%-36px),transparent)] focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-inset"
          onKeyDown={handleScrollKey}
          onPointerDown={handleScrollbar}
          onScroll={checkAway}
          onTouchMove={takeOver}
          onWheel={takeOver}
          ref={scrollRef}
        >
          <div className="relative isolate" ref={contentRef}>
            <div
              aria-hidden
              className="pointer-events-none absolute top-0 left-0 -z-10 rounded-md bg-[var(--st-highlight,color-mix(in_oklab,var(--foreground)_11%,transparent))] opacity-0"
              ref={markRef}
            />
            {segments.map((segment, i) => (
              <div
                className={cn(i > 0 && "mt-5")}
                key={`${segment.start}-${segment.speaker}`}
              >
                <div className="mb-0.5 flex items-center gap-1.5 text-[13px]">
                  <span className="font-semibold">{segment.speaker}</span>
                  <button
                    aria-label={`Play from ${formatTime(segment.start)}`}
                    className="rounded text-muted-foreground tabular-nums outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-foreground/60"
                    onClick={() => {
                      seek(segment.start);
                      setFollowing(true);
                    }}
                    type="button"
                  >
                    {formatTime(segment.start)}
                  </button>
                </div>
                <button
                  className="block cursor-pointer rounded-sm text-left font-semibold text-[19px] leading-[30px] tracking-[-0.015em] outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
                  onClick={handleWordClick(segment)}
                  tabIndex={-1}
                  type="button"
                >
                  <Paragraph
                    active={paragraphActive(i, activeSegment, active)}
                    words={words[i]}
                  />
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Back to the spoken word after scrolling away. */}
        <button
          className={cn(
            "absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-[var(--st-accent,var(--foreground))] px-3.5 py-2 font-semibold text-[13px] text-[var(--st-accent-text,var(--background))] outline-none transition-[opacity,translate,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:ring-2 focus-visible:ring-foreground/60 active:scale-[.97] motion-reduce:active:scale-100",
            away
              ? "translate-y-0 opacity-100"
              : "pointer-events-none translate-y-2 opacity-0"
          )}
          onClick={follow}
          tabIndex={away ? 0 : -1}
          type="button"
        >
          {away === "up" ? (
            <ArrowUp aria-hidden className="size-3.5" />
          ) : (
            <ArrowDown aria-hidden className="size-3.5" />
          )}
          Back to now
        </button>
      </div>

      <div className="flex items-center gap-2.5 px-5 pt-1 pb-5">
        <button
          aria-label={playing ? "Pause" : "Play"}
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--st-accent,var(--foreground))] text-[var(--st-accent-text,var(--background))] outline-none transition-[scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[.94] motion-reduce:active:scale-100 focus-visible:ring-2 focus-visible:ring-foreground/60 focus-visible:ring-offset-2 focus-visible:ring-offset-muted"
          onClick={togglePlay}
          type="button"
        >
          {playing ? (
            <Pause aria-hidden className="size-4" fill="currentColor" />
          ) : (
            <Play
              aria-hidden
              className="size-4 translate-x-px"
              fill="currentColor"
            />
          )}
        </button>
        <span className="w-8 text-[13px] font-semibold tabular-nums">
          {formatTime(time)}
        </span>
        <div
          aria-label="Seek"
          aria-valuemax={Math.round(duration)}
          aria-valuemin={0}
          aria-valuenow={Math.round(time)}
          aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
          className="group relative flex h-6 flex-1 cursor-pointer touch-none items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
          onKeyDown={handleProgressKey}
          onPointerDown={handleProgress}
          onPointerMove={handleProgress}
          role="slider"
          tabIndex={0}
        >
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-foreground/10">
            <div
              className="h-full w-full origin-left rounded-full bg-[var(--st-accent,var(--foreground))]"
              style={{ transform: `scaleX(${time / duration})` }}
            />
          </div>
        </div>
        <span className="w-8 text-right text-[13px] text-muted-foreground tabular-nums">
          {formatTime(duration)}
        </span>
        <button
          aria-label={`Playback speed ${rate}x`}
          className="h-8 w-11 shrink-0 rounded-full bg-foreground/[.08] font-semibold text-[13px] tabular-nums outline-none transition-[background-color,scale] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-foreground/[.13] focus-visible:ring-2 focus-visible:ring-foreground/60 active:scale-[.94] motion-reduce:active:scale-100"
          onClick={() => setSpeedIndex((i) => (i + 1) % SPEEDS.length)}
          type="button"
        >
          {rate}×
        </button>
      </div>
    </div>
  );
}
