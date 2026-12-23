"use client";

// Based on File Upload by Kokonut UI (https://kokonutui.com/docs/inputs/file-upload), MIT, (c) 2025 kokonutUI. See licenses/kokonutui.md.
import { ArrowDown, RotateCw, X } from "lucide-react";
import {
  animate,
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  type MotionValue,
} from "motion/react";
import {
  type ChangeEvent,
  type ClipboardEvent,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export interface FileError {
  message: string;
  code: string;
}

export interface UploadHelpers {
  /** Report upload progress from 0 to 100. */
  onProgress: (percent: number) => void;
  /** Aborted when the row is removed or the component unmounts. */
  signal: AbortSignal;
}

export interface FileUploadHandle {
  /** Drops files in, as if someone let go of them over the zone. */
  add: (files: File[]) => void;
  /** Takes every file out and cancels what is still uploading. */
  clear: () => void;
}

export interface FileUploadProps {
  /**
   * Uploads one file. Called once per file, a few at a time. Resolve to mark
   * it done, reject to show the error with a Retry button. When omitted,
   * uploads are simulated over `uploadDelay`.
   */
  onUpload?: (file: File, helpers: UploadHelpers) => Promise<void>;
  /** Called when a file has finished uploading. */
  onUploadSuccess?: (file: File) => void;
  /** Called for validation errors and failed uploads. */
  onUploadError?: (error: FileError, file: File) => void;
  /** Called with every uploaded file once nothing is queued or in flight. */
  onComplete?: (files: File[]) => void;
  /** Called when a file is taken out (cancelling its upload if needed). */
  onFileRemove?: (file: File) => void;
  /** MIME types ("image/png"), wildcards ("image/*") or extensions (".pdf"). Any file when left out. */
  acceptedFileTypes?: string[];
  /** Maximum size of each file in bytes. No limit when left out. */
  maxFileSize?: number;
  /** Take several files, with a row for each under the zone. Off, a new file replaces the old one. */
  multiple?: boolean;
  /** Maximum number of files when `multiple`. */
  maxFiles?: number;
  /** Simulated upload duration per file in ms, used without `onUpload`. */
  uploadDelay?: number;
  /** Simulated uploads only: the first attempt of every third file fails. */
  simulateFailure?: boolean;
  /** Your own check. Return an error to turn the file away. */
  validateFile?: (file: File) => FileError | null;
  /** Text of the empty zone. */
  title?: string;
  /** Colour of the drop zone. Defaults to the theme's muted tone. */
  color?: string;
  /** What rises in the sheet while it uploads. Defaults to the theme's foreground. */
  fillColor?: string;
  /** The sheet once it is up. */
  successColor?: string;
  /** The sheet and the message of a failed file. */
  errorColor?: string;
  /** `add` and `clear` from code. */
  ref?: Ref<FileUploadHandle>;
  /** Extra classes for the root. */
  className?: string;
}

type ItemStatus = "queued" | "uploading" | "done" | "error" | "rejected";

interface QueueItem {
  id: string;
  file: File;
  index: number;
  status: ItemStatus;
  progress: number;
  attempts: number;
  error?: FileError;
  /** Where it was let go, from the place it lands in. */
  from?: { x: number; y: number };
  previewUrl?: string;
}

const CONCURRENCY = 3;
const SIMULATED_TICK = 80;
const EASE_OUT = [0.23, 1, 0.32, 1] as const;
// The sheet: it falls with gravity, then the zone gives way and both spring back.
const SHEET_W = 104;
const SHEET_H = 132;
const FALL_FROM = -190;
const FALL = { duration: 0.3, ease: [0.55, 0, 0.9, 0.55] } as const;
const LAND = { type: "spring", stiffness: 520, damping: 16 } as const;
const ASIDE = { type: "spring", stiffness: 260, damping: 24 } as const;
/** Most sheets drawn at once; the rows list every file. */
const MAX_SHEETS = 5;
const SHEET_SHAPE = `path("M18 0H74L104 30V114a18 18 0 0 1-18 18H18A18 18 0 0 1 0 114V18A18 18 0 0 1 18 0Z")`;
const FILE_SIZES = ["B", "KB", "MB", "GB", "TB"] as const;
// Module constant, so the default does not change identity every render.
const NO_ACCEPTED_TYPES: string[] = [];

const formatBytes = (bytes: number): string => {
  if (!bytes) {
    return "0 B";
  }
  const i = Math.min(
    Math.floor(Math.log(bytes) / Math.log(1024)),
    FILE_SIZES.length - 1
  );
  const value = bytes / 1024 ** i;
  return `${value >= 10 || i === 0 ? Math.round(value) : Number(value.toFixed(1))} ${FILE_SIZES[i]}`;
};

// Accepts exact MIME types ("image/png"), wildcards ("image/*") and
// extensions (".pdf"), like the input's `accept` attribute.
const matchesAcceptedType = (file: File, acceptedType: string): boolean => {
  const accepted = acceptedType.trim().toLowerCase();
  if (!accepted) {
    return false;
  }
  if (accepted.startsWith(".")) {
    return file.name.toLowerCase().endsWith(accepted);
  }
  const fileType = file.type.toLowerCase();
  if (accepted.endsWith("/*")) {
    return fileType.startsWith(accepted.slice(0, -1));
  }
  return fileType === accepted;
};

// ".pdf" -> "PDF", "image/svg+xml" -> "SVG", "image/*" -> "images".
const describeAcceptedType = (acceptedType: string): string => {
  const accepted = acceptedType.trim();
  if (accepted.startsWith(".")) {
    return accepted.slice(1).toUpperCase();
  }
  const [kind = "", subtype = ""] = accepted.split("/");
  if (subtype === "*") {
    return `${kind.toLowerCase()}s`;
  }
  return subtype.split("+")[0].toUpperCase();
};

const describeAcceptedTypes = (acceptedTypes: string[]): string => {
  const labels = acceptedTypes.map(describeAcceptedType).filter(Boolean);
  if (!labels.length) {
    return "Any file";
  }
  const text =
    labels.length > 1
      ? `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}`
      : labels[0];
  return text.charAt(0).toUpperCase() + text.slice(1);
};

const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) {
    return "FILE";
  }
  return name
    .slice(dot + 1)
    .slice(0, 4)
    .toUpperCase();
};

