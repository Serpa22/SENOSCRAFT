"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/**
 * El contenido entra tumbado y se endereza según se hace scroll (ligado al scroll, no a un temporizador).
 * Con movimiento reducido no hace nada: el contenido se ve tal cual.
 */
export function TiltIn({ children, className = "", from = 24, axis = "x" }: { children: React.ReactNode; className?: string; from?: number; axis?: "x" | "y" }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger);
    const el = ref.current!;
    const tween = gsap.fromTo(el,
      { [axis === "x" ? "rotateX" : "rotateY"]: from, y: 70, scale: 0.92, opacity: 0.35, transformPerspective: 1100, transformOrigin: axis === "x" ? "50% 100%" : "0% 50%" },
      { rotateX: 0, rotateY: 0, y: 0, scale: 1, opacity: 1, ease: "none", scrollTrigger: { trigger: el, start: "top 98%", end: "top 52%", scrub: 0.6 } });
    return () => { tween.scrollTrigger?.kill(); tween.kill(); gsap.set(el, { clearProps: "all" }); };
  }, [from, axis]);
  return <div ref={ref} className={`will-change-transform ${className}`}>{children}</div>;
}
