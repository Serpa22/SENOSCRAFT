export function PageHead({ kicker, title, lead }: { kicker: string; title: React.ReactNode; lead?: string }) {
  return (
    <header className="relative overflow-hidden border-b border-line pt-16">
      <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_70%_90%_at_80%_0%,rgba(139,43,226,.3),transparent_70%)]" />
      <div className="container-x relative py-12 sm:py-16">
        <p className="hud hud-accent">{kicker}</p>
        <h1 className="h-display mt-4 text-[clamp(2rem,8vw,5rem)]">{title}</h1>
        {lead && <p className="mt-4 max-w-xl text-lg text-text-2">{lead}</p>}
      </div>
    </header>
  );
}