const clampProgress = (value: number) => Math.min(Math.max(value, 0), 100);

const isFileDrag = (e: { dataTransfer: DataTransfer | null }) =>
  Boolean(e.dataTransfer?.types.includes("Files"));

const countDraggedFiles = (dataTransfer: DataTransfer): number => {
  let count = 0;
  for (const item of dataTransfer.items) {
    if (item.kind === "file") {
      count += 1;
    }
  }
  return count;
};

// Default upload: advances in uneven steps, like a real network would.
const simulateUpload = (
  { onProgress, signal }: UploadHelpers,
  duration: number,
  shouldFail: boolean
): Promise<void> =>
  new Promise((resolve, reject) => {
    if (duration <= 0) {
      resolve();
      return;
    }
    let progress = 0;
    const interval = setInterval(() => {
      progress = Math.min(
        progress +
          (100 * SIMULATED_TICK * (0.4 + Math.random() * 1.2)) / duration,
        100
      );
      if (shouldFail && progress >= 58) {
        clearInterval(interval);
        reject(new Error("Connection lost"));
        return;
      }
      onProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        resolve();
      }
    }, SIMULATED_TICK);
    signal.addEventListener(
      "abort",
      () => {
        clearInterval(interval);
        reject(new DOMException("Upload cancelled", "AbortError"));
      },
      { once: true }
    );
  });

const buildItems = (
  files: File[],
  {
    room,
    validate,
    nextId,
    from,
  }: {
    room: number;
    validate: (file: File) => FileError | null;
    nextId: () => { id: string; index: number };
    from?: { x: number; y: number };
  }
) => {
  const added: QueueItem[] = [];
  let accepted = 0;
  let skipped = 0;
  for (const file of files) {
    const error = validate(file) ?? undefined;
    if (!error && accepted >= room) {
      skipped += 1;
      continue;
    }
    if (!error) {
      accepted += 1;
    }
    const { id, index } = nextId();
    added.push({
      id,
      file,
      index,
      status: error ? "rejected" : "queued",
      progress: 0,
      attempts: 0,
      error,
      from,
      previewUrl:
        !error && file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : undefined,
    });
  }
  return { added, skipped };
};

const summarize = (items: QueueItem[]) => {
  let done = 0;
  let failed = 0;
  let busy = false;
  for (const item of items) {
    if (item.status === "done") {
      done += 1;
    } else if (item.status === "error" || item.status === "rejected") {
      failed += 1;
    } else {
      busy = true;
    }
  }
  return { done, failed, busy };
};

