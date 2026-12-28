"use client";

import {
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
  type RefObject,
} from "react";
import { Captions, Maximize, Minimize, Pause, Play, RotateCcw, Volume1, Volume2, VolumeX } from "lucide-react";
import { Slider } from "radix-ui";
import { Glass, GlassContent, GlassImage, GlassMerge, GlassVideo, GlassWorld, useGlassMode, type GlassTint } from "@anyglass/react";
import { cn } from "@/lib/utils";

/** One format of the video. The browser plays the first one it supports. */
export type VideoSource = { src: string; type?: string };
/** `time` is the start, in seconds. A chapter ends where the next one starts. */
export type VideoChapter = { time: number; title: string };
/** A WebVTT file. `default` turns it on from the start. */
export type VideoCaptions = { src: string; label: string; srcLang?: string; default?: boolean };

type VideoPlayerProps = {
  /** A URL, or several formats with the best one first. */
  src: string | VideoSource[];
  /** Accessible name of the player. */
  title: string;
  /** Image shown until the first play. */
  poster?: string;
  /** Splits the timeline and names each part. */
  chapters?: VideoChapter[];
  /** One WebVTT file per language. The button and the C key cycle through them. */
  captions?: VideoCaptions[];
  /** Delay in ms before the controls hide. Defaults to 2500, `false` keeps them visible. */
  autoHide?: number | false;
  /** Defaults to `[1, 1.25, 1.5, 2]`. An empty list removes the button. */
  speeds?: number[];
  /** Start time in seconds. */
  startAt?: number;
  /** Browsers also require `muted`. Ignored with reduced motion. */
  autoPlay?: boolean;
  muted?: boolean;
  loop?: boolean;
  /** CSS aspect ratio of the player. Defaults to `"16 / 9"`. The video is never cropped. */
  aspectRatio?: string | number;
  onPlayingChange?: (playing: boolean) => void;
  /** Called about four times a second during playback, and after each seek. */
  onTimeChange?: (seconds: number) => void;
  /** Called with the index of the current chapter, -1 before the first one. */
  onChapterChange?: (index: number) => void;
  onEnded?: () => void;
  /** The `<video>` element. */
  ref?: Ref<HTMLVideoElement>;
  /** Tint of the control bar. Defaults to `dark`. */
  tint?: GlassTint;
  /** Background blur of the control bar, in px. Defaults to 10. */
  frost?: number;
  /** Lens strength of the play button and the timeline handle. Defaults to 1. */
  lens?: number;
  className?: string;
};

