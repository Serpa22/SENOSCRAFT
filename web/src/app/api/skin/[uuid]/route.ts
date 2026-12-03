// Skin de un jugador, pedida a los servidores oficiales de sesión y servida desde nuestro dominio:
// así los visitantes no hacen peticiones a terceros y la CDN la guarda un día.

const UUID = /^[0-9a-f]{32}$/;

export async function GET(_req: Request, ctx: RouteContext<"/api/skin/[uuid]">) {
  const id = (await ctx.params).uuid.toLowerCase().replaceAll("-", "");
  if (!UUID.test(id)) return new Response("UUID no válido", { status: 400 });

  try {
    const profile = await fetch(`https://sessionserver.mojang.com/session/minecraft/profile/${id}`, { signal: AbortSignal.timeout(6000) });
    if (!profile.ok) return miss(profile.status === 429 ? 60 : 3600);
    const prop = ((await profile.json()).properties as { name: string; value: string }[] | undefined)?.find((p) => p.name === "textures");
    const url: string | undefined = prop && JSON.parse(atob(prop.value)).textures?.SKIN?.url;
    // Solo se acepta el dominio oficial de texturas.
    if (!url || new URL(url).hostname !== "textures.minecraft.net") return miss(3600);

    const png = await fetch(url.replace("http://", "https://"), { signal: AbortSignal.timeout(6000) });
    if (!png.ok) return miss(300);
    return new Response(await png.arrayBuffer(), {
      headers: {
        "content-type": "image/png",
        "cache-control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch {
    return miss(60);
  }
}

/** Sin skin (cuenta inexistente, skin por defecto o servicio caído): la web pinta un retrato propio. */
function miss(seconds: number) {
  return new Response(null, { status: 404, headers: { "cache-control": `public, max-age=${seconds}, s-maxage=${seconds}` } });
}
