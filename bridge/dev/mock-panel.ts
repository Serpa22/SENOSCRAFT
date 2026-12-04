// Panel de mentira para pruebas: imita lo justo de la API de cliente de Pterodactyl y su websocket de consola.
import http from "node:http";
import { WebSocketServer, type WebSocket as Socket } from "ws";

export type MockPanel = {
  url: string;
  /** Escribe una línea en la consola, como haría el servidor. */
  emit(text: string): void;
  commands: string[];
  ingested: any[];
  files: Map<string, Buffer>;
  dropClients(): void;
  close(): Promise<void>;
};

export async function startMockPanel(opts: { key: string; server: string; tzOffsetMin?: number }): Promise<MockPanel> {
  const files = new Map<string, Buffer>();
  const commands: string[] = [];
  const ingested: any[] = [];
  const clients = new Set<Socket>();
  let url = "";

  const stamp = () => {
    const d = new Date(Date.now() + (opts.tzOffsetMin ?? 0) * 60000);
    return `[${d.toISOString().slice(11, 19)}] [Server thread/INFO]: `;
  };
  const emit = (text: string) => {
    const line = stamp() + text;
    files.set("/logs/latest.log", Buffer.concat([files.get("/logs/latest.log") ?? Buffer.alloc(0), Buffer.from(line + "\n")]));
    for (const c of clients) c.send(JSON.stringify({ event: "console output", args: [`\u001b[0m${line}\u001b[m`] }));
  };

  const server = http.createServer((req, res) => {
    const u = new URL(req.url!, url);
    const json = (code: number, body: unknown) => { res.writeHead(code, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    if (u.pathname === "/ingest" && req.method === "POST") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => { ingested.push(...JSON.parse(body).batch ?? JSON.parse(body)); json(200, { ok: true }); });
      return;
    }
    if (u.pathname === "/download/file" && u.searchParams.get("token") === "t") {
      const f = files.get(u.searchParams.get("file")!);
      if (!f) return json(404, {});
      res.writeHead(200, { "content-type": "application/octet-stream" }); res.end(f); return;
    }
    if (req.headers.authorization !== `Bearer ${opts.key}`) return json(401, { errors: [] });
    const base = `/api/client/servers/${opts.server}`;
    if (u.pathname === `${base}/websocket`) return json(200, { data: { token: "tok", socket: url.replace("http", "ws") + "/ws" } });
    if (u.pathname === `${base}/files/list`) {
      const dir = (u.searchParams.get("directory") ?? "/").replace(/\/+$/, "");
      const data = [...files.entries()].filter(([p]) => p.slice(0, p.lastIndexOf("/")) === dir)
        .map(([p, b]) => ({ attributes: { name: p.slice(p.lastIndexOf("/") + 1), size: b.length, is_file: true, modified_at: new Date().toISOString() } }));
      return json(200, { data });
    }
    if (u.pathname === `${base}/files/contents`) {
      const f = files.get(u.searchParams.get("file")!);
      if (!f) return json(404, {});
      // Como el panel real: el editor no abre archivos grandes
      if (f.length > 200_000) return json(400, { errors: [{ code: "FileSizeTooLargeException" }] });
      res.writeHead(200, { "content-type": "text/plain" }); res.end(f); return;
    }
    if (u.pathname === `${base}/files/download`) {
      return json(200, { attributes: { url: `${url}/download/file?token=t&file=${encodeURIComponent(u.searchParams.get("file")!)}` } });
    }
    json(404, {});
  });

  const wss = new WebSocketServer({ noServer: true });
  server.on("upgrade", (req, socket, head) => {
    // Como el panel real: solo se admite el origen del propio panel.
    if (req.headers.origin !== url) { socket.destroy(); return; }
    wss.handleUpgrade(req, socket, head, (ws) => {
      let authed = false;
      ws.on("message", (raw) => {
        const msg = JSON.parse(String(raw));
        if (msg.event === "auth" && msg.args[0] === "tok") {
          authed = true; clients.add(ws);
          ws.send(JSON.stringify({ event: "auth success" }));
          ws.send(JSON.stringify({ event: "status", args: ["running"] }));
        } else if (msg.event === "send command" && authed) {
          const cmd: string = msg.args[0];
          commands.push(cmd);
          if (cmd === "list") emit("There are 2 of a max of 15 players online: alfa, bravo");
          const m = /^data get entity (\w+) (\w+)$/.exec(cmd);
          if (m?.[2] === "Dimension") emit(`${m[1]} has the following entity data: "minecraft:the_nether"`);
          if (m?.[2] === "LastDeathLocation") emit(`${m[1]} has the following entity data: {pos: [I; 10, 64, -3], dimension: "minecraft:overworld"}`);
        }
      });
      ws.on("close", () => clients.delete(ws));
    });
  });

  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(server.address() as any).port}`;
  return {
    url, emit, commands, ingested, files,
    dropClients: () => clients.forEach((c) => c.terminate()),
    close: () => new Promise((r) => { wss.close(); clients.forEach((c) => c.terminate()); server.close(() => r()); }),
  };
}
