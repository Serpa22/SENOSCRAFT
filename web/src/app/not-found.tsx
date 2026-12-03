import Link from "next/link";

export default function NotFound() {
  return (
    <main className="container-x flex min-h-dvh flex-col items-start justify-center py-24">
      <p className="hud hud-accent">Error 404 · Y = −64</p>
      <h1 className="h-display mt-4 text-[clamp(2.75rem,12vw,7rem)]">
        Has caído <br />
        al <span className="text-accent">vacío</span>
      </h1>
      <p className="mt-5 max-w-[42ch] text-lg text-text-2">
        Esta página no existe o alguien la minó. Tranquilo: aquí caerse no cuenta como eliminación.
      </p>
      <Link href="/" className="btn btn-primary mt-8">
        Reaparecer en el inicio
      </Link>
    </main>
  );
}