const zoneCopy = ({
  isFull,
  overZone,
  windowDrag,
  multiple,
  limit,
  maxFileSize,
  acceptedFileTypes,
  title,
}: {
  title?: string;
  isFull: boolean;
  overZone: number;
  windowDrag: boolean;
  multiple: boolean;
  limit: number;
  maxFileSize: number;
  acceptedFileTypes: string[];
}) => {
  const noun = multiple ? "files" : "a file";
  if (isFull) {
    return { title: "That is all of them", hint: "Remove a file to add another" };
  }
  const limits = [
    acceptedFileTypes.length ? describeAcceptedTypes(acceptedFileTypes) : "",
    Number.isFinite(maxFileSize) ? `up to ${formatBytes(maxFileSize)}` : "",
    multiple ? `${limit} at most` : "",
  ].filter(Boolean);
  const hint = limits.length ? limits.join(", ") : "or press to choose one";
  if (overZone) {
    return {
      title: overZone === 1 ? "Let go" : `Let go of ${overZone} files`,
      hint,
    };
  }
  return { title: windowDrag ? `Drop ${noun} here` : (title ?? `Drop ${noun}`), hint };
};

const DoneCheck = ({
  reduceMotion,
  className,
}: {
  reduceMotion: boolean | null;
  className?: string;
}) => (
  <svg aria-hidden="true" className={className} fill="none" viewBox="0 0 16 16">
    <motion.path
      animate={{ pathLength: 1 }}
      d="M3.5 8.5 6.5 11.5 12.5 4.5"
      initial={{ pathLength: reduceMotion ? 1 : 0 }}
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.75"
      transition={{ duration: 0.32, ease: EASE_OUT, delay: 0.05 }}
    />
  </svg>
);

/**
 * The file as an object. It falls from where it was let go, lands on its foot and fills from the
 * bottom as it uploads: a picture develops, any other file fills with colour.
 */
const Sheet = ({
  item,
  place,
  count,
  zone,
  reduceMotion,
}: {
  item: QueueItem;
  place: number;
  count: number;
  /** How far the zone is pushed down; the sheet pushes it when it lands. */
  zone: MotionValue<number>;
  reduceMotion: boolean | null;
}) => {
  const failed = item.status === "error" || item.status === "rejected";
  const done = item.status === "done";
  const image = item.previewUrl ? `url("${item.previewUrl}")` : undefined;
  const drop = useMotionValue(reduceMotion ? 0 : FALL_FROM);
  const shiftX = useMotionValue(reduceMotion ? 0 : (item.from?.x ?? 0));
  const squash = useMotionValue(1);
  const stretch = useMotionValue(1);
  const start = useRef(item.from?.y ?? FALL_FROM);

  useEffect(() => {
    if (reduceMotion) {
      return;
    }
    drop.jump(start.current);
    const runs = [
      animate(shiftX, 0, FALL),
      animate(drop, 0, {
        ...FALL,
        onComplete: () => {
          squash.jump(0.84);
          stretch.jump(1.09);
          zone.jump(9);
          runs.push(
            animate(squash, 1, LAND),
            animate(stretch, 1, LAND),
            animate(zone, 0, LAND)
          );
        },
      }),
    ];
    return () => {
      for (const run of runs) {
        run.stop();
      }
      zone.jump(0);
    };
  }, [drop, reduceMotion, shiftX, squash, stretch, zone]);

  // Settled: one small hop, as the check draws.
  useEffect(() => {
    if (!done || reduceMotion) {
      return;
    }
    squash.jump(1.09);
    stretch.jump(1.09);
    const runs = [animate(squash, 1, LAND), animate(stretch, 1, LAND)];
    return () => {
      for (const run of runs) {
        run.stop();
      }
    };
  }, [done, reduceMotion, squash, stretch]);

  const mid = place - (count - 1) / 2;
  // Several stand side by side on the same floor, smaller as they come.
  const fit = Math.min(1, 320 / (count * (SHEET_W + 10)));
  const step = (SHEET_W + 10) * fit;
  const label = extensionOf(item.file.name);

  return (
    <motion.span
      animate={{ x: mid * step, opacity: 1, scale: fit, y: 0 }}
      className="absolute top-0 left-1/2 block"
      exit={
        reduceMotion
          ? { opacity: 0, transition: { duration: 0 } }
          : {
              y: 36,
              scale: 0.7 * fit,
              opacity: 0,
              transition: { duration: 0.2, ease: EASE_OUT },
            }
      }
      initial={{ x: mid * step, scale: fit }}
      style={{
        marginLeft: -SHEET_W / 2,
        width: SHEET_W,
        height: SHEET_H,
        transformOrigin: "50% 100%",
      }}
      transition={reduceMotion ? { duration: 0 } : ASIDE}
    >
      <motion.span
        animate={
          failed && !reduceMotion ? { rotate: [0, -4, 4, -3, 3, 0] } : undefined
        }
        className="block size-full drop-shadow-[0_1px_1.5px_rgb(0_0_0/.14)] dark:drop-shadow-none"
        style={{ x: shiftX, y: drop, transformOrigin: "50% 100%" }}
        transition={{ duration: 0.3, ease: "easeOut" }}
      >
        <motion.span
          className="relative block size-full overflow-hidden bg-[var(--paper)] [--paper:var(--background)] dark:[--paper:color-mix(in_oklab,var(--foreground)_17%,var(--muted))]"
          style={{
            clipPath: SHEET_SHAPE,
            scaleX: stretch,
            scaleY: squash,
            transformOrigin: "50% 100%",
          }}
        >
          <span
            className="absolute inset-0 bg-cover bg-center opacity-25 saturate-0"
            style={{ backgroundImage: image }}
          />
          {!image && <SheetLabel text={label} />}
          <span
            className={cn(
              "absolute inset-0 bg-cover bg-center transition-[clip-path,background-color] duration-200 ease-linear",
              // A retry starts from zero at once instead of rewinding.
              item.progress === 0 && !failed && "transition-none",
              done && "duration-300 ease-out"
            )}
            style={{
              clipPath: `inset(${failed && item.progress === 0 ? 0 : 100 - item.progress}% 0 0 0)`,
              backgroundColor: failed
                ? "var(--error)"
                : done
                  ? "var(--success)"
                  : "var(--fill)",
              backgroundImage: failed ? undefined : image,
              color: failed ? "#fff" : "var(--on-fill)",
            }}
          >
            {!image && !done && <SheetLabel text={label} />}
          </span>
          {done && (
            <span className="absolute inset-0 grid place-items-center text-white">
              <motion.span
                animate={{ scale: 1 }}
                className="grid size-14 place-items-center rounded-full"
                initial={{ scale: reduceMotion ? 1 : 0.4 }}
                style={{ backgroundColor: image ? "var(--success)" : undefined }}
                transition={LAND}
              >
                <DoneCheck
                  className={image ? "size-8" : "size-14"}
                  reduceMotion={reduceMotion}
                />
              </motion.span>
            </span>
          )}
          {/* The folded corner. */}
          <span
            className="absolute top-0 right-0 size-[30px] rounded-bl-[10px] bg-[color-mix(in_oklab,var(--paper),var(--foreground)_14%)]"
          />
        </motion.span>
      </motion.span>
    </motion.span>
  );
};

