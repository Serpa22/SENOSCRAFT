// Mapa a mano:
//   npm run render                      → pinta y sube el mapa de hoy (usa la configuración del puente: ../bridge/.env)
//   npm run render -- --out mapa.png    → solo lo guarda en un archivo, sin subir nada
import fs from "node:fs";
import path from "node:path";
import { LocalFiles, SftpFiles } from "../../bridge/src/files.ts";
import { PteroApi, PteroFiles } from "../../bridge/src/ptero.ts";
import { dateInTz, loadEnv, log, readConfig } from "../../bridge/src/util.ts";
import { renderDaily, uploadSnapshot } from "./daily.ts";

const bridgeDir = path.resolve(import.meta.dirname, "../../bridge");
loadEnv(path.join(bridgeDir, ".env"));
const cfg = readConfig();
const out = process.argv.includes("--out") ? process.argv[process.argv.indexOf("--out") + 1] : null;
const files = cfg.files.mode === "panel" && cfg.panel
  ? new PteroFiles(new PteroApi(cfg.panel), cfg.files.root)
  : cfg.files.mode === "sftp"
  ? new SftpFiles({ host: cfg.files.sftpHost, port: cfg.files.sftpPort, username: cfg.files.sftpUser, password: cfg.files.sftpPassword }, cfg.files.root)
  : new LocalFiles(cfg.files.root);

const snap = await renderDaily(files, { worldDir: cfg.worldDir, stateDir: path.resolve(bridgeDir, cfg.stateDir), log });
if (!snap) {
  log("error", "No he encontrado regiones del mundo que pintar.");
  process.exit(1);
}
log("info", `Mapa: ${snap.width}×${snap.height} px, ${snap.regions} regiones, ${snap.scale} bloques por píxel, ${Math.round(snap.png.length / 1024)} KB, ${snap.tiles.length} teselas por subir`);
if (out) {
  fs.writeFileSync(out, snap.png);
  log("info", `Guardado en ${out} (no se ha subido nada).`);
} else {
  const tz = cfg.serverTz === "auto" ? "UTC" : cfg.serverTz;
  await uploadSnapshot(cfg.mapUrl, cfg.ingestSecret, snap, dateInTz(new Date(), tz), "overworld", log);
  log("info", "Mapa subido. La web lo publicará cuando pase el retraso configurado.");
}
await files.close();
