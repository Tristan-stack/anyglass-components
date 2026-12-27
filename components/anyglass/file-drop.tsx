"use client";

import { useEffect, useId, useRef, useState, type ClipboardEvent, type CSSProperties, type DragEvent, type ReactNode } from "react";
import { Check, RotateCw, Upload, X } from "lucide-react";
import { Glass, GlassMerge, useGlassMode, useGlassTheme, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

export type FileDropStatus = "waiting" | "uploading" | "done" | "error";

export type FileDropItem = {
  /** Passed to `onRemove` and `onRetry`. */
  id: string;
  /** Long names are cut in the middle to keep the extension. */
  name: string;
  /** In bytes. */
  size?: number;
  /** Upload progress, from 0 to 1. */
  progress?: number;
  /** Defaults to `error` with an `error`, `done` at a progress of 1, `uploading` otherwise. */
  status?: FileDropStatus;
  /** Short reason, such as "Connection lost". */
  error?: string;
};

type FileDropProps = {
  files: FileDropItem[];
  /** Called with the files that pass `accept`, `maxSize` and `multiple`. Start the uploads here. */
  onFilesAdded: (files: File[]) => void;
  /** Called by the remove button, during an upload too. Without it, the button is hidden. */
  onRemove?: (id: string) => void;
  /** Called by the retry button of a failed file. Without it, the button is hidden. */
  onRetry?: (id: string) => void;
  /** Same syntax as `<input accept>`: `"image/*,.pdf"`. Also applies to drops. */
  accept?: string;
  /** Defaults to `true`. */
  multiple?: boolean;
  /** In bytes. Larger files are refused with a message. */
  maxSize?: number;
  disabled?: boolean;
  /** Defaults to `"Drop files here"`. */
  label?: string;
  /** Shown under the label, such as "PDF or video, 500 MB at most". */
  hint?: string;
  /** Defaults to `"Browse"`. */
  browseLabel?: string;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 12. */
  frost?: number;
  /** Glass layer. Defaults to 0 (in the page). The button uses the next one. */
  layer?: number;
  className?: string;
};

/** px */
const TRAY = 88;
const COLUMN = 64;
const UNDER = 16;
const DROP = 44;
const GAP = 20;
const ROW = DROP + GAP;
const END = 10;
const REACH = 24;
const FAR = 44;
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const MOVE = `transition-[left,right,top,width,height] duration-400 ${EASE}`;

const statusOf = (file: FileDropItem): FileDropStatus => file.status ?? (file.error ? "error" : (file.progress ?? 0) >= 1 ? "done" : "uploading");
const partOf = (file: FileDropItem) => Math.min(Math.max(file.progress ?? 0, 0), 1);

function awayFrom(file: FileDropItem): number {
  if (statusOf(file) !== "uploading") return FAR;
  const part = partOf(file);
  return part < 0.5 ? FAR - (part / 0.5) * (FAR - 13) : 13 - ((part - 0.5) / 0.5) * 10;
}

/** Decimal units: 1 MB is 1000 KB. */
function sizeOf(bytes: number): string {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let value = bytes;
  let unit = 0;
  while (value >= 999.5 && unit < units.length - 1) {
    value /= 1000;
    unit++;
  }
  return `${unit > 1 && value < 99.95 ? Number(value.toFixed(1)) : Math.round(value)} ${units[unit]}`;
}

/** Same rules as `<input accept>`, which drops bypass. */
function accepts(file: File, accept?: string): boolean {
  const rules = (accept ?? "").toLowerCase().split(",").map((rule) => rule.trim()).filter(Boolean);
  if (!rules.length) return true;
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return rules.some((rule) => (rule.startsWith(".") ? name.endsWith(rule) : rule.endsWith("/*") ? type.startsWith(rule.slice(0, -1)) : rule === "*" || type === rule));
}

/**
 * A file drop zone where each upload is a drop of glass that merges into the tray once done.
 * It uploads nothing itself: `files` holds the state to show.
 *
 * @example
 * <FileDrop files={files} onFilesAdded={upload} onRemove={cancel} onRetry={retry} accept="image/*,.pdf" maxSize={25e6} />
 */
export function FileDrop({
  files,
  onFilesAdded,
  onRemove,
  onRetry,
  accept,
  multiple = true,
  maxSize,
  disabled = false,
  label = "Drop files here",
  hint,
  browseLabel = "Browse",
  tint,
  frost = 12,
  layer,
  className,
}: FileDropProps) {
  const light = useGlassTheme() === "light";
  const gl = useGlassMode() === "gl";
  const hintId = useId();
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(0);
  const [refused, setRefused] = useState("");
  const [said, setSaid] = useState("");
  const [seen, setSeen] = useState(files);
  const [leaving, setLeaving] = useState<Array<{ file: FileDropItem; index: number }>>([]);
  /** Row of the last pressed button, to restore the focus if that button unmounts. */
  const pressed = useRef<number | null>(null);

  if (files !== seen) {
    setSeen(files);
    const before = new Map(seen.map((file) => [file.id, statusOf(file)]));
    const changed = files.filter((file) => before.get(file.id) !== statusOf(file));
    const news = changed.flatMap((file) => (statusOf(file) === "done" ? `${file.name} uploaded.` : statusOf(file) === "error" ? `${file.name} failed. ${file.error ?? ""}` : []));
    // Cleared on retry, so screen readers announce the same message again.
    if (news.length || changed.some((file) => before.has(file.id))) setSaid(news.join(" "));
    const gone = seen.flatMap((file, index) => (files.some((other) => other.id === file.id) ? [] : { file, index }));
    if (gone.length) setLeaving(gone);
  }

  useEffect(() => {
    if (!leaving.length) return;
    const timer = setTimeout(() => setLeaving([]), 200);
    return () => clearTimeout(timer);
  }, [leaving]);

  useEffect(() => {
    const index = pressed.current;
    pressed.current = null;
    if (index === null || (document.activeElement && document.activeElement !== document.body)) return;
    const crosses = root.current?.querySelectorAll<HTMLElement>("[data-remove]") ?? [];
    (crosses[Math.min(index, crosses.length - 1)] ?? input.current)?.focus({ preventScroll: true });
  }, [files]);

  const add = (all: File[], folders = 0) => {
    const typed = all.filter((file) => accepts(file, accept));
    const sized = typed.filter((file) => maxSize === undefined || file.size <= maxSize);
    const taken = multiple ? sized : sized.slice(0, 1);
    const names = (list: File[], kept: File[]) => {
      const out = list.filter((file) => !kept.includes(file));
      return out.length > 1 ? `${out.length} files` : out[0]?.name;
    };
    const reasons = [
      folders ? "Folders are not taken" : "",
      typed.length < all.length ? `Wrong type: ${names(all, typed)}` : "",
      sized.length < typed.length ? `Over ${sizeOf(maxSize ?? 0)}: ${names(typed, sized)}` : "",
      taken.length < sized.length ? "One file at a time" : "",
    ].filter(Boolean);
    setRefused(reasons.join(". "));
    if (reasons.length) setSaid(`Refused. ${reasons.join(". ")}.`);
    if (taken.length) onFilesAdded(taken);
  };

  const onDragOver = (event: DragEvent) => {
    if (disabled || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
    setOver(Math.max([...event.dataTransfer.items].filter((item) => item.kind === "file").length, 1));
    lightAt(event.clientX, event.clientY);
  };
  const onDragLeave = (event: DragEvent) => {
    if (!over || event.currentTarget.contains(event.relatedTarget as Node | null)) return;
    setOver(0);
    lightAt(-1, -1);
  };
  const onDrop = (event: DragEvent) => {
    if (disabled || !event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setOver(0);
    const items = [...event.dataTransfer.items].filter((item) => item.kind === "file");
    const real = items.filter((item) => !item.webkitGetAsEntry?.()?.isDirectory);
    add(real.flatMap((item) => item.getAsFile() ?? []), items.length - real.length);
  };
  const onPaste = (event: ClipboardEvent) => {
    if (disabled || !event.clipboardData.files.length) return;
    event.preventDefault();
    add([...event.clipboardData.files]);
  };

  const done = files.map((file) => statusOf(file) === "done");
  const whole = done.includes(false) ? done.indexOf(false) : files.length;
  const height = TRAY + files.length * ROW + (files.length ? END : 0);
  const glass = { tint: tint ?? (light ? "light" : "dark"), frost, layer } as const;
  const dim = disabled && "opacity-40";
  const quiet = "text-white/70 light:text-ink/80";
  const wrong = "text-[#ff8a7d] light:text-[#76110a]";

  return (
    <div
      ref={root}
      onDragEnter={onDragOver}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      onPaste={onPaste}
      // No pointer moves fire during a drag: if one does, the drag ended outside.
      onPointerMove={over ? () => setOver(0) : undefined}
      className={cn("relative w-[440px] max-w-full text-white light:text-ink", MOVE, className)}
      style={{ height }}
    >
      {/* Separate from the text, so that all the pieces merge into one shape. */}
      <GlassMerge distance={GAP}>
        <Glass {...glass} liquid aria-hidden="true" className={cn("absolute inset-x-0 top-0 rounded-[28px]", !gl && "invisible", dim)} style={{ height: TRAY }} />
        <Glass
          {...glass}
          liquid={gl}
          aria-hidden="true"
          className={cn("absolute inset-x-0 rounded-[28px]", MOVE, dim)}
          style={{ top: gl ? UNDER : 0, height: TRAY - (gl ? UNDER : 0) + whole * ROW + (whole && whole === files.length ? END : 0) }}
        />
        <Glass {...glass} aria-hidden="true" className={cn("absolute left-0 rounded-[28px]", MOVE, !gl && "invisible", dim)} style={{ top: UNDER, width: COLUMN, height: height - UNDER + (over ? REACH : 0) }} />
        {files.map((file, i) => {
          let last = i;
          while (done[i] && done[last + 1]) last++;
          const place: CSSProperties = !done[i]
            ? { left: COLUMN + awayFrom(file), width: `calc(100% - ${COLUMN + FAR}px)`, top: TRAY + GAP + i * ROW, height: DROP }
            : i < whole
              ? { left: 0, width: "100%", top: TRAY + i * ROW - GAP, height: ROW + GAP }
              : { left: 0, width: "100%", top: TRAY + GAP + i * ROW, height: DROP + (last - i) * ROW + (last === files.length - 1 ? END : 0) };
          return (
            <Shell key={file.id} inside={i < whole}>
              <Glass {...glass} aria-hidden="true" className={cn("absolute animate-fade-in rounded-[28px]", MOVE, dim)} style={place} />
            </Shell>
          );
        })}
        {leaving.map(({ file, index }) =>
          statusOf(file) === "done" ? null : (
            <Glass
              key={file.id}
              {...glass}
              aria-hidden="true"
              className="absolute animate-fade-out rounded-[28px]"
              style={{ left: COLUMN + awayFrom(file), width: `calc(100% - ${COLUMN + FAR}px)`, top: TRAY + GAP + index * ROW, height: DROP }}
            />
          ),
        )}
      </GlassMerge>

      <label className={cn("absolute inset-x-0 top-0 flex items-center pr-5", disabled ? "cursor-not-allowed opacity-40" : "cursor-pointer")} style={{ height: TRAY }}>
        <input
          ref={input}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-describedby={hint || refused ? hintId : undefined}
          onChange={(event) => {
            add([...(event.target.files ?? [])]);
            // Lets the same file be picked again.
            event.target.value = "";
          }}
          className="peer sr-only"
        />
        <span aria-hidden="true" className="grid shrink-0 place-items-center" style={{ width: COLUMN }}>
          <Upload size={18} strokeWidth={1.5} />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5 pr-3">
          <span className="truncate text-[15px] leading-5">{over ? `Let go to add ${over > 1 ? `${over} files` : "it"}` : label}</span>
          {hint || refused ? (
            <span id={hintId} className={cn("line-clamp-2 text-[12px] leading-4 text-balance break-words", refused ? wrong : quiet)}>
              {refused || hint}
            </span>
          ) : null}
        </span>
        <Glass
          as="span"
          liquid={!disabled}
          tint="light"
          layer={layer === undefined ? undefined : layer + 1}
          aria-hidden="true"
          className="grid h-10 shrink-0 place-items-center rounded-full px-4 text-[13px] peer-focus-visible:ring-2 peer-focus-visible:ring-white/60 light:peer-focus-visible:ring-ink/45"
        >
          {browseLabel}
        </Glass>
      </label>

      {files.length ? (
        <ul aria-label="Files" className={cn(dim)}>
          {files.map((file, i) => (
            <Row
              key={file.id}
              file={file}
              index={i}
              disabled={disabled}
              onRetry={
                onRetry &&
                ((id) => {
                  pressed.current = i;
                  onRetry(id);
                })
              }
              onRemove={
                onRemove &&
                ((id) => {
                  pressed.current = i;
                  onRemove(id);
                })
              }
            />
          ))}
        </ul>
      ) : null}
      {leaving.length ? (
        <ul aria-hidden="true" inert>
          {leaving.map(({ file, index }) => (
            <Row key={file.id} file={file} index={index} leaving />
          ))}
        </ul>
      ) : null}
      <p role="status" className="sr-only">
        {said}
      </p>
    </div>
  );
}

function Shell({ inside, children }: { inside: boolean; children: ReactNode }) {
  const [taken, setTaken] = useState(inside);
  useEffect(() => {
    const timer = setTimeout(() => setTaken(inside), inside ? 600 : 0);
    return () => clearTimeout(timer);
  }, [inside]);
  return inside && taken ? null : children;
}

type RowProps = {
  file: FileDropItem;
  index: number;
  leaving?: boolean;
  disabled?: boolean;
  onRetry?: (id: string) => void;
  onRemove?: (id: string) => void;
};

function Row({ file, index, leaving = false, disabled, onRetry, onRemove }: RowProps) {
  const status = statusOf(file);
  const percent = Math.floor(partOf(file) * 100);
  const size = file.size === undefined ? "" : sizeOf(file.size);
  const button = "grid size-10 shrink-0 place-items-center rounded-full outline-none transition-colors focus-visible:ring-2 focus-visible:ring-white/60 disabled:cursor-not-allowed light:focus-visible:ring-ink/45";
  return (
    <li className={cn("absolute inset-x-0 transition-[top] duration-400", EASE, leaving ? "animate-fade-out" : "animate-fade-in")} style={{ top: TRAY + GAP + index * ROW, height: DROP }}>
      <div className="absolute inset-y-0 left-0 grid place-items-center" style={{ width: COLUMN }}>
        {status === "done" ? (
          <Check key="done" size={18} strokeWidth={1.6} aria-label="Uploaded" role="img" className="animate-fade-in text-glass-accent light:text-ink" />
        ) : status === "error" ? (
          onRetry ? (
            <button type="button" aria-label={`Retry ${file.name}`} disabled={disabled} onClick={() => onRetry(file.id)} className={cn(button, "hover:bg-white/10 light:hover:bg-ink/6")}>
              <RotateCw size={17} strokeWidth={1.6} />
            </button>
          ) : null
        ) : (
          <div role="progressbar" aria-label={file.name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className={cn("num-dot text-[22px] leading-none", status === "waiting" && "opacity-60")}>
            {percent}
            <span className="font-sans text-[10px] font-normal opacity-80">%</span>
          </div>
        )}
      </div>
      <div
        className={cn("absolute inset-y-0 flex items-center", MOVE)}
        style={status === "done" ? { left: COLUMN, right: 12 } : { left: COLUMN + awayFrom(file) + 20, right: FAR - awayFrom(file) + 2 }}
      >
        <div className="min-w-0 flex-1">
          <Name text={file.name} />
          <p className={cn("truncate text-[12px] leading-4", status === "error" ? "text-[#ff8a7d] light:text-[#76110a]" : "text-white/70 light:text-ink/80")}>
            {status === "error" ? (file.error ?? "Failed") : status === "waiting" ? [size, "Waiting"].filter(Boolean).join(" · ") : size}
          </p>
        </div>
        {onRemove ? (
          <button
            type="button"
            data-remove=""
            aria-label={`${status === "done" || status === "error" ? "Remove" : "Cancel"} ${file.name}`}
            disabled={disabled}
            onClick={() => onRemove(file.id)}
            className={cn(button, "text-white/70 hover:text-white light:text-ink/65 light:hover:text-ink")}
          >
            <X size={15} strokeWidth={1.6} />
          </button>
        ) : null}
      </div>
    </li>
  );
}

function Name({ text }: { text: string }) {
  const line = useRef<HTMLSpanElement>(null);
  const ruler = useRef<HTMLSpanElement>(null);
  const [cut, setCut] = useState(text);

  useEffect(() => {
    const [el, probe] = [line.current, ruler.current];
    if (!el || !probe) return;
    const letters = [...text];
    const short = (kept: number) => {
      const end = Math.max(Math.round(kept / 3), Math.min(kept, 7));
      return `${letters.slice(0, kept - end).join("").replace(/[\s._-]+$/, "")}…${letters.slice(letters.length - end).join("").trimStart()}`;
    };
    const fits = (name: string) => {
      probe.textContent = name;
      return probe.offsetWidth <= el.clientWidth;
    };
    const fit = () => {
      if (fits(text)) return setCut(text);
      let [low, high] = [1, letters.length - 1];
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (fits(short(middle))) low = middle;
        else high = middle - 1;
      }
      setCut(short(low));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text]);

  return (
    <p title={text} className="relative text-[14px] leading-5">
      <span className="sr-only">{text}</span>
      <span ref={line} aria-hidden="true" className="block truncate">
        {cut}
      </span>
      <span ref={ruler} aria-hidden="true" className="invisible absolute top-0 left-0 whitespace-nowrap" />
    </p>
  );
}

/** A drag from the desktop fires no pointer moves, so the engine needs one to light the rim. */
function lightAt(x: number, y: number) {
  window.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y, pointerType: "mouse" }));
}
