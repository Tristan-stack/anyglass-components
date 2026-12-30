"use client";

import { useRef, useState } from "react";
import { VideoPlayer } from "@/components/anyglass/video-player";
import { cn } from "@/lib/utils";

const FILM = "/media/film/anyglass-landscape";
const CHAPTERS = [
  { time: 0, title: "One drop" },
  { time: 4.6, title: "Any theme" },
  { time: 9.1, title: "Any background" },
  { time: 12, title: "Any look" },
  { time: 15.2, title: "Any interface" },
  { time: 20.1, title: "Back to drops" },
];

export default function VideoPlayerLaunch() {
  const video = useRef<HTMLVideoElement>(null);
  const [now, setNow] = useState(0);

  const jump = (index: number) => {
    if (!video.current) return;
    video.current.currentTime = CHAPTERS[index].time;
    void video.current.play();
  };

  return (
    <div className="flex w-full max-w-[820px] flex-col gap-6">
      <VideoPlayer
        ref={video}
        src={[
          { src: `${FILM}-av1.mp4`, type: 'video/mp4; codecs="av01.0.09M.10"' },
          { src: `${FILM}.mp4`, type: "video/mp4" },
        ]}
        poster={`${FILM}-drops.webp`}
        title="The launch film"
        chapters={CHAPTERS}
        captions={[{ src: `${FILM}.vtt`, label: "English", srcLang: "en", default: true }]}
        onChapterChange={setNow}
      />
      <ol className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
        {CHAPTERS.map(({ time, title }, index) => (
          <li key={title}>
            <button
              type="button"
              aria-current={index === now ? "step" : undefined}
              onClick={() => jump(index)}
              className={cn(
                "flex h-12 w-full items-center justify-between gap-3 border-t text-left text-[14px] whitespace-nowrap transition-colors duration-300 outline-none focus-visible:ring-2 focus-visible:ring-white/60 light:focus-visible:ring-ink/40",
                index === now ? "border-white/80 light:border-ink/80" : "border-white/20 text-white/80 hover:text-white light:border-ink/20 light:text-ink",
              )}
            >
              {title}
              <span className="text-[12px] tabular-nums">0:{String(Math.floor(time)).padStart(2, "0")}</span>
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}