const SheetLabel = ({ text }: { text: string }) => (
  <span className="absolute bottom-3.5 left-4 text-[17px] font-semibold tracking-[-0.01em]">
    {text}
  </span>
);

/** The empty place where a file lands. */
const Slot = ({
  ready,
  over,
  hidden,
}: {
  ready: boolean;
  over: boolean;
  /** Several files share the floor: no single place to point at. */
  hidden: boolean;
}) => (
  <span
    className={cn(
      "absolute top-0 left-1/2 grid place-items-center bg-foreground/[.07] text-muted-foreground transition-[scale,background-color,color,opacity] duration-200 ease-[cubic-bezier(.23,1,.32,1)] group-hover/zone:bg-foreground/[.1] group-hover/zone:text-foreground motion-reduce:transition-none",
      ready && "bg-foreground/[.1] text-foreground motion-safe:scale-105",
      over && "bg-foreground/[.14] motion-safe:scale-110",
      hidden && "opacity-0"
    )}
    style={{
      width: SHEET_W,
      height: SHEET_H,
      marginLeft: -SHEET_W / 2,
      clipPath: SHEET_SHAPE,
    }}
  >
    <ArrowDown aria-hidden="true" className="size-8" strokeWidth={2.2} />
  </span>
);

/** A line of text whose old words roll out on top while the new ones roll in from below. */
const Roll = ({
  id,
  reduceMotion,
  className,
  children,
}: {
  id: string;
  reduceMotion: boolean | null;
  className?: string;
  children: ReactNode;
}) => (
  // Not a drag target: its words change under the drag, and a removed target never says it was left.
  <span className={cn("pointer-events-none relative block w-full overflow-hidden", className)}>
    <AnimatePresence initial={false}>
      <motion.span
        animate={{ y: 0, opacity: 1 }}
        className="absolute inset-x-0 top-0 truncate"
        exit={{ y: reduceMotion ? 0 : -16, opacity: 0 }}
        initial={{ y: reduceMotion ? 0 : 16, opacity: 0 }}
        key={id}
        transition={{ duration: reduceMotion ? 0 : 0.24, ease: EASE_OUT }}
      >
        {children}
      </motion.span>
    </AnimatePresence>
  </span>
);

const statusLine = (item: QueueItem): string => {
  switch (item.status) {
    case "queued":
      return "Waiting";
    case "uploading":
      return `${Math.round(item.progress)}%`;
    case "done":
      return "Uploaded";
    case "error":
    case "rejected":
      return item.error?.message ?? "Upload failed";
    default:
      return "";
  }
};

