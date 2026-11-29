// Dono: Amigo A (rede)
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Server } from "socket.io";
import { isHeroId, type ClientToServer, type ServerToClient } from "../../shared/src/protocol";
import { Room } from "./room";
import { Store } from "./accounts";

const PORT = Number(process.env.PORT ?? 3001);

// Em produção (Render) o servidor também entrega o jogo já compilado (client/dist, gerado por `npm run build`).
const DIST = resolve(fileURLToPath(new URL(".", import.meta.url)), "../../client/dist");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json",
  ".glb": "model/gltf-binary",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".md": "text/plain; charset=utf-8",
};

// HTML e version.json nunca podem ficar em cache (nem no navegador, nem em proxy/CDN na frente do Pi):
// é por eles que a aba descobre que saiu uma versão nova.
const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
  "CDN-Cache-Control": "no-store",
  "Surrogate-Control": "no-store",
  Pragma: "no-cache",
  Expires: "0",
};

const http = createServer((req, res) => {
  // diagnóstico de rede/desempenho (números do último minuto; ver room.ts)
  if (req.url?.split("?", 1)[0] === "/stats") {
    res.writeHead(200, { "Content-Type": TYPES[".json"], "Cache-Control": "no-store" });
    // transporte de cada conexão: "polling" aqui = proxy/túnel sem WebSocket (bem mais lento)
    const transports: Record<string, number> = {};
    for (const s of io.sockets.sockets.values()) {
      const t = s.conn.transport.name;
      transports[t] = (transports[t] ?? 0) + 1;
    }
    res.end(JSON.stringify({ sockets: io.engine.clientsCount, transports, uptimeS: Math.round(process.uptime()), saveOk: store.ok, ...room.lastStats }));
    return;
  }
  if (req.url?.split("?", 1)[0] === "/version.json") {
    for (const [name, value] of Object.entries(NO_STORE)) res.setHeader(name, value);
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405, { Allow: "GET, HEAD" }).end();
      return;
    }
    try {
      const version = readFileSync(join(DIST, "version.json"));
      res.writeHead(200, { "Content-Type": TYPES[".json"] });
      res.end(version);
    } catch {
      res.writeHead(404).end();
    }
    return;
  }

  if (!existsSync(DIST)) {
    res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Servidor do Hordas Online rodando (cliente não compilado: rode npm run build)");
    return;
  }
  const path = decodeURIComponent((req.url ?? "/").split("?")[0]);
  let file = normalize(join(DIST, path));
  if (!file.startsWith(DIST)) {
    res.writeHead(403).end();
    return;
  }
  if (!existsSync(file) || statSync(file).isDirectory()) file = join(DIST, "index.html");
  const ext = extname(file);
  const hashed = file.startsWith(join(DIST, "assets"));
  res.writeHead(200, {
    "Content-Type": TYPES[ext] ?? "application/octet-stream",
    // HTML: nunca em cache. assets/ tem hash no nome (muda a cada build): cache longo.
    // Modelos são pedidos com ?v=<versão> (render/assets.ts), então a versão nova pega o arquivo novo.
    ...(ext === ".html"
      ? NO_STORE
      : { "Cache-Control": hashed ? "public, max-age=31536000, immutable" : "public, max-age=86400" }),
  });
  res.end(readFileSync(file));
});

const io = new Server<ClientToServer, ServerToClient>(http, {
  cors: { origin: "*" },
  // comprime as mensagens de 1 KB ou mais (snapshot completo e deltas com muita coisa perto)
  perMessageDeflate: { threshold: 1024 },
});

// Por enquanto existe uma sala só. Salas com código = tarefa no TASKS.md.
const store = new Store();
const room = new Room(io, store);

// o systemd manda SIGTERM no reinício do deploy: salva antes de sair
for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => {
    room.save();
    process.exit(0);
  });
}

io.on("connection", (socket) => {
  let joining = false;
  socket.on("join", async (name, hero, password) => {
    if (joining || room.has(socket.id)) return;
    joining = true;
    try {
      const safeName = String(name ?? "").trim().slice(0, 16);
      const result = await store.login(safeName, typeof password === "string" ? password : "");
      if (!socket.connected) return; // desistiu enquanto a senha era conferida
      if ("error" in result) {
        socket.emit("joinError", result.error);
        return;
      }
      room.addPlayer(socket.id, result.key, isHeroId(hero) ? hero : undefined);
      socket.emit("welcome", socket.id);
      console.log(`+ ${safeName} entrou (${socket.id})`);
    } catch (err) {
      console.error("[contas] erro ao entrar:", err);
      socket.emit("joinError", "Erro no servidor. Tente de novo.");
    } finally {
      joining = false;
    }
  });

  socket.on("input", (input) => room.setInput(socket.id, input));
  socket.on("equip", (itemId, slot) => room.equip(socket.id, itemId, slot));
  socket.on("unequip", (slot) => room.unequip(socket.id, slot));
  socket.on("discard", (itemId) => room.discard(socket.id, itemId));
  socket.on("shop", (ack) => room.shop(socket.id, ack));
  socket.on("buy", (itemId, ack) => room.buy(socket.id, itemId, ack));
  socket.on("sell", (itemId) => room.sell(socket.id, itemId));
  socket.on("upgrade", (itemId) => room.upgrade(socket.id, itemId));
  socket.on("attribute", (key) => room.attribute(socket.id, key));
  socket.on("attributeReset", () => room.attributeReset(socket.id));
  socket.on("sellMany", (itemIds) => room.sellMany(socket.id, itemIds));
  socket.on("market", (ack) => room.market(socket.id, ack));
  socket.on("marketList", (itemId, price, ack) => room.marketList(socket.id, itemId, price, ack));
  socket.on("marketBuy", (listingId, ack) => room.marketBuy(socket.id, listingId, ack));
  socket.on("marketCancel", (listingId, ack) => room.marketCancel(socket.id, listingId, ack));
  // medidor de ping: responde na hora (o cliente mede o tempo de ida e volta)
  socket.on("latency", (_clientTime, ack) => {
    if (typeof ack === "function") ack(Date.now());
  });

  socket.on("disconnect", () => {
    room.removePlayer(socket.id);
    console.log(`- ${socket.id} saiu`);
  });
});

http.listen(PORT, () => {
  console.log(`Servidor ouvindo em http://localhost:${PORT}`);
});
