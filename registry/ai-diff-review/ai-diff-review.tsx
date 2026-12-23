"use client";
// Based on AI Diff Review by Kokonut UI (https://kokonutui.com/docs/ai/ai-diff-review), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.

import { Check, ChevronRight, Redo2, Undo2 } from "lucide-react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "motion/react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export interface DiffLine {
  type: "add" | "remove" | "context";
  text: string;
}

export interface DiffHunk {
  /** First line number of the hunk in the new file. */
  start: number;
  lines: DiffLine[];
}

export type FileDecision = "pending" | "accepted" | "rejected";

export interface FileChange {
  path: string;
  hunks: DiffHunk[];
  /** True for a file the agent created. */
  created?: boolean;
}

export interface AiDiffReviewProps {
  /** The agent's edits. One file makes a single card; more stack inside it. */
  files: FileChange[];
  /** Called when a file is kept ("accepted"), undone ("rejected") or put back to "pending". */
  onDecision?: (path: string, decision: FileDecision) => void;
  /** True while the agent is still writing the last file: new lines rise in and its pills wait. */
  writing?: boolean;
  /** Shows a row on top with the file count, "Undo all" and "Keep all". */
  summary?: boolean;
  /** Turns each file name into a toggle, and folds a file shut once it is decided. */
  collapsible?: boolean;
  /** Shows line numbers of the new file. */
  lineNumbers?: boolean;
  /** Colour of added lines. Defaults to emerald, one text shade per theme. */
  addColor?: string;
  /** Colour of removed lines. Defaults to red, one text shade per theme. */
  removeColor?: string;
  /** Classes for the card. */
  className?: string;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
/** Heights retarget on every streamed line, so they follow a spring. */
const HEIGHT_SPRING = { type: "spring", duration: 0.32, bounce: 0 } as const;
const SWAP_IN = { duration: 0.18, ease: EASE_OUT } as const;
const SWAP_OUT = { duration: 0.12, ease: EASE_OUT } as const;
/** A line lying down flat, and the same line springing back up past level. */
const FOLD = { type: "spring", stiffness: 260, damping: 27 } as const;
const UNFOLD = { type: "spring", stiffness: 300, damping: 15 } as const;
/** The tint drawing back to the left edge. */
const SWEEP = { type: "spring", stiffness: 260, damping: 30 } as const;
/** The two pills trading width. */
const TRADE = { type: "spring", stiffness: 280, damping: 27 } as const;
const POP = { type: "spring", stiffness: 520, damping: 20 } as const;
const STILL = { duration: 0 } as const;
const STAGGER = 0.06;
/** How long after the first fold the tints start to draw back. */
const SETTLE_AFTER = 0.14;
const LINE = 28;
const FOCUS =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";

const countLines = (hunks: DiffHunk[]) => {
  let added = 0;
  let removed = 0;
  for (const hunk of hunks) {
    for (const line of hunk.lines) {
      if (line.type === "add") {
        added += 1;
      } else if (line.type === "remove") {
        removed += 1;
      }
    }
  }
  return { added, removed };
};

const SIGNS: Record<DiffLine["type"], string> = {
  add: "+",
  remove: "−",
  context: "",
};

/**
 * One line of code. The strip turns about its top edge and its row is as tall as
 * the strip looks, so the lines below close up exactly as it folds.
 */
function Line({
  line,
  number,
  decision,
  order,
  rise,
  reduce,
}: {
  line: DiffLine;
  /** Undefined hides the column, null leaves it blank. */
  number: number | null | undefined;
  decision: FileDecision;
  /** Place among the changed lines, for the stagger. */
  order: number;
  rise: boolean;
  reduce: boolean;
}) {
  const changed = line.type !== "context";
  const gone =
    (decision === "accepted" && line.type === "remove") ||
    (decision === "rejected" && line.type === "add");
  const settled = changed && decision !== "pending" && !gone;
  const kept = settled && line.type === "add";
  const angle = useMotionValue(gone ? 90 : 0);
  const sweep = useMotionValue(settled ? 0 : 1);

  useEffect(() => {
    const run = animate(
      angle,
      gone ? 90 : 0,
      reduce ? STILL : { ...(gone ? FOLD : UNFOLD), delay: order * STAGGER }
    );
    return () => run.stop();
  }, [angle, gone, order, reduce]);

  useEffect(() => {
    const run = animate(
      sweep,
      settled ? 0 : 1,
      reduce
        ? STILL
        : { ...SWEEP, delay: order * STAGGER + (settled ? SETTLE_AFTER : 0) }
    );
    return () => run.stop();
  }, [sweep, settled, order, reduce]);

  const height = useTransform(
    angle,
    (a) => Math.max(0, Math.cos((a * Math.PI) / 180)) * LINE
  );
  const rotateX = useTransform(angle, (a) => -Math.min(90, a));
  const opacity = useTransform(angle, (a) =>
    a > 88 ? 0 : 1 - 0.6 * Math.abs(Math.sin((a * Math.PI) / 180))
  );
  const clipPath = useTransform(
    sweep,
    (s) => `inset(1px ${((1 - (s < 0.01 ? 0 : Math.min(1, s))) * 100).toFixed(2)}% 1px 0 round 9px)`
  );
  const tone = line.type === "add" ? "var(--add)" : "var(--remove)";

  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      aria-hidden={gone || undefined}
      data-line={line.type}
      initial={rise && !reduce ? { opacity: 0, y: 3 } : false}
      style={{ height }}
      transition={{ duration: 0.2, ease: EASE_OUT }}
    >
      <motion.div
        className="relative flex origin-top items-center"
        style={{ height: LINE, rotateX, opacity, transformPerspective: 500 }}
      >
        {changed && (
          <>
            <motion.span
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                clipPath,
                background: `color-mix(in oklab, ${tone} 14%, transparent)`,
              }}
            />
            <motion.span
              animate={{ scaleY: kept ? 1 : 0 }}
              aria-hidden="true"
              className="absolute inset-y-[5px] left-0 w-[3px] rounded-full"
              initial={false}
              style={{ background: tone }}
              transition={
                reduce
                  ? STILL
                  : {
                      ...POP,
                      delay: kept ? order * STAGGER + SETTLE_AFTER + 0.08 : 0,
                    }
              }
            />
          </>
        )}
        {number !== undefined && (
          <span
            aria-hidden="true"
            className="relative w-9 shrink-0 select-none pr-1 text-right text-[12px] text-muted-foreground tabular-nums"
          >
            {number}
          </span>
        )}
        <motion.span
          animate={{ scale: settled ? 0 : 1 }}
          aria-hidden="true"
          className="relative w-7 shrink-0 select-none text-center"
          initial={false}
          style={{ color: tone }}
          transition={
            reduce ? STILL : { ...POP, damping: 30, delay: order * STAGGER }
          }
        >
          {SIGNS[line.type]}
        </motion.span>
        {changed && !settled && (
          <span className="sr-only">
            {line.type === "add" ? "Added: " : "Removed: "}
          </span>
        )}
        <span
          className={cn(
            "relative whitespace-pre pr-3 transition-colors duration-300",
            line.type === "context" && "text-muted-foreground"
          )}
          style={
            changed
              ? {
                  color: settled
                    ? "var(--foreground)"
                    : line.type === "add"
                      ? "var(--add-text)"
                      : "var(--remove-text)",
                }
              : undefined
          }
        >
          {line.text || " "}
        </span>
      </motion.div>
    </motion.div>
  );
}

