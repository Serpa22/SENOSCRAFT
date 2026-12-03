import assert from "node:assert/strict";
import { test } from "node:test";
import { startMockPanel } from "../dev/mock-panel.ts";
import { expectFor, PteroApi, PteroConsole, PteroFiles } from "../src/ptero.ts";
import { parseDimension, parseList } from "../src/rcon.ts";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function until(fn: () => boolean, ms = 4000) {
  const t0 = Date.now();
  while (!fn()) { if (Date.now() - t0 > ms) throw new Error("tiempo agotado"); await sleep(20); }
}

test("consola del panel: líneas en vivo, consultas y reconexión", async () => {
  const panel = await startMockPanel({ key: "k", server: "abc" });
  const api = new PteroApi({ url: panel.url + "/", server: "abc", key: "k" });
  const lines: string[] = [];
  const con = new PteroConsole(api, (l) => lines.push(l));
  try {
    await con.connect();
    await until(() => con.connected);
    assert.equal(con.status, "running");

    panel.emit("alfa joined the game");
    await until(() => lines.length === 1);
    assert.match(lines[0], /^\[\d\d:\d\d:\d\d\] \[Server thread\/INFO\]: alfa joined the game$/, "sin códigos de color");

    assert.deepEqual(parseList(await con.command("list"))?.names, ["alfa", "bravo"]);
    assert.equal(parseDimension(await con.command("data get entity alfa Dimension")), "nether");
    // Dos consultas a la vez no se cruzan las respuestas
    const [a, b] = await Promise.all([con.command("data get entity alfa Dimension"), con.command("list")]);
    assert.match(a, /^alfa has/); assert.match(b, /^There are/);

    await assert.rejects(con.command("stop"), /no permitido/);
    await assert.rejects(con.command("kill alfa"), /no permitido/);
    await assert.rejects(con.command("data get entity alfa Dimension\nstop"), /no permitido/);
    assert.deepEqual([...new Set(panel.commands)].sort(), ["data get entity alfa Dimension", "list"]);

    panel.dropClients();
    await until(() => !con.connected);
    await until(() => con.connected, 6000);
    panel.emit("alfa left the game");
    await until(() => lines.some((l) => l.endsWith("alfa left the game")));
  } finally {
    con.close();
    await panel.close();
  }
});

test("solo se permiten las consultas de lectura", () => {
  assert.ok(expectFor("list"));
  assert.ok(expectFor("data get entity Steve_01 LastDeathLocation"));
  for (const bad of ["list ", "stop", "op alfa", "data merge entity alfa {}", "data get entity @a Dimension", "data get entity alfa Inventory", "say hola"]) {
    assert.equal(expectFor(bad), null, bad);
  }
});

test("archivos por la API del panel", async () => {
  const panel = await startMockPanel({ key: "k", server: "abc" });
  try {
    panel.files.set("/whitelist.json", Buffer.from("[]"));
    panel.files.set("/logs/2026-12-01-1.log.gz", Buffer.from([0x1f, 0x8b, 0, 255]));
    panel.files.set("/world/players/stats/x y.json", Buffer.from("{}"));
    const files = new PteroFiles(new PteroApi({ url: panel.url, server: "abc", key: "k" }));
    assert.deepEqual((await files.list("logs")).map((f) => f.name), ["2026-12-01-1.log.gz"]);
    assert.equal((await files.stat("whitelist.json"))?.size, 2);
    assert.equal(await files.stat("nope.json"), null);
    assert.deepEqual([...(await files.read("logs/2026-12-01-1.log.gz"))], [0x1f, 0x8b, 0, 255], "binario intacto");
    assert.equal((await files.read("world/players/stats/x y.json")).toString(), "{}");
    assert.equal((await files.readFrom("whitelist.json", 1)).toString(), "]");
    const wrong = new PteroFiles(new PteroApi({ url: panel.url, server: "abc", key: "mala" }));
    assert.deepEqual(await wrong.list("logs"), []);
  } finally {
    await panel.close();
  }
});
