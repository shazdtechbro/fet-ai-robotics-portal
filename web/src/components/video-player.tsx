"use client";

import { useEffect, useRef, useState } from "react";
import { Play, Check } from "lucide-react";

/*
  In-portal video player. Our own poster and play control, then the privacy-enhanced YouTube embed
  loads inline (youtube-nocookie, no related videos, minimal chrome) so it feels native to the portal.
  The YouTube IFrame API tells us when the video ends, which marks it watched.
*/

declare global {
  interface Window {
    YT?: { Player: new (el: HTMLElement | string, opts: unknown) => { destroy(): void }; PlayerState: { ENDED: number } };
    onYouTubeIframeAPIReady?: () => void;
  }
}

let apiPromise: Promise<void> | null = null;
function loadApi() {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (!apiPromise) {
    apiPromise = new Promise((resolve) => {
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev?.(); resolve(); };
      const s = document.createElement("script");
      s.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(s);
    });
  }
  return apiPromise;
}

export function VideoPlayer({ youtubeId, title, duration, description, watched, onEnded }: { youtubeId: string; title: string; duration?: string; description?: string; watched?: boolean; onEnded?: () => void }) {
  const [playing, setPlaying] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  const endedRef = useRef(onEnded);
  useEffect(() => { endedRef.current = onEnded; }, [onEnded]);

  useEffect(() => {
    if (!playing || !host.current) return;
    let player: { destroy(): void } | null = null;
    let cancelled = false;
    const mount = document.createElement("div");
    host.current.appendChild(mount);
    loadApi().then(() => {
      if (cancelled || !window.YT) return;
      player = new window.YT.Player(mount, {
        host: "https://www.youtube-nocookie.com",
        videoId: youtubeId,
        width: "100%",
        height: "100%",
        playerVars: { autoplay: 1, rel: 0, modestbranding: 1, playsinline: 1, iv_load_policy: 3 },
        events: { onStateChange: (e: { data: number }) => { if (e.data === window.YT!.PlayerState.ENDED) endedRef.current?.(); } },
      });
    });
    return () => { cancelled = true; player?.destroy(); mount.remove(); };
  }, [playing, youtubeId]);

  return (
    <figure>
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-ink">
        {playing ? (
          <div ref={host} className="absolute inset-0 [&>iframe]:h-full [&>iframe]:w-full" />
        ) : (
          <button onClick={() => setPlaying(true)} className="group absolute inset-0 block" aria-label={`Play ${title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={`https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg`} alt="" className="absolute inset-0 h-full w-full object-cover opacity-80 transition group-hover:opacity-90" />
            <div className="absolute inset-0 bg-ink/30" />
            <span className="absolute left-1/2 top-1/2 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-surface text-ink shadow-[var(--shadow-pop)] transition">
              <Play className="ml-1 size-7 fill-current" />
            </span>
            {duration && <span className="absolute bottom-3 right-3 rounded-md bg-ink/80 px-2 py-1 text-xs font-medium tabular-nums text-white">{duration}</span>}
          </button>
        )}
      </div>
      <figcaption className="mt-3 flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="font-medium">{title}</div>
          {description && <p className="mt-1 text-sm text-ink-2">{description}</p>}
        </div>
        {watched ? (
          <span className="flex shrink-0 items-center gap-1 text-sm font-medium text-primary"><Check className="size-4" strokeWidth={2.5} /> Watched</span>
        ) : onEnded ? (
          <button onClick={onEnded} className="shrink-0 rounded-full px-3 py-2 text-sm font-medium text-primary hover:bg-primary/[0.08]">Mark watched</button>
        ) : null}
      </figcaption>
    </figure>
  );
}