function Code({
  hunks,
  decision,
  writing,
  numbered,
  reduce,
}: {
  hunks: DiffHunk[];
  decision: FileDecision;
  writing: boolean;
  numbered: boolean;
  reduce: boolean;
}) {
  let order = 0;
  return (
    <div className="overflow-x-auto overflow-y-hidden font-mono text-[14px] [scrollbar-width:none]">
      <div className="grid w-max min-w-full gap-3">
        {hunks.map((hunk) => {
          let number = hunk.start;
          return (
            <div key={hunk.start}>
              {hunk.lines.map((line, index) => {
                const own = line.type === "remove" ? null : number;
                if (line.type !== "remove") {
                  number += 1;
                }
                return (
                  <Line
                    decision={decision}
                    // Lines of a hunk only ever append.
                    key={index}
                    line={line}
                    number={numbered ? own : undefined}
                    order={line.type === "context" ? 0 : order++}
                    reduce={reduce}
                    rise={writing}
                  />
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * Animates to the measured height of its content, so a diff that grows a
 * line at a time glides open instead of stepping, and an expand that starts
 * mid-stream never snaps at the end. Content stays mounted while closed.
 */
function Collapse({
  open,
  id,
  reduce,
  children,
}: {
  open: boolean;
  id: string;
  reduce: boolean;
  children: ReactNode;
}) {
  const innerRef = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const element = innerRef.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <motion.div
      animate={{ height: open ? height : 0, opacity: open ? 1 : 0 }}
      className="overflow-hidden"
      id={id}
      inert={!open}
      initial={false}
      transition={
        reduce
          ? STILL
          : { height: HEIGHT_SPRING, opacity: open ? SWAP_IN : SWAP_OUT }
      }
    >
      <div ref={innerRef}>{children}</div>
    </motion.div>
  );
}

/** Text that rolls: the old one leaves on top, the new one comes from below. */
function Roll({
  id,
  fill = false,
  children,
}: {
  id: string;
  /** Spans the parent and centres the text, so a change of width never moves it sideways. */
  fill?: boolean;
  children: ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <span
      className={cn(
        "relative h-5 leading-5 [clip-path:inset(0_-200px)]",
        fill ? "block w-full" : "inline-grid"
      )}
    >
      <AnimatePresence initial={false} mode={fill ? "sync" : "popLayout"}>
        <motion.span
          animate={{ y: 0, opacity: 1 }}
          className={cn(
            "flex items-center justify-center gap-1.5 whitespace-nowrap",
            fill && "absolute inset-0"
          )}
          exit={{ y: -20, opacity: 0 }}
          initial={{ y: 20, opacity: 0 }}
          key={id}
          transition={
            reduce ? STILL : { type: "spring", stiffness: 420, damping: 32 }
          }
        >
          {children}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

const PILL = cn(
  "relative flex h-11 min-w-0 cursor-pointer items-center justify-center overflow-hidden rounded-full font-semibold text-[15px] tracking-[-0.01em] disabled:cursor-default",
  "[transition:background-color_.3s,color_.3s,scale_.22s_cubic-bezier(.23,1,.32,1)] enabled:active:scale-[.97] motion-reduce:active:scale-100",
  FOCUS
);
const QUIET = "bg-foreground/[.07] text-foreground";

/**
 * Undo and Keep. The one you choose takes the width and says what happened; the
 * other shrinks to a circle that puts the change back up for review.
 */
function Pills({
  path,
  decision,
  onDecide,
  reduce,
}: {
  path: string;
  decision: FileDecision;
  onDecide: (decision: FileDecision) => void;
  reduce: boolean;
}) {
  const undoRef = useRef<HTMLButtonElement>(null);
  const keepRef = useRef<HTMLButtonElement>(null);
  // The chosen pill turns into a label, so focus moves to the one that reopens.
  const refocus = useRef(false);
  const target = decision === "pending" ? 0.5 : decision === "rejected" ? 1 : 0;
  const share = useMotionValue(target);

  useEffect(() => {
    const run = animate(share, target, reduce ? STILL : TRADE);
    return () => run.stop();
  }, [share, target, reduce]);

  useEffect(() => {
    if (!refocus.current) {
      return;
    }
    refocus.current = false;
    (decision === "accepted" ? undoRef : keepRef).current?.focus();
  }, [decision]);

  const press = (next: FileDecision) => {
    refocus.current =
      document.activeElement === undoRef.current ||
      document.activeElement === keepRef.current;
    onDecide(next);
  };
  const pending = decision === "pending";

  return (
    <motion.div
      className="flex gap-2"
      style={{ "--share": share } as unknown as CSSProperties}
    >
      <button
        aria-label={pending ? `Undo ${path}` : decision === "accepted" ? `Review ${path} again` : undefined}
        className={cn(PILL, QUIET, "shrink-0")}
        data-pill="undo"
        disabled={decision === "rejected"}
        onClick={() => press(pending ? "rejected" : "pending")}
        ref={undoRef}
        style={{ width: "calc(44px + (100% - 96px) * var(--share))" }}
        type="button"
      >
        <Roll fill id={decision}>
          {pending && "Undo"}
          {decision === "rejected" && "Undone"}
          {decision === "accepted" && (
            <Undo2 aria-hidden="true" className="size-[18px]" />
          )}
        </Roll>
      </button>
      <button
        aria-label={pending ? `Keep ${path}` : decision === "rejected" ? `Review ${path} again` : undefined}
        className={cn(
          PILL,
          "flex-1",
          pending ? "bg-foreground text-background" : QUIET
        )}
        data-pill="keep"
        disabled={decision === "accepted"}
        onClick={() => press(pending ? "accepted" : "pending")}
        ref={keepRef}
        type="button"
      >
        <Roll fill id={decision}>
          {pending && "Keep"}
          {decision === "accepted" && (
            <>
              <Check
                aria-hidden="true"
                className="size-[18px]"
                strokeWidth={2.5}
                style={{ color: "var(--add)" }}
              />
              Kept
            </>
          )}
          {decision === "rejected" && (
            <Redo2 aria-hidden="true" className="size-[18px]" />
          )}
        </Roll>
      </button>
    </motion.div>
  );
}

function FileSection({
  file,
  decision,
  open,
  writing,
  collapsible,
  numbered,
  onToggle,
  onDecide,
}: {
  file: FileChange;
  decision: FileDecision;
  open: boolean;
  writing: boolean;
  collapsible: boolean;
  numbered: boolean;
  onToggle: () => void;
  onDecide: (decision: FileDecision) => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const codeId = useId();
  const { added, removed } = countLines(file.hunks);
  const undone = decision === "rejected";
  const slash = file.path.lastIndexOf("/");
  const dir = file.path.slice(0, Math.max(0, slash));
  const name = file.path.slice(slash + 1);
  const isOpen = !collapsible || (open && decision === "pending");

  const title = (
    <>
      {collapsible && (
        <ChevronRight
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 self-center text-muted-foreground transition-[rotate,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
            isOpen && "rotate-90",
            decision !== "pending" && "opacity-0"
          )}
        />
      )}
      <b
        className={cn(
          "truncate font-semibold text-[17px] leading-6 tracking-[-0.01em] transition-colors duration-200",
          undone && file.created && "text-muted-foreground line-through"
        )}
      >
        {name}
      </b>
      <span className="truncate text-[13px] text-muted-foreground">{dir}</span>
    </>
  );

  return (
    <li>
      <div className="flex items-baseline gap-3">
        {collapsible ? (
          <button
            aria-controls={codeId}
            aria-expanded={isOpen}
            className={cn(
              "flex min-w-0 flex-1 cursor-pointer items-baseline gap-2 rounded-md text-left disabled:cursor-default",
              FOCUS
            )}
            disabled={decision !== "pending" || writing}
            onClick={onToggle}
            type="button"
          >
            {title}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-baseline gap-2">{title}</div>
        )}
        <span className="flex shrink-0 gap-2 font-medium text-[13px] tabular-nums">
          <span style={{ color: "var(--add-text)" }}>
            <Roll id={`${undone ? 0 : added}`}>+{undone ? 0 : added}</Roll>
          </span>
          <span style={{ color: "var(--remove-text)" }}>
            <Roll id={`${undone ? 0 : removed}`}>−{undone ? 0 : removed}</Roll>
          </span>
        </span>
      </div>
      <Folder id={codeId} on={collapsible} open={isOpen} reduce={reduce}>
        <div className="pt-3">
          <Code
            decision={decision}
            hunks={file.hunks}
            numbered={numbered}
            reduce={reduce}
            writing={writing}
          />
        </div>
      </Folder>
      {/* Kept in the layout while writing, so nothing jumps when they arrive. */}
      <div
        className={cn(
          "pt-4 transition-opacity duration-200",
          writing && "opacity-0"
        )}
        inert={writing}
      >
        <Pills
          decision={decision}
          onDecide={onDecide}
          path={file.path}
          reduce={reduce}
        />
      </div>
      <output className="sr-only">
        {decision === "accepted" && `${file.path} kept`}
        {undone && `${file.path} undone`}
      </output>
    </li>
  );
}

function Folder({
  on,
  children,
  ...collapse
}: {
  on: boolean;
  open: boolean;
  id: string;
  reduce: boolean;
  children: ReactNode;
}) {
  return on ? <Collapse {...collapse}>{children}</Collapse> : children;
}

/**
 * A coding agent's edit, waiting for you. Keep it and the old lines fold away while
 * the new ones settle into the code; undo it and the new lines fold instead. The
 * change can be put back up for review at any point, even halfway through a fold.
 */
export function AiDiffReview({
  files,
  onDecision,
  writing = false,
  summary = false,
  collapsible = false,
  lineNumbers = false,
  addColor,
  removeColor,
  className,
}: AiDiffReviewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [decisions, setDecisions] = useState<Record<string, FileDecision>>({});
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  // "Undo all" and "Keep all" leave once used; focus moves to the first file
  // instead of dropping to the page.
  const bulkFocus = useRef(false);

  const decide = (path: string, decision: FileDecision) => {
    setDecisions((current) => ({ ...current, [path]: decision }));
    onDecision?.(path, decision);
  };
  const decisionOf = (path: string) => decisions[path] ?? "pending";
  const writingPath = writing ? files.at(-1)?.path : undefined;
  const pending = files.filter((file) => decisionOf(file.path) === "pending");
  const kept = files.filter(
    (file) => decisionOf(file.path) === "accepted"
  ).length;
  const allDecided = !writing && files.length > 0 && pending.length === 0;
  // While streaming, only the file being written is open.
  const isOpen = (path: string) =>
    writingPath === undefined
      ? (opened[path] ?? path === files.at(-1)?.path)
      : path === writingPath;

  const decideAll = (decision: FileDecision) => {
    bulkFocus.current = Boolean(
      rootRef.current?.contains(document.activeElement)
    );
    for (const file of pending) {
      decide(file.path, decision);
    }
  };
  useEffect(() => {
    if (!(allDecided && bulkFocus.current)) {
      return;
    }
    bulkFocus.current = false;
    rootRef.current
      ?.querySelector<HTMLButtonElement>("[data-pill]:enabled")
      ?.focus();
  }, [allDecided]);

  let title = `${files.length} ${files.length === 1 ? "file" : "files"} changed`;
  if (writing) {
    title = "Editing files";
  } else if (allDecided) {
    title = `${kept} of ${files.length} kept`;
  }

  return (
    <div
      className={cn(
        "w-[440px] max-w-full rounded-[28px] bg-muted p-5 text-foreground",
        "[--add-text:var(--color-emerald-800)] [--add:var(--color-emerald-500)] [--remove-text:var(--color-red-800)] [--remove:var(--color-red-500)]",
        "dark:[--add-text:var(--color-emerald-200)] dark:[--remove-text:var(--color-red-200)]",
        className
      )}
      ref={rootRef}
      style={
        {
          ...(addColor && {
            "--add": addColor,
            "--add-text": `color-mix(in oklab, ${addColor} 45%, var(--foreground))`,
          }),
          ...(removeColor && {
            "--remove": removeColor,
            "--remove-text": `color-mix(in oklab, ${removeColor} 45%, var(--foreground))`,
          }),
        } as CSSProperties
      }
    >
      {summary && (
        <div className="mb-5 flex h-9 items-center gap-2">
          <output className="mr-auto font-semibold text-[17px] tracking-[-0.01em]">
            <Roll id={title}>{title}</Roll>
          </output>
          {!(writing || allDecided) && files.length > 0 && (
            <>
              <button
                className={cn(PILL, QUIET, "h-9 px-4 text-[13px]")}
                onClick={() => decideAll("rejected")}
                type="button"
              >
                Undo all
              </button>
              <button
                className={cn(
                  PILL,
                  "h-9 bg-foreground px-4 text-[13px] text-background"
                )}
                onClick={() => decideAll("accepted")}
                type="button"
              >
                Keep all
              </button>
            </>
          )}
        </div>
      )}
      <ul className="grid grid-cols-[minmax(0,1fr)] gap-7">
        {files.map((file) => (
          <FileSection
            collapsible={collapsible}
            decision={decisionOf(file.path)}
            file={file}
            key={file.path}
            numbered={lineNumbers}
            onDecide={(decision) => decide(file.path, decision)}
            onToggle={() =>
              setOpened((current) => ({
                ...current,
                [file.path]: !isOpen(file.path),
              }))
            }
            open={isOpen(file.path)}
            writing={file.path === writingPath}
          />
        ))}
        {files.length === 0 && (
          <li className="text-[13px] text-muted-foreground">
            Waiting for edits…
          </li>
        )}
      </ul>
    </div>
  );
}
