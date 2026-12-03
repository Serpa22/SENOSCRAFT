// Prueba de extremo a extremo contra un servidor vanilla de pruebas (modo sin autenticación, SOLO local).
// Requiere en marcha: el servidor, `npm run dev:ingest` y `npm start`. Los bots entran, cambian de dimensión,
// intentan fingir muertes por chat y mueren de varias formas. Se mide cuánto tarda cada evento en llegar a la base de datos.
//
//   BOT_PORT=25602 BOT_VERSION=26.1 node test/e2e.ts

import mineflayer from "mineflayer";
import pg from "pg";
import { Rcon } from "../src/rcon.ts";

const port = Number(process.env.BOT_PORT ?? 25565);
const version = process.env.BOT_VERSION ?? "26.1";
const rcon = new Rcon("127.0.0.1", Number(process.env.RCON_PORT), process.env.RCON_PASSWORD!);
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();

const NAMES = ["alfa", "bravo", "charlie", "delta", "eco"];
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const results: { step: string; ok: boolean; ms?: number; detail?: string }[] = [];

async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await db.query(sql, params)).rows;
}

/** Espera a que la consulta devuelva algo; devuelve los ms transcurridos. */
async function waitFor(step: string, sql: string, params: unknown[] = [], timeoutMs = 30000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const rows = await q(sql, params);
    if (rows.length) {
      const ms = Date.now() - t0;
      results.push({ step, ok: true, ms });
      console.log(`  ✓ ${step} (${ms} ms)`);
      return rows;
    }
    await sleep(150);
  }
  results.push({ step, ok: false, detail: "no llegó a tiempo" });
  console.log(`  ✗ ${step}: no llegó en ${timeoutMs} ms`);
  return [];
}

function check(step: string, ok: boolean, detail = "") {
  results.push({ step, ok, detail });
  console.log(`  ${ok ? "✓" : "✗"} ${step}${detail ? " — " + detail : ""}`);
}

function join(name: string): Promise<mineflayer.Bot> {
  return new Promise((resolve, reject) => {
    const bot = mineflayer.createBot({ host: "127.0.0.1", port, username: name, version, auth: "offline" });
    bot.once("spawn", () => resolve(bot));
    bot.once("kicked", (r) => reject(new Error(`expulsado: ${JSON.stringify(r)}`)));
    bot.once("error", reject);
  });
}

const alive = async () => Number((await q("select alive from v_edition_summary where slug = 'senosdeath-iii'"))[0].alive);

console.log("1 · Entradas");
const bots: Record<string, mineflayer.Bot> = {};
for (const n of NAMES) {
  bots[n] = await join(n);
  await waitFor(`${n} entra → evento join`, "select 1 from events e join players p on p.id = e.player_id where e.type = 'join' and p.name = $1", [n]);
}
await waitFor("los 5 aparecen conectados (latido RCON)", "select 1 from v_edition_summary where slug = 'senosdeath-iii' and online = 5");
check("QUEDAN 5 DE 5", (await alive()) === 5);

console.log("2 · Cambio de dimensión");
await rcon.command("execute in minecraft:the_nether run tp bravo 0 120 0");
await waitFor("bravo aparece en el Nether", "select 1 from v_roster where name = 'bravo' and dimension = 'nether'");
await rcon.command("execute in minecraft:overworld run tp bravo 0 120 0");
await rcon.command("effect give bravo minecraft:slow_falling 30 1 true");

console.log("3 · Intentos de fingir una muerte por chat");
bots.alfa.chat("eco was slain by Zombie");
bots.alfa.chat("/me was slain by Zombie");
bots.alfa.chat("eco fell from a high place");
await rcon.command("say eco died");
await sleep(4000);
check("el chat no elimina a nadie", (await alive()) === 5);
check("no se ha guardado ninguna línea de chat",
  (await q("select 1 from events where data::text ilike '%slain by Zombie%' or data::text ilike '%eco died%'")).length === 0);

console.log("4 · Logro");
await rcon.command("advancement grant delta only minecraft:story/mine_stone");
await waitFor("logro de delta en el feed", "select 1 from events e join players p on p.id = e.player_id where e.type = 'advancement' and p.name = 'delta'");

console.log("5 · Muertes de varios tipos");
const deaths: [string, string, string][] = [
  ["eco", "kill eco", "death.attack.genericKill"],
  ["delta", "damage delta 1000 minecraft:lava", "death.attack.lava"],
  ["charlie", "damage charlie 1000 minecraft:fall", "death.attack.fall"],
];
let expected = 5;
for (const [name, cmd, key] of deaths) {
  await rcon.command(cmd);
  const rows = await waitFor(`${name} muere → eliminado`, "select elimination_place, death_key, death_message from v_roster where name = $1 and status = 'eliminated'", [name]);
  expected--;
  if (rows.length) {
    check(`  puesto #${expected + 1} y causa correcta`, rows[0].elimination_place === expected + 1 && rows[0].death_key === key,
      `#${rows[0].elimination_place} · ${rows[0].death_key} · «${rows[0].death_message}»`);
  }
  check(`  QUEDAN ${expected} DE 5`, (await alive()) === expected);
}

// Muerte a manos de una criatura
await rcon.command("execute at bravo run summon minecraft:zombie ~ ~ ~ {NoAI:1b}");
await sleep(500);
await rcon.command("damage bravo 1000 minecraft:mob_attack by @e[type=minecraft:zombie,limit=1,sort=nearest]");
const z = await waitFor("bravo muere a manos de un zombi", "select elimination_place, death_key, death_message, killer from v_roster where name = 'bravo' and status = 'eliminated'");
if (z.length) check("  causa traducida", z[0].death_key === "death.attack.mob" && z[0].death_message === "bravo murió a manos de un zombi", `«${z[0].death_message}»`);

console.log("6 · Último en pie");
await waitFor("alfa proclamado ganador automáticamente",
  "select 1 from editions e join players p on p.id = e.winner_player_id where e.slug = 'senosdeath-iii' and p.name = 'alfa'");
check("QUEDA 1 DE 5", (await alive()) === 1);

console.log("7 · Una segunda muerte no cambia nada");
await rcon.command("kill eco");
await sleep(4000);
const eco = await q("select elimination_place from v_roster where name = 'eco'");
check("eco conserva su puesto #5", eco[0].elimination_place === 5);

console.log("8 · Estadísticas y coordenadas");
await rcon.command("save-all flush");
await waitFor("horas jugadas leídas de las estadísticas", "select 1 from v_roster where name = 'alfa' and play_time_ticks > 0");
await waitFor("muertes confirmadas por estadísticas", "select 1 from deaths where is_elimination group by 1 having bool_and(confirmed_by_stats) and count(*) = 4");
const loc = await q("select count(*)::int as n from death_locations");
check("coordenadas de muerte guardadas en la tabla privada", loc[0].n >= 1, `${loc[0].n} de 4`);

console.log("9 · Salida");
bots.alfa.quit();
await waitFor("alfa sale → evento leave y sesión cerrada",
  "select 1 from sessions s join players p on p.id = s.player_id where p.name = 'alfa' and s.left_at is not null");

for (const b of Object.values(bots)) try { b.quit(); } catch {}
rcon.close();
await db.end();

const failed = results.filter((r) => !r.ok);
const times = results.filter((r) => r.ms !== undefined).map((r) => r.ms!);
console.log(`\n${results.length - failed.length}/${results.length} comprobaciones correctas · latencia máx. ${Math.max(...times)} ms · media ${Math.round(times.reduce((a, b) => a + b, 0) / times.length)} ms`);
process.exit(failed.length ? 1 : 0);
