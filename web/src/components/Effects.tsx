"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

/** Scroll suave (Lenis) + revelado al hacer scroll + botones magnéticos + cursor de mira. */
export function Effects() {
  const cursor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
    const cleanups: (() => void)[] = [];

    if (!reduce) {
      const lenis = new Lenis({ lerp: 0.11, anchors: true });
      lenis.on("scroll", ScrollTrigger.update);
      const tick = (t: number) => lenis.raf(t * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
      cleanups.push(() => { gsap.ticker.remove(tick); lenis.destroy(); });
    }

    // Revelado
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
      }),
      { rootMargin: "0px 0px -8% 0px" },
    );
    document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
    cleanups.push(() => io.disconnect());

    if (fine && !reduce) {
      // Botones magnéticos
      const mags = Array.from(document.querySelectorAll<HTMLElement>("[data-magnetic]"));
      mags.forEach((el) => {
        const move = (e: PointerEvent) => {
          const r = el.getBoundingClientRect();
          gsap.to(el, {
            x: (e.clientX - r.left - r.width / 2) * 0.25,
            y: (e.clientY - r.top - r.height / 2) * 0.35,
            duration: 0.3, ease: "power3.out",
          });
        };
        const leave = () => gsap.to(el, { x: 0, y: 0, duration: 0.6, ease: "elastic.out(1,0.45)" });
        el.addEventListener("pointermove", move);
        el.addEventListener("pointerleave", leave);
        cleanups.push(() => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerleave", leave); });
      });

      // Cursor de mira
      const c = cursor.current!;
      document.documentElement.classList.add("has-cursor");
      const xTo = gsap.quickTo(c, "x", { duration: 0.18, ease: "power3.out" });
      const yTo = gsap.quickTo(c, "y", { duration: 0.18, ease: "power3.out" });
      const onMove = (e: PointerEvent) => {
        c.style.opacity = "1";
        xTo(e.clientX); yTo(e.clientY);
        const hot = (e.target as HTMLElement).closest?.("a,button,[role=button]");
        c.dataset.hot = hot ? "1" : "";
      };
      const onOut = () => { c.style.opacity = "0"; };
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onOut);
      cleanups.push(() => {
        window.removeEventListener("pointermove", onMove);
        document.documentElement.removeEventListener("pointerleave", onOut);
        document.documentElement.classList.remove("has-cursor");
      });
    }
    return () => cleanups.forEach((f) => f());
  }, []);

  return (
    <div
      ref={cursor}
      aria-hidden="true"
      className="group pointer-events-none fixed left-0 top-0 z-[90] hidden opacity-0 mix-blend-difference [@media(hover:hover)_and_(pointer:fine)]:block"
    >
      <div className="relative -ml-4 -mt-4 h-8 w-8 transition-transform duration-200 group-data-[hot='1']:rotate-45 group-data-[hot='1']:scale-150">
        <span className="absolute left-1/2 top-0 h-2.5 w-0.5 -translate-x-1/2 bg-hueso" />
        <span className="absolute bottom-0 left-1/2 h-2.5 w-0.5 -translate-x-1/2 bg-hueso" />
        <span className="absolute left-0 top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-hueso" />
        <span className="absolute right-0 top-1/2 h-0.5 w-2.5 -translate-y-1/2 bg-hueso" />
        <span className="absolute left-1/2 top-1/2 h-1 w-1 -translate-x-1/2 -translate-y-1/2 bg-hueso" />
      </div>
    </div>
  );
}