/** Visible and screen reader strings. */
const WORDS = {
  player: "video player",
  play: "Play",
  pause: "Pause",
  replay: "Replay",
  retry: "Try again",
  timeline: "Timeline",
  position: (time: string, whole: string) => `${time} of ${whole}`,
  notLoaded: "Not loaded yet",
  units: { hour: ["hour", "hours"], minute: ["minute", "minutes"], second: ["second", "seconds"] },
  live: "Live",
  mute: "Mute",
  muted: "Muted",
  soundOn: "Sound on",
  volume: "Volume",
  speed: (speed: number) => `Speed, ${speed}×`,
  captions: "Captions",
  captionsOn: "Captions on",
  captionsOff: "Captions off",
  captionsIn: (language: string) => `Captions, ${language}`,
  fullScreen: "Full screen",
  leaveFullScreen: "Leave full screen",
  loading: "Loading",
  broken: "This video can’t be played.",
  refused: "Your browser blocked it. Press play again.",
};
/** Seconds, for the arrow keys, then for J and L. */
const STEP = 5;
const JUMP = 10;
/** ms before the loading spinner is shown */
const PATIENCE = 300;
/** ms before a second try, when the video fails to load */
const RETRY = 800;
const SPEEDS = [1, 1.25, 1.5, 2];
const EASE = "ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";
const FADE = "transition-opacity duration-300 motion-reduce:transition-none";
const SHADE = "[&_svg]:[filter:drop-shadow(0_0_1px_rgb(5_5_7/0.7))_drop-shadow(0_0_4px_rgb(5_5_7/0.35))]";
const VEIL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="256"><linearGradient id="v" x2="0" y2="1"><stop stop-color="#050507" stop-opacity="0"/><stop offset=".3" stop-color="#050507" stop-opacity=".2"/><stop offset=".52" stop-color="#050507" stop-opacity=".56"/><stop offset="1" stop-color="#050507" stop-opacity=".7"/></linearGradient><path fill="url(#v)" d="M0 0h16v256H0z"/></svg>',
)}`;

const clamp = (value: number, max: number) => Math.min(Math.max(value, 0), max);

function clock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const [h, m, s] = [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60];
  const two = (value: number) => String(value).padStart(2, "0");
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

function spoken(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  const parts = [
    [Math.floor(whole / 3600), WORDS.units.hour],
    [Math.floor(whole / 60) % 60, WORDS.units.minute],
    [whole % 60, WORDS.units.second],
  ] as const;
  const said = parts.filter(([value]) => value > 0).map(([value, [one, many]]) => `${value} ${value > 1 ? many : one}`);
  return said.join(" ") || `0 ${WORDS.units.second[1]}`;
}

type PhoneVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };
const never = () => () => {};
const canFill = () => document.fullscreenEnabled || "webkitEnterFullscreen" in HTMLVideoElement.prototype;

/**
 * A video player with glass controls, chapters, captions, playback speed and full screen.
 *
 * Keyboard: Space or K to play, arrows (5 s), J and L (10 s), Home, End, M for sound, C for captions, F for
 * full screen.
 *
 * @example
 * <VideoPlayer
 *   src="/lesson.mp4"
 *   poster="/lesson.jpg"
 *   title="How clouds form"
 *   chapters={[{ time: 0, title: "Warm air" }, { time: 48, title: "The first drops" }]}
 *   captions={[{ src: "/lesson.vtt", label: "English", srcLang: "en" }]}
 * />
 */
export function VideoPlayer(props: VideoPlayerProps) {
  const { src } = props;
  return <Player key={typeof src === "string" ? src : src.map((source) => source.src).join(" ")} {...props} />;
}

function Player({
  src,
  title,
  poster,
  chapters = [],
  captions = [],
  autoHide = 2500,
  speeds = SPEEDS,
  startAt = 0,
  autoPlay = false,
  muted = false,
  loop = false,
  aspectRatio = "16 / 9",
  onPlayingChange,
  onTimeChange,
  onChapterChange,
  onEnded,
  ref,
  tint = "dark",
  frost = 10,
  lens = 1,
  className,
}: VideoPlayerProps) {
  const mode = useGlassMode();
  const video = useRef<HTMLVideoElement>(null);
  const frame = useRef<HTMLElement>(null);
  const drop = useRef<HTMLButtonElement>(null);
  const line = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => video.current as HTMLVideoElement);

  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [broken, setBroken] = useState(false);
  const [refused, setRefused] = useState(false);
  const [started, setStarted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [loaded, setLoaded] = useState(0);
  const [sound, setSound] = useState({ volume: 1, muted });
  const [speed, setSpeed] = useState(1);
  const [language, setLanguage] = useState(() => captions.findIndex((file) => file.default));
  const [cue, setCue] = useState("");
  const [awake, setAwake] = useState(true);
  const [full, setFull] = useState(false);
  const [news, setNews] = useState("");

  const nap = useRef(0);
  const patience = useRef(0);
  const again = useRef(0);
  const retried = useRef(false);
  const byKeys = useRef(false);
  const woke = useRef(false);
  const scrub = useRef<{ resume: boolean; next: number | null } | null>(null);
  const part = useRef<number | null>(null);

  const live = duration === Infinity;
  const known = duration > 0 && !live;
  const shown = awake || !playing || waiting || broken;
  const fillable = useSyncExternalStore(never, canFill, () => true);
  const chapterAt = (seconds: number) => chapters.findLastIndex((chapter) => chapter.time <= seconds + 0.01);

  const wake = () => {
    setAwake(true);
    clearTimeout(nap.current);
    if (autoHide !== false) nap.current = window.setTimeout(sleep, autoHide);
  };
  function sleep() {
    const busy = scrub.current || (byKeys.current && frame.current?.contains(document.activeElement));
    if (busy) wake();
    else setAwake(false);
  }

  const place = (seconds: number) => {
    const whole = video.current?.duration ?? 0;
    if (Number.isFinite(whole) && whole > 0) line.current?.style.setProperty("--at", String(clamp(seconds / whole, 1)));
  };
  const tell = (seconds: number) => {
    place(seconds);
    setTime(seconds);
    onTimeChange?.(seconds);
    const now = chapterAt(seconds);
    if (part.current !== null && part.current !== now) onChapterChange?.(now);
    part.current = now;
  };

  const play = (pressed = true) => {
    const film = video.current;
    if (!film) return;
    setRefused(false);
    clearTimeout(again.current);
    if (film.error) film.load();
    film.play().catch((reason: unknown) => {
      // An `AbortError` only means that it was paused before it could start.
      if (reason instanceof DOMException && reason.name === "NotAllowedError") setRefused(pressed);
    });
  };
  const toggle = () => {
    if (broken) retry();
    else if (video.current?.paused) play();
    else video.current?.pause();
  };
  // Before the first play, try to load once more. A phone can refuse a first load, then accept the next one.
  const fail = () => {
    if (started || playing || retried.current) return setBroken(true);
    retried.current = true;
    again.current = window.setTimeout(() => video.current?.load(), RETRY);
  };
  const retry = () => {
    setBroken(false);
    video.current?.load();
    play();
  };
  const seek = (seconds: number) => {
    const film = video.current;
    if (!film || !known) return;
    setStarted(true);
    const to = clamp(seconds, film.duration);
    film.currentTime = to;
    tell(to);
  };
  const setVolume = (volume: number) => {
    if (!video.current) return;
    video.current.volume = clamp(volume, 1);
    video.current.muted = volume <= 0;
  };
  const mute = () => {
    const film = video.current;
    if (!film) return;
    const quiet = film.muted || film.volume === 0;
    film.muted = !quiet;
    if (quiet && film.volume === 0) film.volume = 0.5;
  };
  const nextLanguage = () => {
    const next = language + 1 < captions.length ? language + 1 : -1;
    setLanguage(next);
    if (next < 0) setCue("");
    return next < 0 ? WORDS.captionsOff : captions.length > 1 ? WORDS.captionsIn(captions[next].label) : WORDS.captionsOn;
  };
  const fill = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (!document.fullscreenEnabled) return (video.current as PhoneVideo | null)?.webkitEnterFullscreen?.();
    // The glass canvas is at the root of the page, so the root has to go full screen.
    const root = mode === "gl" ? document.documentElement : frame.current;
    root?.requestFullscreen().then(() => setFull(true), () => {});
  };

  useEffect(() => {
    const film = video.current;
    if (!film) return;
    if (film.readyState >= HTMLMediaElement.HAVE_METADATA) ready();
    // A new <video> also reports no source until it starts to load.
    const check = setTimeout(() => {
      if (!retried.current && (film.error || film.networkState === HTMLMediaElement.NETWORK_NO_SOURCE)) fail();
    }, 100);
    return () => clearTimeout(check);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once on mount
  }, []);
  function ready() {
    const film = video.current;
    if (!film) return;
    setDuration(film.duration);
    if (startAt > 0 && film.currentTime === 0 && Number.isFinite(film.duration)) film.currentTime = clamp(startAt, film.duration);
    part.current = chapterAt(film.currentTime);
    place(film.currentTime);
    setTime(film.currentTime);
    if (autoPlay && film.paused && !matchMedia("(prefers-reduced-motion: reduce)").matches) play(false);
  }
  useEffect(
    () => () => {
      clearTimeout(nap.current);
      clearTimeout(patience.current);
      clearTimeout(again.current);
    },
    [],
  );

  useEffect(() => {
    const film = video.current;
    if (!film || !playing || !shown) return;
    const frames = "requestVideoFrameCallback" in film;
    let id = 0;
    const follow = () => {
      if (!scrub.current) place(film.currentTime);
      id = frames ? film.requestVideoFrameCallback(follow) : requestAnimationFrame(follow);
    };
    follow();
    return () => (frames ? film.cancelVideoFrameCallback(id) : cancelAnimationFrame(id));
  }, [playing, shown]);

  // The browser cannot show captions on a video rendered in WebGL, so read the cues and render them.
  useEffect(() => {
    const tracks = Array.from(video.current?.querySelectorAll("track") ?? [], (element) => element.track);
    tracks.forEach((track, index) => (track.mode = index === language ? "hidden" : "disabled"));
    const track = tracks[language];
    if (!track) return;
    const read = () => setCue(Array.from(track.activeCues ?? [], (line) => (line as VTTCue).getCueAsHTML().textContent ?? "").join("\n"));
    track.addEventListener("cuechange", read);
    return () => track.removeEventListener("cuechange", read);
  }, [language]);

  useEffect(() => {
    const film = video.current;
    const track = film?.querySelectorAll("track")[language]?.track;
    if (!film || !track) return;
    const enter = () => (track.mode = "showing");
    const leave = () => (track.mode = "hidden");
    film.addEventListener("webkitbeginfullscreen", enter);
    film.addEventListener("webkitendfullscreen", leave);
    return () => {
      film.removeEventListener("webkitbeginfullscreen", enter);
      film.removeEventListener("webkitendfullscreen", leave);
    };
  }, [language]);

  useEffect(() => {
    const change = () => {
      if (!document.fullscreenElement) setFull(false);
    };
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  useEffect(() => {
    if (!full || mode !== "gl") return;
    const { documentElement: root, body } = document;
    const [y, overflow, visibility] = [scrollY, root.style.overflow, body.style.visibility];
    root.style.overflow = "hidden";
    body.style.visibility = "hidden";
    return () => {
      root.style.overflow = overflow;
      body.style.visibility = visibility;
      requestAnimationFrame(() => scrollTo({ top: y, behavior: "instant" }));
      if (document.fullscreenElement) void document.exitFullscreen();
    };
  }, [full, mode]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    byKeys.current = true;
    wake();
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const now = video.current?.currentTime ?? 0;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (key === " " && (event.target as HTMLElement).closest("button")) return;
    const action = {
      " ": toggle,
      k: toggle,
      ArrowLeft: () => seek(now - STEP),
      ArrowRight: () => seek(now + STEP),
      ArrowUp: () => setVolume(sound.volume + 0.05),
      ArrowDown: () => setVolume(sound.volume - 0.05),
      j: () => seek(now - JUMP),
      l: () => seek(now + JUMP),
      Home: () => seek(0),
      End: () => seek(duration),
      m: () => {
        setNews(sound.muted || sound.volume === 0 ? WORDS.soundOn : WORDS.muted);
        mute();
      },
      c: () => captions.length > 0 && setNews(nextLanguage()),
      f: fill,
    }[key];
    if (!action) return;
    event.preventDefault();
    action();
  };
  const onPointerDown = () => {
    byKeys.current = false;
    woke.current = !shown;
    wake();
  };
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === "touch") return;
    byKeys.current = false;
    wake();
  };
  const onFilm = (event: MouseEvent) => {
    const touch = (event.nativeEvent as globalThis.PointerEvent).pointerType === "touch";
    if (broken || (touch && woke.current)) return;
    if (touch && playing) return setAwake(false);
    drop.current?.focus({ preventScroll: true });
    toggle();
  };

  const onScrub = {
    start: () => {
      const film = video.current;
      if (!film) return;
      scrub.current = { resume: !film.paused, next: null };
      film.pause();
    },
    to: (seconds: number) => {
      const film = video.current;
      if (!film || !scrub.current) return;
      setStarted(true);
      tell(seconds);
      // One seek at a time. `onSeeked` starts the next one.
      if (film.seeking) scrub.current.next = seconds;
      else film.currentTime = seconds;
    },
    end: () => {
      const hand = scrub.current;
      scrub.current = null;
      const film = video.current;
      if (hand?.next != null && film) film.currentTime = hand.next;
      if (hand?.resume && film && film.duration - (hand.next ?? film.currentTime) < 0.05) {
        setPlaying(false);
        setEnded(true);
        onPlayingChange?.(false);
        onEnded?.();
      } else if (hand?.resume) play();
      wake();
    },
  };

  const quiet = sound.muted || sound.volume === 0;
  const Sound = quiet ? VolumeX : sound.volume < 0.5 ? Volume1 : Volume2;
  const hidden = shown ? "" : "pointer-events-none opacity-0";
  const down = playing && !broken;
  const note = broken ? WORDS.broken : refused ? WORDS.refused : "";
  const text = note ? "" : cue;

  return (
    <div className={cn("relative w-full rounded-[28px]", className)} style={{ aspectRatio }}>
      <GlassWorld
        as="section"
        ref={frame}
        theme="dark"
        background="#050507"
        aria-label={title}
        aria-roledescription={WORDS.player}
        onKeyDown={onKeyDown}
        onPointerDownCapture={onPointerDown}
        onPointerMove={onPointerMove}
        className={cn("group/film overflow-hidden text-white select-none [container-type:size]", full ? "visible fixed inset-0 z-50" : "absolute inset-0 rounded-[inherit]", !shown && "cursor-none")}
      >
        <div className="contents [--bar:40px] [--big:56px] [--foot:10px] [--rise:12px] [--small:50px] @lg:[--bar:44px] @lg:[--big:min(92px,23cqh)] @lg:[--foot:20px] @lg:[--rise:0px] @lg:[--small:60px]">
          <GlassVideo
            ref={video}
            src={typeof src === "string" ? src : undefined}
            preload="metadata"
            playsInline
            muted={muted}
            loop={loop}
            tabIndex={-1}
            aria-hidden="true"
            className="absolute inset-0 size-full object-contain"
            onLoadedMetadata={ready}
            onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
            onProgress={(event) => {
              const { buffered, currentTime } = event.currentTarget;
              for (let i = 0; i < buffered.length; i++) if (buffered.start(i) <= currentTime + 0.1 && buffered.end(i) >= currentTime) setLoaded(buffered.end(i));
            }}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
              wake();
              if (!playing) onPlayingChange?.(true);
            }}
            onPlaying={() => {
              setStarted(true);
              clearTimeout(patience.current);
              setWaiting(false);
            }}
            onPause={() => {
              clearTimeout(patience.current);
              setWaiting(false);
              if (scrub.current?.resume) return;
              setPlaying(false);
              onPlayingChange?.(false);
            }}
            onWaiting={() => {
              clearTimeout(patience.current);
              patience.current = window.setTimeout(() => setWaiting(true), PATIENCE);
            }}
            onTimeUpdate={(event) => {
              if (!scrub.current) tell(event.currentTarget.currentTime);
            }}
            onSeeked={(event) => {
              const film = event.currentTarget;
              setEnded(film.ended);
              if (Math.abs(film.currentTime - startAt) > 0.2) setStarted(true);
              const next = scrub.current?.next;
              if (!scrub.current) tell(film.currentTime);
              else if (next != null) {
                scrub.current.next = null;
                film.currentTime = next;
              }
            }}
            onEnded={() => {
              setEnded(true);
              onEnded?.();
            }}
            onVolumeChange={(event) => setSound({ volume: event.currentTarget.volume, muted: event.currentTarget.muted })}
            onRateChange={(event) => setSpeed(event.currentTarget.playbackRate)}
            onError={fail}
          >
            {typeof src === "string"
              ? null
              : // The other sources are fallbacks, so only an error on the last one counts.
                src.map((source, index) => <source key={source.src} src={source.src} type={source.type} onError={index === src.length - 1 ? fail : undefined} />)}
            {captions.map((file) => (
              <track key={file.src} kind="captions" src={file.src} srcLang={file.srcLang} label={file.label} />
            ))}
          </GlassVideo>
          {poster && !started ? <GlassImage src={poster} alt="" width={16} height={9} draggable={false} className="pointer-events-none absolute inset-0 size-full object-contain" /> : null}
          <GlassImage src={VEIL} alt="" width={16} height={256} draggable={false} className={cn("pointer-events-none absolute inset-x-0 bottom-0 h-[150px] w-full @lg:h-[210px]", FADE, (!shown || broken) && "opacity-0")} />
          <div aria-hidden="true" onClick={onFilm} className="absolute inset-0 touch-manipulation" />

          <GlassMerge distance={26}>
            {/* No CSS background or shadow in WebGL: they would not follow the shape of the glass. */}
            <Glass
              as="button"
              ref={drop}
              type="button"
              tint="light"
              lens={lens}
              frost={0}
              bezel={down ? 12 : undefined}
              aria-label={broken ? WORDS.retry : playing ? WORDS.pause : ended ? WORDS.replay : WORDS.play}
              onClick={toggle}
              className={cn(
                "absolute top-1/2 left-1/2 z-10 grid place-items-center rounded-full text-white outline-none focus-visible:ring-2 focus-visible:ring-white/70",
                "transition-[transform,width,height,opacity] duration-400",
                EASE,
                SHADE,
                down
                  ? "size-(--small) [transform:translate(-50%,calc(50cqh-50%-var(--foot)-var(--bar)/2))]"
                  : "size-(--big) [transform:translate(-50%,calc(-50%-var(--rise)))]",
                mode !== "gl" && "bg-white/14",
                hidden,
              )}
            >
              <span aria-hidden="true" className="absolute inset-[14%] rounded-full bg-[radial-gradient(closest-side,rgb(5_5_7/0.52),rgb(5_5_7/0.4)_46%,transparent)]" />
              <span className={cn("relative grid place-items-center transition-transform duration-400 [&>*]:[grid-area:1/1]", EASE, down ? "scale-75" : "scale-90 @lg:scale-115")}>
                {broken || (ended && !playing) ? (
                  <RotateCcw size={24} strokeWidth={1.4} aria-hidden="true" />
                ) : playing ? (
                  <Pause size={24} strokeWidth={1.4} fill="currentColor" aria-hidden="true" />
                ) : (
                  <Play size={24} strokeWidth={1.4} fill="currentColor" aria-hidden="true" className="translate-x-[1.5px]" />
                )}
              </span>
              {waiting ? (
                <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" aria-hidden="true" className="absolute inset-[5px] animate-spin motion-reduce:animate-none">
                  <path d="M20 2a18 18 0 0 1 18 18" />
                </svg>
              ) : null}
            </Glass>

            {/* After the play button in the DOM, for the tab order. */}
            <div
              ref={line}
              className={cn(
                "absolute inset-x-4 bottom-[calc(var(--foot)+var(--bar)-2px)] flex h-10 items-center gap-4.5 text-[12px] tabular-nums @lg:inset-x-6 @lg:bottom-[calc(var(--foot)+var(--bar)+6px)]",
                FADE,
                hidden,
                broken && "invisible",
              )}
            >
              <span aria-hidden="true" className="hidden @lg:block">
                {live ? <Live /> : clock(time)}
              </span>
              {live ? null : <Timeline time={time} duration={duration} loaded={loaded} chapters={chapters} chapterAt={chapterAt} seek={seek} scrub={onScrub} shown={shown && !broken} tint={tint} frost={frost} lens={lens} />}
              <span aria-hidden="true" className="hidden @lg:block">
                {known ? clock(duration) : null}
              </span>
            </div>

            <Half side="left" tint={tint} frost={frost} className={cn(hidden, broken && "invisible")}>
              <Control label={WORDS.mute} pressed={quiet} onClick={mute}>
                <Sound />
              </Control>
              {/* Hidden on touch devices: iOS does not let a page set the volume. */}
              <Slider.Root
                min={0}
                max={1}
                step={0.05}
                value={[sound.muted ? 0 : sound.volume]}
                onValueChange={([volume]) => setVolume(volume)}
                className="relative mr-3 hidden h-10 w-17 cursor-pointer touch-none items-center @lg:flex pointer-coarse:hidden"
              >
                <Slider.Track className="relative h-[3px] grow overflow-hidden rounded-full bg-white/28">
                  <Slider.Range className="absolute h-full rounded-full bg-white" />
                </Slider.Track>
                <Slider.Thumb
                  aria-label={WORDS.volume}
                  aria-valuetext={`${Math.round((sound.muted ? 0 : sound.volume) * 100)}%`}
                  className="block size-2.5 rounded-full bg-white outline-none focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink/60"
                />
              </Slider.Root>
              <span aria-hidden="true" className="pr-3 text-[12px] tabular-nums @lg:hidden">
                {live ? <Live /> : clock(time)}
              </span>
            </Half>
            <Half side="right" tint={tint} frost={frost} className={cn(hidden, broken && "invisible")}>
              {speeds.length > 0 && !live ? (
                <Control
                  label={WORDS.speed(speed)}
                  onClick={() => {
                    if (video.current) video.current.playbackRate = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
                  }}
                >
                  <span className="text-[12px] tracking-tight tabular-nums">{speed}×</span>
                </Control>
              ) : null}
              {captions.length > 0 ? (
                <Control label={language >= 0 && captions.length > 1 ? WORDS.captionsIn(captions[language].label) : WORDS.captions} pressed={language >= 0} onClick={nextLanguage}>
                  <Captions className={language < 0 ? "opacity-60" : undefined} />
                </Control>
              ) : null}
              {fillable ? (
                <Control label={full ? WORDS.leaveFullScreen : WORDS.fullScreen} onClick={fill}>
                  {full ? <Minimize /> : <Maximize />}
                </Control>
              ) : null}
            </Half>
          </GlassMerge>

          <div
            className={cn(
              "pointer-events-none absolute inset-x-4 flex justify-center transition-transform duration-300",
              EASE,
              "group-has-[[data-pointed]]/film:[--lift:34px] group-has-[[role=slider]:focus-visible]/film:[--lift:34px]",
              playing ? "bottom-3 @lg:bottom-6" : "top-3 @lg:top-5 [@container(min-height:30rem)]:top-auto [@container(min-height:30rem)]:bottom-6",
              shown && (playing ? "[transform:translateY(calc(-76px-var(--lift,0px)))] @lg:[transform:translateY(calc(-92px-var(--lift,0px)))]" : "[@container(min-height:30rem)]:[transform:translateY(calc(-92px-var(--lift,0px)))]"),
            )}
          >
            {text ? (
              <Glass tint="dark" frost={14} lang={captions[language]?.srcLang} className={cn("max-w-[38em] rounded-[13px] px-3 py-1 text-center text-[13px] leading-[1.4] text-balance @lg:rounded-[18px] @lg:px-4 @lg:py-2 @lg:text-[17px] @lg:whitespace-pre-line @5xl:text-[22px]", mode === "gl" ? "bg-ink/45" : "bg-ink/75")}>
                {text}
              </Glass>
            ) : null}
          </div>

          {note ? (
            <div className={cn("pointer-events-none absolute inset-x-4 flex justify-center", broken ? "top-1/2 translate-y-[calc(var(--big)/2+12px-var(--rise))]" : "top-3 @lg:top-5")}>
              <Glass tint="dark" frost={14} className={cn("animate-fade-in rounded-full px-4 py-1.5 text-center text-[13px]", mode === "gl" ? "bg-ink/45" : "bg-ink/75")}>
                {note}
              </Glass>
            </div>
          ) : null}
          <p aria-live="polite" className="sr-only">
            {note || (waiting ? WORDS.loading : news)}
          </p>
        </div>
      </GlassWorld>
    </div>
  );
}

function Half({ side, className, ...props }: ComponentProps<typeof Glass> & { side: "left" | "right" }) {
  return (
    <Glass
      liquid
      className={cn(
        "absolute bottom-(--foot) flex h-(--bar) items-center rounded-full px-1 transition-opacity duration-300 motion-reduce:transition-none",
        side === "left" ? "right-[calc(50%+var(--small)/2+3px)]" : "left-[calc(50%+var(--small)/2+3px)]",
        className,
      )}
      {...props}
    />
  );
}

function Control({ label, pressed, onClick, children }: { label: string; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
      className={cn(
        "grid h-10 w-[min(40px,calc((50cqw-44px)/3))] shrink-0 place-items-center rounded-full text-white/88 outline-none transition-colors hover:text-white focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-inset [&_svg]:size-[18px] [&_svg]:[stroke-width:1.6]",
        SHADE,
      )}
    >
      {children}
    </button>
  );
}

function Live() {
  return (
    <span className="flex items-center gap-1.5">
      <span className="size-1.5 rounded-full bg-glass-accent" />
      {WORDS.live}
    </span>
  );
}

type TimelineProps = {
  time: number;
  duration: number;
  loaded: number;
  chapters: VideoChapter[];
  chapterAt: (seconds: number) => number;
  seek: (seconds: number) => void;
  scrub: { start: () => void; to: (seconds: number) => void; end: () => void };
  shown: boolean;
  tint: GlassTint;
  frost: number;
  lens: number;
};

function Timeline({ time, duration, loaded, chapters, chapterAt, seek, scrub, shown, tint, frost, lens }: TimelineProps) {
  const mode = useGlassMode();
  const track = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hand, setHand] = useState<number | null>(null);
  const [held, setHeld] = useState(false);
  const known = duration > 0;

  useEffect(() => measure(track, setWidth), []);

  const reached = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return clamp((event.clientX - box.left) / Math.max(box.width, 1), 1);
  };
  const release = () => {
    if (!held) return;
    setHeld(false);
    scrub.end();
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const now = chapterAt(time);
    const to = {
      ArrowUp: time + STEP,
      ArrowDown: time - STEP,
      PageUp: chapters.length ? (chapters[now + 1]?.time ?? duration) : time + duration / 10,
      PageDown: chapters.length ? (chapters[time - (chapters[now]?.time ?? 0) > 2 ? now : now - 1]?.time ?? 0) : time - duration / 10,
    }[event.key];
    if (to === undefined) return;
    event.preventDefault();
    seek(to);
  };

  const pointed = hand === null ? time : hand * duration;
  const title = chapters[chapterAt(pointed)]?.title;
  const here = chapters[chapterAt(time)]?.title;
  const w = width || 1000;
  const starts = known ? [0, ...chapters.map((chapter) => chapter.time).filter((start) => start > 0 && start < duration)] : [0];
  const pieces = starts.map((start, index) => {
    const from = known ? (start / duration) * w : 0;
    const to = index + 1 < starts.length ? (starts[index + 1] / duration) * w - 3 : w;
    return { from, size: Math.max(to - from, 1) };
  });
  const copy = (light: string) => (
    <GlassContent layer={-1} className={cn("absolute top-0 left-0 h-[3px]", FADE, light, !shown && "opacity-0")} style={{ width: width || "100%" }}>
      <svg viewBox={`0 0 ${w} 3`} preserveAspectRatio="none" fill="currentColor" className="block size-full">
        {pieces.map(({ from, size }) => (
          <rect key={from} x={from} width={size} height="3" rx="1.5" />
        ))}
      </svg>
    </GlassContent>
  );

  return (
    <div
      ref={track}
      role="slider"
      tabIndex={known ? 0 : -1}
      aria-label={WORDS.timeline}
      data-pointed={hand === null ? undefined : ""}
      aria-disabled={!known || undefined}
      aria-valuemin={0}
      aria-valuemax={known ? Math.floor(duration) : 0}
      aria-valuenow={Math.floor(time)}
      aria-valuetext={known ? WORDS.position(spoken(time), spoken(duration)) + (here ? `, ${here}` : "") : WORDS.notLoaded}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0 || !known) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        setHeld(true);
        setHand(reached(event));
        scrub.start();
        scrub.to(reached(event) * duration);
      }}
      onPointerMove={(event) => {
        if (!known || (event.pointerType === "touch" && !held)) return;
        setHand(reached(event));
        if (held) scrub.to(reached(event) * duration);
      }}
      onPointerUp={(event) => {
        release();
        if (event.pointerType === "touch") setHand(null);
      }}
      onPointerCancel={() => {
        release();
        setHand(null);
      }}
      onPointerLeave={() => !held && setHand(null)}
      className={cn("group relative h-full min-w-0 flex-1 touch-none outline-none", known && "cursor-pointer")}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2">
        {copy("text-white/30")}
        <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: known ? `${clamp(loaded / duration, 1) * 100}%` : 0 }}>
          {copy("text-white/30")}
        </div>
        <div className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: "calc(var(--at, 0) * 100%)" }}>
          {copy("text-white")}
        </div>
      </div>
      {known ? (
        <GlassMerge distance={22}>
          <Glass
            lens={lens * 1.2}
            bezel={6}
            aria-hidden="true"
            className={cn("pointer-events-none absolute top-1/2 size-5 -translate-1/2 rounded-full group-focus-visible:ring-2 group-focus-visible:ring-white/70", FADE, mode !== "gl" && "bg-white", !shown && "opacity-0")}
            style={{ left: "calc(var(--at, 0) * 100%)" }}
          />
          <Glass
            tint={tint}
            frost={frost}
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute bottom-[calc(50%+18px)] flex h-8 max-w-full items-center gap-2 rounded-full px-3 whitespace-nowrap transition-opacity duration-150 motion-reduce:transition-none",
              hand === null || !shown ? "opacity-0" : "opacity-100",
              shown && "group-focus-visible:opacity-100",
            )}
            style={{ ["--x" as string]: hand ?? "var(--at, 0)", left: "calc(var(--x) * 100%)", transform: "translateX(calc(var(--x) * -100%))" }}
          >
            {clock(pointed)}
            {title ? <span className="truncate text-white/90">{title}</span> : null}
          </Glass>
        </GlassMerge>
      ) : null}
    </div>
  );
}

function measure(ref: RefObject<HTMLElement | null>, onWidth: (width: number) => void) {
  const element = ref.current;
  if (!element) return;
  const observer = new ResizeObserver(([entry]) => onWidth(Math.round(entry.contentRect.width)));
  observer.observe(element);
  return () => observer.disconnect();
}
