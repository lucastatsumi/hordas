// Dono: Amigo A (rede)
import { createServer } from "node:http";
import { Server } from "socket.io";
import { isHeroId, type ClientToServer, type ServerToClient } from "../../shared/src/protocol";
import { Room } from "./room";

const PORT = Number(process.env.PORT ?? 3001);

const http = createServer((_req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
  res.end("Servidor do Hordas Online rodando");
});

const io = new Server<ClientToServer, ServerToClient>(http, {
  cors: { origin: "*" },
});

// Por enquanto existe uma sala só. Salas com código = tarefa no TASKS.md.
const room = new Room(io);

io.on("connection", (socket) => {
  socket.on("join", (name, hero) => {
    const safeName = String(name ?? "").trim().slice(0, 16) || "Jogador";
    room.addPlayer(socket.id, safeName, isHeroId(hero) ? hero : undefined);
    socket.emit("welcome", socket.id);
    console.log(`+ ${safeName} entrou (${socket.id})`);
  });

  socket.on("input", (input) => room.setInput(socket.id, input));
  socket.on("equip", (itemId, slot) => room.equip(socket.id, itemId, slot));
  socket.on("unequip", (slot) => room.unequip(socket.id, slot));
  socket.on("discard", (itemId) => room.discard(socket.id, itemId));

  socket.on("disconnect", () => {
    room.removePlayer(socket.id);
    console.log(`- ${socket.id} saiu`);
  });
});

http.listen(PORT, () => {
  console.log(`Servidor ouvindo em http://localhost:${PORT}`);
});
