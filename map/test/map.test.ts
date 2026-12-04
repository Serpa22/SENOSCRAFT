import assert from "node:assert/strict";
import test from "node:test";
import zlib from "node:zlib";
import { mainArea, pickScale } from "../src/daily.ts";
import { LongArray, parseNbt, unpack } from "../src/nbt.ts";
import { colorOf, KIND, tintOf } from "../src/palette.ts";
import { blockName } from "../src/render.ts";
import { encodePng } from "../src/png.ts";

test("NBT: compuesto con texto, entero, lista y array de largos", () => {
  const b: number[] = [10, 0, 0];
  const name = (s: string) => [0, s.length, ...Buffer.from(s)];
  b.push(8, ...name("Status"), 0, 4, ...Buffer.from("full"));
  b.push(3, ...name("yPos"), 0xff, 0xff, 0xff, 0xfc);
  b.push(9, ...name("l"), 8, 0, 0, 0, 2, 0, 1, 97, 0, 1, 98);
  b.push(12, ...name("d"), 0, 0, 0, 1, 0, 0, 0, 2, 0, 0, 0, 3);
  b.push(0);
  const o = parseNbt(Buffer.from(b));
  assert.equal(o.Status, "full");
  assert.equal(o.yPos, -4);
  assert.deepEqual(o.l, ["a", "b"]);
  assert.deepEqual([...(o.d as LongArray).words], [2, 3]);
});

test("valores empaquetados: no cruzan de un entero largo al siguiente", () => {
  // 5 bits → 12 valores por entero largo. Se escriben 30 valores y se leen de vuelta.
  const vals = Array.from({ length: 30 }, (_, i) => (i * 7 + 3) % 32);
  const longs = new BigUint64Array(3);
  vals.forEach((v, i) => { longs[Math.floor(i / 12)] |= BigInt(v) << BigInt((i % 12) * 5); });
  const words = new Uint32Array(6);
  longs.forEach((l, i) => { words[i * 2] = Number(l >> 32n); words[i * 2 + 1] = Number(l & 0xffffffffn); });
  const la = new LongArray(words);
  assert.deepEqual(vals.map((_, i) => unpack(la, 5, i)), vals);
});

test("paleta: colores, tinte por bioma y bloques que no se pintan", () => {
  assert.equal(colorOf("minecraft:grass_block").kind, KIND.grass);
  assert.equal(colorOf("minecraft:water").kind, KIND.water);
  assert.equal(colorOf("minecraft:oak_leaves").kind, KIND.foliage);
  assert.deepEqual([colorOf("minecraft:red_wool").r, colorOf("minecraft:red_wool").kind], [0xa0, KIND.plain]);
  assert.equal(colorOf("minecraft:air").kind, KIND.skip);
  assert.equal(colorOf("minecraft:torch").kind, KIND.skip);
  assert.equal(colorOf("minecraft:oak_fence").kind, KIND.skip);
  assert.notDeepEqual(colorOf("minecraft:oak_planks"), colorOf("minecraft:oak_log"));
  assert.equal(colorOf("minecraft:bloque_que_no_existe").kind, KIND.plain);
  assert.notDeepEqual(tintOf("minecraft:swamp").grass, tintOf("minecraft:plains").grass);
});

test("nombre del bloque en todos los formatos de paleta (26.x incluido)", () => {
  assert.equal(blockName("minecraft:stone"), "minecraft:stone");
  assert.equal(blockName({ Name: "minecraft:dirt" }), "minecraft:dirt");
  assert.equal(blockName({ "": "minecraft:air" }), "minecraft:air");
  assert.equal(blockName({ id: "minecraft:leaf_litter", properties: { facing: "north" } }), "minecraft:leaf_litter");
  assert.equal(blockName(null), "");
});

test("zona principal: las regiones sueltas y lejanas no agrandan el mapa", () => {
  const core: [number, number][] = [];
  for (let x = 0; x < 5; x++) for (let z = 0; z < 4; z++) core.push([x, z]);
  const area = mainArea([...core, [40, 40], [-30, 2], [8, 1], [9, 1], [9, 2], [10, 2]]);
  assert.equal(area.length, 24);
  assert.ok(!area.some(([x]) => x === 40 || x === -30));
});

test("escala: la imagen general nunca pasa de 2048 px de lado", () => {
  assert.equal(pickScale(1024, 1024), 1);
  assert.equal(pickScale(24 * 512, 14 * 512), 6);
  assert.ok((64 * 512) / pickScale(64 * 512, 46 * 512) <= 2048);
});

test("PNG RGBA: cabecera y filas guardadas como diferencia con la de arriba", () => {
  const png = encodePng(1, 2, Uint8Array.from([10, 20, 30, 255, 12, 20, 29, 255]));
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  const idat = png.indexOf("IDAT");
  const len = png.readUInt32BE(idat - 4);
  assert.deepEqual([...zlib.inflateSync(png.subarray(idat + 4, idat + 4 + len))], [0, 10, 20, 30, 255, 2, 2, 0, 255, 0]);
});
