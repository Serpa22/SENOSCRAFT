"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";

const LINKS = [
  { href: "/senosdeath-iii#los-12", label: "Los 12" },
  { href: "/senosdeath-iii#cementerio", label: "Cementerio" },
  { href: "/senosdeath-iii#ranking", label: "Ranking" },
  { href: "/senosdeath-iii#misiones", label: "Misiones" },
  { href: "/servidor", label: "Servidor" },
];

export function Nav() {
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${
        solid || open ? "border-b border-line bg-abismo/85 backdrop-blur-md" : "border-b border-transparent"
      }`}
    >
      <div className="container-x flex h-16 items-center justify-between">
        <Link href="/" className="flex items-center gap-3" aria-label="SENOS — inicio">
          <Image src="/brand/senosdeath-iii-600.webp" alt="" width={44} height={46} className="h-10 w-auto" />
          <span className="font-display text-lg font-extrabold tracking-tight">SENOS</span>
        </Link>
        <nav aria-label="Principal" className="hidden items-center gap-8 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.href} href={l.href}
              className="hud text-text-2 transition-colors hover:text-accent active:text-accent-hot"
            >
              {l.label}
            </Link>
          ))}
          <Link href="/senosdeath-iii" className="btn btn-primary !min-h-10 !px-4 !text-[0.8125rem]" data-magnetic>
            En directo
          </Link>
        </nav>
        <button
          className="flex h-11 w-11 items-center justify-center border border-line-hi active:scale-95 md:hidden"
          aria-expanded={open}
          aria-controls="menu-movil"
          aria-label={open ? "Cerrar menú" : "Abrir menú"}
          onClick={() => setOpen((o) => !o)}
        >
          <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
            {open ? (
              <path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
            ) : (
              <path d="M2 5h16M2 10h16M2 15h16" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
            )}
          </svg>
        </button>
      </div>
      {open && (
        <nav id="menu-movil" aria-label="Móvil" className="container-x flex flex-col pb-6 md:hidden">
          {[{ href: "/senosdeath-iii", label: "En directo" }, ...LINKS].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="h-display flex min-h-14 items-center border-b border-line text-2xl active:text-accent"
            >
              {l.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}
