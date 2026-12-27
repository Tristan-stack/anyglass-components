"use client";

import { useCallback, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { ArrowUp, ChevronDown, FileText, Mic, Paperclip, Sparkles, Square, X } from "lucide-react";
import { Glass, useGlassTheme, type GlassTint } from "@anyglass/react";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/anyglass/dropdown-menu";
import { cn } from "@/lib/utils";

/** Spread because the shadcn CLI rewrites a bare `asChild` in Base UI projects. */
const asChild = { asChild: true } as const;

export type PromptSubmit = { text: string; files: File[]; model: string };

type PromptInputProps = {
  /** Called on Enter or by the send button, then the field is cleared. */
  onSubmit?: (prompt: PromptSubmit) => void;
  placeholder?: string;
  /** Options of the model picker, hidden when empty. */
  models?: string[];
  /** Model selected at first, the first one by default. */
  defaultModel?: string;
  /** Initial text. */
  defaultValue?: string;
  /** Files attached at first. */
  defaultFiles?: File[];
  /** Replaces the send button with a stop button. */
  busy?: boolean;
  onStop?: () => void;
  /** Displays a microphone button when set. */
  onVoice?: () => void;
  /** Accepted files, as in `<input accept>`. Any file by default. */
  accept?: string;
  /** Glass tint. Follows the page theme by default, `dark` or `light`. */
  tint?: GlassTint;
  /** Background blur in px. Defaults to 16. */
  frost?: number;
  /** Magnifies and bends the background. `true` or a strength. */
  lens?: boolean | number;
  /** `false` stops the buttons from stretching under the pointer. */
  liquid?: boolean;
  /** Glass layer of the field. The buttons use the next one. */
  layer?: number;
  className?: string;
};

/** 8 lines of 24 px. */
const MAX_HEIGHT = 192;
const fileKey = (file: File) => `${file.name}-${file.size}-${file.lastModified}`;

function fit(el: HTMLTextAreaElement) {
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT)}px`;
}

/**
 * The message field of a chat, with attached files and a model picker. Enter sends, Shift+Enter adds a line.
 *
 * @example
 * <PromptInput models={["Fast", "Precise"]} onSubmit={({ text, files, model }) => send(text, files, model)} />
 */
export function PromptInput({
  onSubmit,
  placeholder = "Ask anything…",
  models = [],
  defaultModel,
  defaultValue = "",
  defaultFiles = [],
  busy = false,
  onStop,
  onVoice,
  accept,
  tint,
  frost = 16,
  lens,
  liquid,
  layer,
  className,
}: PromptInputProps) {
  const light = useGlassTheme() === "light";
  const area = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(defaultValue);
  const [files, setFiles] = useState<File[]>(defaultFiles);
  const [model, setModel] = useState(defaultModel ?? models[0] ?? "");
  const above = layer === undefined ? undefined : layer + 1;
  const ready = text.trim().length > 0 || files.length > 0;

  const mountArea = useCallback((el: HTMLTextAreaElement | null) => {
    area.current = el;
    if (el) fit(el);
  }, []);

  const submit = (event?: { preventDefault(): void }) => {
    event?.preventDefault();
    if (busy || !ready) return;
    onSubmit?.({ text: text.trim(), files, model });
    setText("");
    setFiles([]);
    if (area.current) area.current.style.height = "auto";
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) submit(event);
  };

  const attach = (event: ChangeEvent<HTMLInputElement>) => {
    const picked = Array.from(event.target.files ?? []);
    setFiles((list) => [...list, ...picked.filter((file) => !list.some((other) => fileKey(other) === fileKey(file)))]);
    // Lets the same file be picked again.
    event.target.value = "";
  };

  const round = "grid size-9 shrink-0 place-items-center rounded-full";

  return (
    <Glass
      as="form"
      tint={tint ?? (light ? "light" : "dark")}
      frost={frost}
      lens={lens}
      layer={layer}
      onSubmit={submit}
      className={cn(
        "flex w-[min(100%,640px)] flex-col gap-1.5 rounded-[28px] p-3 text-white transition-shadow focus-within:shadow-[inset_0_0_0_1px_rgb(255_255_255/0.24)] light:text-ink light:focus-within:shadow-[inset_0_0_0_1px_rgb(5_5_7/0.16)]",
        className,
      )}
    >
      {files.length ? (
        <ul aria-label="Attached files" className="flex flex-wrap gap-1.5 px-1 pt-0.5">
          {files.map((file) => (
            <Glass as="li" key={fileKey(file)} layer={above} className="flex h-8 max-w-full items-center gap-2 rounded-full pr-1 pl-3 text-[12px]">
              <FileText size={14} strokeWidth={1.75} className="shrink-0 opacity-70" />
              <span className="max-w-[180px] truncate">{file.name}</span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => setFiles((list) => list.filter((other) => other !== file))}
                className="grid size-6 place-items-center rounded-full text-white/60 transition-colors hover:text-white light:text-ink/60 light:hover:text-ink"
              >
                <X size={13} strokeWidth={1.75} />
              </button>
            </Glass>
          ))}
        </ul>
      ) : null}

      <textarea
        ref={mountArea}
        rows={1}
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(event) => {
          setText(event.target.value);
          fit(event.target);
        }}
        onKeyDown={onKeyDown}
        className="block min-h-11 w-full resize-none bg-transparent px-2.5 pt-2.5 pb-1 text-[16px] leading-6 text-white outline-none placeholder:text-white/50 light:text-ink light:placeholder:text-ink/60"
        style={{ maxHeight: MAX_HEIGHT }}
      />

      <div className="flex items-center gap-2">
        <input ref={picker} type="file" multiple accept={accept} onChange={attach} tabIndex={-1} aria-hidden="true" className="hidden" />
        <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Attach files" onClick={() => picker.current?.click()} className={round}>
          <Paperclip size={17} strokeWidth={1.6} />
        </Glass>
        {models.length ? (
          <DropdownMenu>
            <DropdownMenuTrigger {...asChild}>
              <Glass
                as="button"
                type="button"
                layer={above}
                liquid={liquid}
                aria-label={`Model: ${model}`}
                className="flex h-9 min-w-0 items-center gap-1.5 rounded-full pr-2.5 pl-3 text-[13px] text-white/85 light:text-ink/80"
              >
                <Sparkles size={14} strokeWidth={1.75} className="shrink-0 opacity-75" />
                <span className="truncate">{model}</span>
                <ChevronDown size={14} strokeWidth={1.75} className="shrink-0 opacity-60" />
              </Glass>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Model</DropdownMenuLabel>
              {models.map((option) => (
                <DropdownMenuCheckboxItem key={option} checked={option === model} onCheckedChange={() => setModel(option)}>
                  {option}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
        <span className="flex-1" />
        {onVoice ? (
          <Glass as="button" type="button" layer={above} liquid={liquid} aria-label="Voice input" onClick={onVoice} className={round}>
            <Mic size={17} strokeWidth={1.6} />
          </Glass>
        ) : null}
        {busy ? (
          <Glass as="button" type="button" tint="light" layer={above} liquid={liquid} aria-label="Stop" onClick={onStop} className={cn(round, "text-white light:text-ink")}>
            <Square size={12} strokeWidth={0} fill="currentColor" />
          </Glass>
        ) : (
          <Glass
            as="button"
            type="submit"
            tint="light"
            layer={above}
            liquid={liquid}
            disabled={!ready}
            aria-label="Send"
            className={cn(round, "text-white transition-opacity duration-300 light:text-ink", !ready && "opacity-40")}
          >
            <ArrowUp size={18} strokeWidth={1.75} />
          </Glass>
        )}
      </div>
    </Glass>
  );
}