const quietButton =
  "flex h-9 cursor-pointer items-center justify-center rounded-full bg-foreground/[.07] text-[13px] font-medium transition-[background-color,scale] duration-150 hover:bg-foreground/[.12] active:scale-[.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80";

const QueueRow = ({
  item,
  reduceMotion,
  onRemove,
  onRetry,
}: {
  item: QueueItem;
  reduceMotion: boolean | null;
  onRemove: (id: string) => void;
  onRetry: (id: string) => void;
}) => {
  const failed = item.status === "error" || item.status === "rejected";
  const inFlight = item.status === "uploading" || item.status === "queued";
  const name = item.file.name;

  return (
    <motion.li
      animate={{ height: "auto", opacity: 1 }}
      className="overflow-hidden"
      exit={{
        height: 0,
        opacity: 0,
        transition: {
          height: { duration: reduceMotion ? 0 : 0.2, ease: EASE_OUT },
          opacity: { duration: 0.12, ease: EASE_OUT },
        },
      }}
      initial={{ height: 0, opacity: 0 }}
      transition={{
        height: reduceMotion
          ? { duration: 0 }
          : { type: "spring", duration: 0.35, bounce: 0 },
        opacity: {
          duration: 0.2,
          ease: EASE_OUT,
          delay: reduceMotion ? 0 : 0.05,
        },
      }}
    >
      <div className="flex items-center gap-3 py-1.5 pl-5">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] leading-5 font-medium">{name}</p>
          <p
            className="truncate text-[13px] text-muted-foreground tabular-nums"
            style={{ color: failed ? "var(--error)" : undefined }}
          >
            {failed ? "" : `${formatBytes(item.file.size)}, `}
            {statusLine(item)}
          </p>
        </div>
        {item.status === "error" && (
          <button
            aria-label={`Retry ${name}`}
            className={cn(quietButton, "gap-1.5 px-3.5")}
            onClick={() => onRetry(item.id)}
            type="button"
          >
            <RotateCw aria-hidden="true" className="size-3.5" />
            Retry
          </button>
        )}
        <button
          aria-label={inFlight ? `Cancel ${name}` : `Remove ${name}`}
          className={cn(quietButton, "w-9")}
          onClick={() => onRemove(item.id)}
          type="button"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      </div>
    </motion.li>
  );
};

/**
 * A drop zone where the file is the object: it lands with weight, fills as it uploads and
 * settles as done.
 */
