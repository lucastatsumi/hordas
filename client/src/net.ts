// Dono: Amigo A (rede)
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, ServerToClient } from "../../shared/src/protocol";

export type GameSocket = Socket<ServerToClient, ClientToServer>;

// Em produção, defina VITE_SERVER_URL (ex.: https://hordas-server.onrender.com)
const SERVER_URL: string = import.meta.env.VITE_SERVER_URL ?? `http://${location.hostname}:3001`;

export function connect(): GameSocket {
  return io(SERVER_URL);
}

export function getPlayerName(): string {
  const fromUrl = new URLSearchParams(location.search).get("nome");
  if (fromUrl) return fromUrl;
  try {
    const saved = localStorage.getItem("nome");
    if (saved) return saved;
  } catch {
    // localStorage pode estar bloqueado; segue com nome aleatório
  }
  return `Jogador${Math.floor(Math.random() * 1000)}`;
}
