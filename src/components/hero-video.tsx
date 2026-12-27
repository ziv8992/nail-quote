"use client";

import { useEffect, useState } from "react";

/**
 * Background video for the home page. The poster shows first; the video is added only when
 * motion is allowed, so people who set "reduce motion" see a still photo and download no video.
 */
export function HeroVideo({ className }: { className?: string }) {
  const [play, setPlay] = useState(false);
  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPlay(!query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  return (
    <div className={`overflow-hidden bg-beige ${className ?? ""}`}>
      {play ? (
        <video
          className="size-full object-cover"
          src="/hero.mp4"
          poster="/hero-poster.jpg"
          autoPlay
          muted
          loop
          playsInline
          aria-hidden
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/hero-poster.jpg" alt="" className="size-full object-cover" />
      )}
    </div>
  );
}
