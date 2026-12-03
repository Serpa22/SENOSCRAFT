import assert from "node:assert/strict";
import { test } from "node:test";
import { DEATH_ES, DEATH_TEMPLATES, parseLine, renderTemplate, undecorate } from "../src/parser.ts";

const players = new Set(["Serpainer", "Kraviz", "El_William_12"]);
const line = (msg: string, thread = "Server thread") => `[21:04:11] [${thread}/INFO]: ${msg}`;

test("todas las plantillas de muerte de 26.3 se reconocen con su clave", () => {
  const ambiguous = new Map<string, string[]>();
  for (const [k, t] of Object.entries(DEATH_TEMPLATES)) ambiguous.set(t, [...(ambiguous.get(t) ?? []), k]);
  let n = 0;
  for (const [key, tpl] of Object.entries(DEATH_TEMPLATES)) {
    const isPlayerKey = /\.player(\.item)?$/.test(key);
    const killer = isPlayerKey ? "Kraviz" : "Zombie";
    const p = parseLine(line(renderTemplate(tpl, "Serpainer", killer, "[Espada del Dolor]")), players);
    assert.ok(p && p.kind === "death", `no reconocida: ${key}`);
    assert.equal(p.name, "Serpainer", key);
    const same = ambiguous.get(tpl)!;
    if (same.length === 1 || same.some((k) => /\.player(\.item)?$/.test(k)) && same.some((k) => !/\.player(\.item)?$/.test(k))) {
      assert.equal(p.deathKey, key, `clave incorrecta para ${key}: ${p.deathKey}`);
    } else {
      assert.ok(same.includes(p.deathKey), key);
    }
    if (tpl.includes("%2$s")) assert.equal(p.killer, killer, key);
    if (tpl.includes("%3$s")) assert.equal(p.weapon, "Espada del Dolor", key);
    assert.ok(!p.messageEs.includes("{"), `traducción incompleta: ${key} → ${p.messageEs}`);
    n++;
  }
  assert.equal(n, 104);
});

test("todas las claves tienen traducción propia al español", () => {
  for (const key of Object.keys(DEATH_TEMPLATES)) assert.ok(DEATH_ES[key], `falta traducción: ${key}`);
});

test("traduce criaturas y deja los nicks tal cual", () => {
  const a = parseLine(line("Serpainer was slain by Zombie"), players);
  assert.ok(a?.kind === "death");
  assert.equal(a.deathKey, "death.attack.mob");
  assert.equal(a.messageEs, "Serpainer murió a manos de un zombi");
  const b = parseLine(line("Serpainer was slain by Kraviz using [Rompecorazones]"), players);
  assert.ok(b?.kind === "death");
  assert.equal(b.deathKey, "death.attack.player.item");
  assert.equal(b.messageEs, "Serpainer murió a manos de Kraviz con Rompecorazones");
});

test("el chat no puede fingir una muerte (y no se guarda)", () => {
  const fakes = [
    "<Kraviz> Serpainer was slain by Zombie",
    "[Not Secure] <Kraviz> Serpainer fell from a high place",
    "* Kraviz Serpainer drowned",
    "[Kraviz] Serpainer was blown up by Creeper",
    "[Server] Serpainer died",
    "[Kraviz: Serpainer tried to swim in lava]",
    "<Kraviz> hola\\n[21:04:11] [Server thread/INFO]: Serpainer died",
  ];
  for (const f of fakes) assert.equal(parseLine(line(f), players), null, f);
  // /me con el propio nick de la víctima
  assert.equal(parseLine(line("* Serpainer was slain by Zombie"), players), null);
  // Hilo que no es el del servidor
  assert.equal(parseLine(line("Serpainer died", "Async Chat Thread - #1"), players), null);
  // Jugador desconocido (no está en la whitelist)
  assert.equal(parseLine(line("Intruso was slain by Zombie"), players), null);
  // Aldeanos y mascotas con nombre
  assert.equal(parseLine(line("Villager Villager['Serpainer'/12, l='ServerLevel[world]', x=1.0, y=2.0, z=3.0] died, message: 'Serpainer was slain by Zombie'"), players), null);
  assert.equal(parseLine(line("Named entity Wolf['Serpainer'/99] died: Serpainer was slain by Zombie"), players), null);
});

test("entradas, salidas, UUID y logros", () => {
  assert.deepEqual(parseLine(line("El_William_12 joined the game"), players), { kind: "join", time: "21:04:11", name: "El_William_12" });
  assert.deepEqual(parseLine(line("El_William_12 left the game"), players), { kind: "leave", time: "21:04:11", name: "El_William_12" });
  assert.deepEqual(
    parseLine(line("UUID of player Kraviz is 886581f9-def1-46e4-a734-7e34cb13426f", "User Authenticator #3"), players),
    { kind: "uuid", name: "Kraviz", uuid: "886581f9-def1-46e4-a734-7e34cb13426f" },
  );
  assert.deepEqual(parseLine(line("Kraviz has made the advancement [Stone Age]"), players), {
    kind: "advancement", time: "21:04:11", name: "Kraviz", advKind: "task", title: "Stone Age",
  });
  assert.deepEqual(parseLine(line("Kraviz has completed the challenge [Return to Sender]"), players), {
    kind: "advancement", time: "21:04:11", name: "Kraviz", advKind: "challenge", title: "Return to Sender",
  });
  assert.equal(parseLine(line("<Kraviz> Kraviz has made the advancement [Stone Age]"), players), null);
  assert.equal(parseLine(line("Kraviz lost connection: Disconnected"), players), null);
  assert.equal(parseLine("basura sin formato", players), null);
});

test("formato real de 26.3: «System chat:» y nombres adornados con el equipo", () => {
  const known = new Set(["avrilitus", "El_William_12", "Sogeeking007"]);
  const L = (msg: string) => parseLine(`[13:16:36] [Server thread/INFO]: ${msg}`, known);
  assert.deepEqual(L("System chat: [Miembro] avrilitus  🏅🏅     joined the game"), { kind: "join", time: "13:16:36", name: "avrilitus" });
  assert.equal(L("System chat: [Administrador] El_William_12  🏅🏅 ✦     left the game")?.kind, "leave");
  assert.equal(L("System chat: avrilitus joined the game")?.kind, "join");
  const d = L("System chat: [Miembro] Sogeeking007  🏅🏅     was slain by Enderman");
  assert.equal(d?.kind, "death");
  assert.equal(d?.kind === "death" && d.deathKey, "death.attack.mob");
  const pvp = L("System chat: [Miembro] avrilitus  🏅🏅     was slain by [Administrador] El_William_12  🏅🏅");
  assert.equal(pvp?.kind === "death" && pvp.killer, "El_William_12");
  assert.equal(pvp?.kind === "death" && pvp.deathKey, "death.attack.player");
  const a = L("System chat: [Miembro] avrilitus  🏅🏅     has made the advancement [Stone Age]");
  assert.equal(a?.kind === "advancement" && a.title, "Stone Age");
  // Respuestas de comandos y chat: nada
  assert.equal(L("System chat: [[Miembro] avrilitus  🏅🏅    : Triggered [pd_day]]"), null);
  assert.equal(L("[Not Secure] <avrilitus> System chat: Sogeeking007 was slain by Enderman"), null);
  assert.equal(L("<avrilitus> System chat: Sogeeking007 fell from a high place"), null);
  assert.equal(L("Player avrilitus standing on air - force-sending blocks below"), null);
  assert.equal(undecorate("[Miembro] avrilitus  🏅🏅     was slain by Zombie", known), "avrilitus was slain by Zombie");
});
