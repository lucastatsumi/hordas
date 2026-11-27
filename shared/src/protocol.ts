// =====================================================================
// CONTRATO entre servidor e cliente.
// Mudou algo aqui? Combine com os 3 antes (dono: Amigo A arbitra).
// Todo campo novo deve ser opcional ou ser adicionado no servidor E no cliente no mesmo PR.
// =====================================================================

export const TICK_RATE = 20; // snapshots por segundo enviados pelo servidor
export const WORLD = { width: 3000, height: 3000 };
export const PLAYER_RADIUS = 16;

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}

export interface PlayerState {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
}

export interface EnemyState {
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  radius: number;
}

export interface ProjectileState {
  id: number;
  x: number;
  y: number;
}

export interface GemState {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface Snapshot {
  elapsed: number; // segundos desde o começo da rodada
  players: PlayerState[];
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  gems: GemState[];
}

// Eventos que o CLIENTE manda para o SERVIDOR
export interface ClientToServer {
  join: (name: string) => void;
  input: (input: InputState) => void;
}

// Eventos que o SERVIDOR manda para o CLIENTE
export interface ServerToClient {
  welcome: (playerId: string) => void;
  snapshot: (snapshot: Snapshot) => void;
}