export function FileUpload({
  onUpload,
  onUploadSuccess,
  onUploadError,
  onComplete,
  onFileRemove,
  acceptedFileTypes = NO_ACCEPTED_TYPES,
  maxFileSize = Number.POSITIVE_INFINITY,
  multiple = false,
  maxFiles = 5,
  uploadDelay = 2000,
  simulateFailure = false,
  validateFile,
  title: emptyTitle,
  color,
  fillColor,
  successColor = "#10b981",
  errorColor = "#ef4444",
  ref,
  className,
}: FileUploadProps) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [windowDrag, setWindowDrag] = useState(false);
  const [overZone, setOverZone] = useState(0);
  const reduceMotion = useReducedMotion();
  const baseId = useId();
  const hintId = `${baseId}-hint`;
  const stageRef = useRef<HTMLSpanElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const zoneRef = useRef<HTMLButtonElement>(null);
  const nextIndex = useRef(0);
  const controllers = useRef(new Map<string, AbortController>());
  const previewUrls = useRef(new Map<string, string>());
  const wasBusy = useRef(false);

  // Latest callbacks, read from async upload code without re-running effects.
  const latest = useRef({
    onUpload,
    onUploadSuccess,
    onUploadError,
    onComplete,
    uploadDelay,
    simulateFailure,
  });
  useEffect(() => {
    latest.current = {
      onUpload,
      onUploadSuccess,
      onUploadError,
      onComplete,
      uploadDelay,
      simulateFailure,
    };
  });

  const limit = multiple ? Math.max(1, maxFiles) : 1;
  const counted = items.filter((item) => item.status !== "rejected").length;
  // One file at a time: the next one takes its place.
  const isFull = multiple && counted >= limit;
  const zoneDip = useMotionValue(0);

  const updateItem = useCallback(
    (id: string, patch: Partial<QueueItem>) =>
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      ),
    []
  );

  const runUpload = useCallback(
    (item: QueueItem) => {
      const controller = new AbortController();
      controllers.current.set(item.id, controller);
      const { signal } = controller;
      const cb = latest.current;

      const onProgress = (percent: number) => {
        if (!signal.aborted) {
          updateItem(item.id, { progress: clampProgress(percent) });
        }
      };
      const succeed = () => {
        if (signal.aborted) {
          return;
        }
        controllers.current.delete(item.id);
        updateItem(item.id, { status: "done", progress: 100 });
        latest.current.onUploadSuccess?.(item.file);
      };
      const fail = (reason: unknown) => {
        if (signal.aborted) {
          return;
        }
        controllers.current.delete(item.id);
        const error = {
          message:
            reason instanceof Error && reason.message
              ? reason.message
              : "Upload failed",
          code: "UPLOAD_FAILED",
        };
        updateItem(item.id, { status: "error", error });
        latest.current.onUploadError?.(error, item.file);
      };

      if (cb.onUpload) {
        const upload = cb.onUpload;
        Promise.resolve()
          .then(() => upload(item.file, { onProgress, signal }))
          .then(succeed, fail);
        return;
      }
      const shouldFail =
        cb.simulateFailure && item.attempts === 1 && item.index % 3 === 1;
      simulateUpload({ onProgress, signal }, cb.uploadDelay, shouldFail).then(
        succeed,
        fail
      );
    },
    [updateItem]
  );

  // Scheduler: keep up to CONCURRENCY uploads in flight.
  useEffect(() => {
    const active = items.filter((item) => item.status === "uploading").length;
    const toStart = items
      .filter((item) => item.status === "queued")
      .slice(0, Math.max(0, CONCURRENCY - active))
      .filter((item) => !controllers.current.has(item.id))
      .map((item) => ({ ...item, attempts: item.attempts + 1 }));
    if (!toStart.length) {
      return;
    }
    const started = new Map(toStart.map((item) => [item.id, item]));
    setItems((prev) =>
      prev.map((item) => {
        const next = started.get(item.id);
        return next ? { ...next, status: "uploading", progress: 0 } : item;
      })
    );
    for (const item of toStart) {
      runUpload(item);
    }
  }, [items, runUpload]);

  // Settle: report once nothing is queued or in flight.
  useEffect(() => {
    const busy = items.some(
      (item) => item.status === "queued" || item.status === "uploading"
    );
    // Cancelling everything clears the list; that is not a completion.
    if (wasBusy.current && !busy && items.length > 0) {
      latest.current.onComplete?.(
        items.filter((item) => item.status === "done").map((item) => item.file)
      );
    }
    wasBusy.current = busy;
  }, [items]);

  // Abort uploads and free previews on unmount.
  useEffect(() => {
    const ctrl = controllers.current;
    const urls = previewUrls.current;
    return () => {
      for (const controller of ctrl.values()) {
        controller.abort();
      }
      ctrl.clear();
      for (const url of urls.values()) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  // A file dragged anywhere over the window wakes the drop zone, and a drop
  // that misses it does not make the browser navigate away to the file.
  useEffect(() => {
    let depth = 0;
    const onEnter = (e: globalThis.DragEvent) => {
      if (!isFileDrag(e)) {
        return;
      }
      depth += 1;
      setWindowDrag(true);
    };
    const onLeave = (e: globalThis.DragEvent) => {
      if (!isFileDrag(e)) {
        return;
      }
      depth = Math.max(0, depth - 1);
      if (depth === 0) {
        setWindowDrag(false);
      }
    };
    const onOver = (e: globalThis.DragEvent) => {
      if (isFileDrag(e)) {
        e.preventDefault();
      }
    };
    const onEnd = (e: globalThis.DragEvent) => {
      if (isFileDrag(e)) {
        e.preventDefault();
      }
      depth = 0;
      setWindowDrag(false);
      setOverZone(0);
    };
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onEnd);
    window.addEventListener("dragend", onEnd);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onEnd);
      window.removeEventListener("dragend", onEnd);
    };
  }, []);

  const validate = useCallback(
    (file: File): FileError | null => {
      if (
        acceptedFileTypes.length &&
        !acceptedFileTypes.some((type) => matchesAcceptedType(file, type))
      ) {
        return {
          message: `Not ${describeAcceptedTypes(acceptedFileTypes)}`,
          code: "INVALID_FILE_TYPE",
        };
      }
      if (file.size > maxFileSize) {
        return {
          message: `Larger than ${formatBytes(maxFileSize)}`,
          code: "FILE_TOO_LARGE",
        };
      }
      return validateFile?.(file) ?? null;
    },
    [acceptedFileTypes, maxFileSize, validateFile]
  );

  const removeItem = useCallback(
    (id: string) => {
      controllers.current.get(id)?.abort();
      controllers.current.delete(id);
      const url = previewUrls.current.get(id);
      if (url) {
        URL.revokeObjectURL(url);
        previewUrls.current.delete(id);
      }
      const item = items.find((i) => i.id === id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      setNotice(null);
      if (item) {
        onFileRemove?.(item.file);
      }
    },
    [items, onFileRemove]
  );

  const addFiles = useCallback(
    (fileList: FileList | File[] | null, from?: { x: number; y: number }) => {
      const files = Array.from(fileList ?? []).slice(0, multiple ? undefined : 1);
      if (!files.length) {
        return;
      }
      if (!multiple) {
        for (const item of items) {
          removeItem(item.id);
        }
      }
      const { added, skipped } = buildItems(files, {
        room: multiple ? Math.max(0, limit - counted) : 1,
        from,
        validate,
        nextId: () => {
          const index = nextIndex.current;
          nextIndex.current += 1;
          return { id: `${baseId}-${index}`, index };
        },
      });
      for (const item of added) {
        if (item.previewUrl) {
          previewUrls.current.set(item.id, item.previewUrl);
        }
        if (item.error) {
          onUploadError?.(item.error, item.file);
        }
      }
      setNotice(
        skipped
          ? `${skipped} ${skipped === 1 ? "file was" : "files were"} not added. The limit is ${limit}.`
          : null
      );
      if (added.length) {
        setItems((prev) => [...prev, ...added]);
      }
    },
    [baseId, counted, items, limit, multiple, onUploadError, removeItem, validate]
  );

  // The clicked button leaves with its row, so focus returns to the drop
  // zone instead of falling back to the page.
  const removeAndRefocus = useCallback(
    (id: string) => {
      removeItem(id);
      zoneRef.current?.focus({ preventScroll: true });
    },
    [removeItem]
  );

  const clearAll = useCallback(() => {
    for (const item of items) {
      removeItem(item.id);
    }
  }, [items, removeItem]);

  useImperativeHandle(ref, () => ({ add: addFiles, clear: clearAll }), [
    addFiles,
    clearAll,
  ]);

  const retryItem = useCallback(
    (id: string) =>
      updateItem(id, { status: "queued", progress: 0, error: undefined }),
    [updateItem]
  );

  const openPicker = () => {
    if (!isFull) {
      inputRef.current?.click();
    }
  };

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    addFiles(e.target.files);
    e.target.value = "";
  };

  const handleZoneDrag = (e: DragEvent<HTMLButtonElement>) => {
    if (!isFileDrag(e)) {
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = isFull ? "none" : "copy";
    setOverZone(Math.max(1, countDraggedFiles(e.dataTransfer)));
  };

  const handleZoneLeave = (e: DragEvent<HTMLButtonElement>) => {
    if (
      e.relatedTarget instanceof Node &&
      e.currentTarget.contains(e.relatedTarget)
    ) {
      return;
    }
    setOverZone(0);
  };

  const handleZoneDrop = (e: DragEvent<HTMLButtonElement>) => {
    e.preventDefault();
    setOverZone(0);
    setWindowDrag(false);
    if (!isFull) {
      // It falls from where it was let go.
      const slot = stageRef.current?.getBoundingClientRect();
      const from =
        slot && e.clientX
          ? {
              x: e.clientX - (slot.left + slot.width / 2),
              y: Math.min(e.clientY - (slot.top + slot.height / 2), -40),
            }
          : undefined;
      addFiles(e.dataTransfer.files, from);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLButtonElement>) => {
    if (e.clipboardData.files.length) {
      e.preventDefault();
      addFiles(e.clipboardData.files);
    }
  };

  const { done, failed, busy } = summarize(items);
  const { title, hint } = zoneCopy({
    title: emptyTitle,
    isFull,
    overZone,
    windowDrag,
    multiple,
    limit,
    maxFileSize,
    acceptedFileTypes,
  });

  const armed = windowDrag && !isFull;
  const over = overZone > 0 && !isFull;
  const sheets = items.slice(-MAX_SHEETS);
  const latestItem = items.at(-1);
  const dragging = armed || over;

  // What the two lines say: the file on its own, or a tally of several.
  let heavy = title;
  let quiet: ReactNode = hint;
  let quietId = hint;
  let quietColor: string | undefined;
  if (latestItem && !dragging) {
    if (items.length === 1) {
      const wrong = latestItem.status === "error" || latestItem.status === "rejected";
      const moving = latestItem.status === "uploading" || latestItem.status === "queued";
      heavy = latestItem.file.name;
      quiet = wrong
        ? statusLine(latestItem)
        : `${formatBytes(latestItem.file.size)}, ${moving ? `${Math.round(latestItem.progress)}%` : "uploaded"}`;
      quietId = `${latestItem.id}-${moving ? "moving" : latestItem.status}`;
      quietColor = wrong ? "var(--error)" : undefined;
    } else {
      heavy = busy ? `Uploading ${items.length} files` : `${done} of ${items.length} uploaded`;
      quiet = failed ? `${failed} did not make it` : hint;
      quietId = String(quiet);
      quietColor = failed ? "var(--error)" : undefined;
    }
  }
  const spoken = latestItem
    ? items.length === 1
      ? `${latestItem.file.name}: ${latestItem.status === "uploading" || latestItem.status === "queued" ? "uploading" : statusLine(latestItem)}`
      : `${done} of ${items.length} uploaded${failed ? `, ${failed} failed` : ""}`
    : "";
  const only = !multiple && latestItem;

  return (
    <div
      className={cn("mx-auto w-full max-w-[380px] text-foreground", className)}
      style={
        {
          "--fill": fillColor ?? "var(--foreground)",
          "--on-fill": fillColor ? "#fff" : "var(--background)",
          "--success": successColor,
          "--error": errorColor,
        } as CSSProperties
      }
    >
      <motion.div className="group/file relative" style={{ y: zoneDip }}>
        <button
          aria-describedby={hintId}
          aria-disabled={isFull || undefined}
          aria-label={latestItem ? `${title}. ${spoken}` : title}
          className={cn(
            "group/zone relative flex h-[248px] w-full flex-col items-center rounded-[28px] bg-muted p-5 text-center transition-[scale] duration-200 ease-[cubic-bezier(.23,1,.32,1)] motion-reduce:transition-none",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground/80",
            isFull
              ? "cursor-not-allowed"
              : "cursor-pointer active:scale-[.98] motion-reduce:active:scale-100"
          )}
          onClick={openPicker}
          onDragEnter={handleZoneDrag}
          onDragLeave={handleZoneLeave}
          onDragOver={handleZoneDrag}
          onDrop={handleZoneDrop}
          onPaste={handlePaste}
          ref={zoneRef}
          style={{ backgroundColor: color }}
          type="button"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none relative block w-full"
            ref={stageRef}
            style={{ height: SHEET_H }}
          >
            <Slot hidden={sheets.length > 1} over={over} ready={armed} />
            <AnimatePresence>
              {sheets.map((item, i) => (
                <Sheet
                  count={sheets.length}
                  item={item}
                  key={item.id}
                  place={i}
                  reduceMotion={reduceMotion}
                  zone={zoneDip}
                />
              ))}
            </AnimatePresence>
          </span>
          <Roll
            className="mt-auto h-6 text-[17px] leading-6 font-semibold tracking-[-0.01em]"
            id={heavy}
            reduceMotion={reduceMotion}
          >
            {heavy}
          </Roll>
          <Roll
            className="mt-0.5 h-5 text-[13px] leading-5 text-muted-foreground tabular-nums"
            id={quietId}
            reduceMotion={reduceMotion}
          >
            <span style={{ color: quietColor }}>{quiet}</span>
          </Roll>
        </button>
        <span className="sr-only" id={hintId}>
          {hint}
        </span>

        {only && (
          <span className="absolute top-4 right-4 flex gap-2">
            {only.status === "error" && (
              <button
                aria-label={`Retry ${only.file.name}`}
                className={cn(quietButton, "w-9")}
                onClick={() => retryItem(only.id)}
                type="button"
              >
                <RotateCw aria-hidden="true" className="size-4" />
              </button>
            )}
            <button
              aria-label={`${only.status === "uploading" || only.status === "queued" ? "Cancel" : "Remove"} ${only.file.name}`}
              className={cn(
                quietButton,
                "w-9 transition-[opacity,background-color,scale]",
                only.status !== "error" &&
                  "[@media(hover:hover)]:not-focus-visible:opacity-0 [@media(hover:hover)]:group-hover/file:opacity-100"
              )}
              onClick={() => removeAndRefocus(only.id)}
              type="button"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          </span>
        )}
      </motion.div>

      <input
        accept={acceptedFileTypes.join(",") || undefined}
        aria-label={title}
        className="hidden"
        multiple={multiple}
        onChange={handleInputChange}
        ref={inputRef}
        tabIndex={-1}
        type="file"
      />
      <output aria-live="polite" className="sr-only">
        {spoken}
      </output>

      {notice && (
        <p
          className="mt-3 px-5 text-[13px]"
          role="alert"
          style={{ color: "var(--error)" }}
        >
          {notice}
        </p>
      )}

      {multiple && (
        <ul aria-label="Files" className="mt-2">
          <AnimatePresence initial={false}>
            {items.map((item) => (
              <QueueRow
                item={item}
                key={item.id}
                onRemove={removeAndRefocus}
                onRetry={retryItem}
                reduceMotion={reduceMotion}
              />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
