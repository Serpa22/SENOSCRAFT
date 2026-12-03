import { ImageResponse } from "next/og";

export const alt = "Cromo de jugador de SENOSDEATH III";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

type Row = { player_id: string; name: string; status: string; elimination_place: number | null; hours_played: number; death_message: string | null };

/** Datos públicos del jugador (los mismos que enseña la web). Sin base de datos, cromo genérico. */
async function load(name: string): Promise<{ row: Row; total: number } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  try {
    const headers = { apikey: key, authorization: `Bearer ${key}` };
    const ed = await fetch(`${url}/rest/v1/editions?slug=eq.senosdeath-iii&select=id`, { headers, signal: AbortSignal.timeout(4000) });
    const id = ((await ed.json()) as { id: string }[])[0]?.id;
    if (!id) return null;
    const res = await fetch(
      `${url}/rest/v1/v_roster?edition_id=eq.${id}&select=player_id,name,status,elimination_place,hours_played,death_message`,
      { headers, signal: AbortSignal.timeout(4000) },
    );
    const rows = (await res.json()) as Row[];
    const row = rows.find((r) => r.name.toLowerCase() === name.toLowerCase());
    return row ? { row, total: rows.length } : null;
  } catch {
    return null;
  }
}

export default async function Image({ params }: { params: Promise<{ nombre: string }> }) {
  const name = decodeURIComponent((await params).nombre).slice(0, 16);
  const data = await load(name);
  const dead = data?.row.status === "eliminated";
  const accent = dead ? "#FF3355" : "#E23BFF";
  const status = !data ? "SENOSDEATH III" : dead ? `ELIMINADO · #${data.row.elimination_place} DE ${data.total}` : "CON VIDA";
  const cause = dead && data?.row.death_message ? data.row.death_message : null;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between",
          padding: 64, color: "#EDE6DA", fontFamily: "sans-serif",
          background: `radial-gradient(circle at 85% 0%, ${dead ? "rgba(255,51,85,.35)" : "rgba(139,43,226,.6)"}, #07060B 60%)`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 28, letterSpacing: 6, color: "#B3AAC4" }}>
          <span>SENOS</span>
          <span>EDICIÓN III · MUERTE PERMANENTE</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: 6, color: accent }}>{status}</div>
          <div style={{ display: "flex", fontSize: name.length > 11 ? 110 : 150, fontWeight: 900, lineHeight: 1, marginTop: 12, textTransform: "uppercase", color: dead ? "#B3AAC4" : "#EDE6DA" }}>
            {data?.row.name ?? name}
          </div>
          {cause && <div style={{ display: "flex", fontSize: 34, marginTop: 20 }}>{cause}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", fontSize: 30 }}>
          <span style={{ display: "flex" }}>{data ? `${Number(data.row.hours_played).toFixed(1)} h jugadas` : "Doce entran. Uno queda."}</span>
          <span style={{ display: "flex", fontSize: 20, color: "#8F86A3" }}>No es un producto oficial de Minecraft</span>
        </div>
        <div style={{ position: "absolute", left: 0, bottom: 0, width: "100%", height: 12, background: accent }} />
      </div>
    ),
    size,
  );
}
