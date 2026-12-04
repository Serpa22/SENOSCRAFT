"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { adminClient } from "@/lib/supabase";
import { EditionsPanel } from "./Editions";
import { GalleryPanel } from "./GalleryPanel";
import { MissionsPanel } from "./MissionsPanel";
import { PlayersPanel } from "./Players";
import { SettingsPanel } from "./Settings";
import { StatusPanel } from "./Status";
import { type Ctx, type EditionRow, Field, input, small } from "./ui";

const TABS = [
  ["estado", "Estado", StatusPanel], ["jugadores", "Jugadores", PlayersPanel], ["misiones", "Misiones", MissionsPanel],
  ["galeria", "Galería", GalleryPanel], ["ediciones", "Ediciones", EditionsPanel], ["ajustes", "Ajustes", SettingsPanel],
] as const;

function Login() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const db = adminClient();
    if (!db) return;
    setState("sending");
    // No se crean cuentas desde aquí y la respuesta es la misma sea o no un admin: así no se puede tantear la lista.
    await db.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}/admin` } }).catch(() => null);
    setState("sent");
  };
  return (
    <main className="container-x grid min-h-dvh place-items-center py-16">
      <div className="w-full max-w-md border border-line bg-surface p-6 sm:p-8">
        <p className="hud hud-accent">Solo admins</p>
        <h1 className="h-display mt-3 text-3xl">Panel de SENOS</h1>
        {state === "sent" ? (
          <div role="status" className="mt-6">
            <p className="text-hueso">Mira tu correo.</p>
            <p className="mt-2 text-text-2">Si esa dirección es de un admin, acaba de llegarle un enlace para entrar. Ábrelo en este mismo navegador. Puede tardar un minuto y a veces cae en spam.</p>
            <button onClick={() => setState("idle")} className={`${small} mt-6`}>Probar con otro correo</button>
          </div>
        ) : (
          <form onSubmit={send} className="mt-6 space-y-5">
            <p className="text-text-2">Sin contraseñas: escribe tu correo y te mandamos un enlace para entrar.</p>
            <Field label="Correo">
              <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} placeholder="tu@correo.com" />
            </Field>
            <button className="btn btn-primary w-full" disabled={state === "sending"}>{state === "sending" ? "Enviando…" : "Enviarme el enlace"}</button>
          </form>
        )}
        <Link href="/" className="mt-8 inline-flex min-h-11 items-center text-sm text-text-2 underline underline-offset-4 hover:text-accent">Volver a la web</Link>
      </div>
    </main>
  );
}

export function Admin() {
  const db = adminClient();
  const [email, setEmail] = useState<string | null | undefined>(undefined);
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [editions, setEditions] = useState<EditionRow[]>([]);
  const [editionId, setEditionId] = useState<string | null>(null);
  const [tab, setTab] = useState<string>("estado");

  useEffect(() => {
    if (!db) return;
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    const { data } = db.auth.onAuthStateChange((_e, session) => setEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, [db]);

  const reloadEditions = useCallback(async () => {
    if (!db) return;
    const { data } = await db.from("editions").select("id, slug, name, number, status, starts_at, ends_at, max_players, palette, copy, winner_player_id").order("number");
    setEditions((data ?? []) as EditionRow[]);
  }, [db]);

  useEffect(() => {
    if (!db || !email) return;
    let off = false;
    db.rpc("is_admin").then(({ data }) => { if (!off) setIsAdmin(data === true); });
    queueMicrotask(reloadEditions);
    return () => { off = true; };
  }, [db, email, reloadEditions]);

  if (!db) return <main className="container-x py-24"><p className="text-text-2">El panel no está disponible: la web se ha construido sin conexión a la base de datos.</p></main>;
  if (email === undefined) return <main className="min-h-dvh" aria-busy="true" />;
  if (!email) return <Login />;
  if (isAdmin === false) {
    return (
      <main className="container-x grid min-h-dvh place-items-center py-16 text-center">
        <div>
          <h1 className="h-display text-3xl">Este correo no es de un admin</h1>
          <p className="mt-3 text-text-2">Has entrado como {email}, pero no está en la lista.</p>
          <button onClick={() => db.auth.signOut()} className="btn mt-8">Salir</button>
        </div>
      </main>
    );
  }
  const edition = editions.find((e) => e.id === editionId) ?? editions.find((e) => e.status === "active") ?? editions[0];
  if (!isAdmin || !edition) return <main className="min-h-dvh" aria-busy="true" />;

  const ctx: Ctx = { db, edition, editions, reloadEditions, email };
  const Panel = TABS.find(([id]) => id === tab)![2];
  return (
    <main className="container-x min-h-dvh py-8">
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-6">
        <div>
          <p className="hud hud-accent">Panel de administración</p>
          <h1 className="h-display mt-2 text-3xl sm:text-4xl">SENOS</h1>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <Field label="Edición">
            <select value={edition.id} onChange={(e) => setEditionId(e.target.value)} className={`${input} !w-auto`}>
              {editions.map((e) => <option key={e.id} value={e.id}>{e.name}{e.status === "active" ? " (activa)" : ""}</option>)}
            </select>
          </Field>
          <Link href="/" className={`${small} inline-flex items-center`}>Ver la web</Link>
          <button onClick={() => db.auth.signOut()} className={small}>Salir</button>
        </div>
      </header>
      <nav aria-label="Secciones del panel" className="no-scrollbar -mx-1 mt-4 flex gap-1 overflow-x-auto">
        {TABS.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? "page" : undefined}
            className="hud min-h-11 flex-none border-b-2 border-transparent px-3 transition-colors hover:text-hueso aria-[current=page]:border-accent aria-[current=page]:text-accent">
            {label}
          </button>
        ))}
      </nav>
      <div className="mt-6 space-y-6" key={`${tab}:${edition.id}`}><Panel {...ctx} /></div>
      <p className="mt-10 text-sm text-text-3">Sesión de {email}. Todo lo que cambies aquí se ve en la web al momento.</p>
    </main>
  );
}
