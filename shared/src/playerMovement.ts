import { PLAYER_RADIUS, WORLD } from "./protocol";
import { ARENA, CAMP, LAIRS, OUTSKIRTS, SCENE_SCALE, type LocalCircle, type SceneItem } from "./scenery";

export interface Position { x: number; y: number }
interface Circle extends Position { radius: number }

const obstacles: Circle[] = [];
function addCircle(x: number, z: number, radius: number) {
  obstacles.push({ x: x / SCENE_SCALE, y: z / SCENE_SCALE, radius: radius / SCENE_SCALE });
}

function addBase(item: SceneItem, base: readonly LocalCircle[]) {
  const cos = Math.cos(item.rot);
  const sin = Math.sin(item.rot);
  for (const [x, z, radius] of base) {
    addCircle(item.x + (x * cos + z * sin) * item.scale, item.z + (z * cos - x * sin) * item.scale, radius * item.scale);
  }
}

// Círculos sobrepostos acompanham o comprimento do tronco/pilar, deixando os lados transitáveis.
function addBeam(x: number, z: number, rot: number, length: number, radius: number) {
  const count = Math.ceil(length / radius);
  for (let i = 0; i < count; i++) {
    const along = radius + (i / (count - 1)) * (length - 2 * radius);
    addCircle(x + along * Math.cos(rot), z - along * Math.sin(rot), radius);
  }
}

for (const batch of [...OUTSKIRTS.border, ...ARENA.rocks, ...CAMP.solids, ...LAIRS.solids]) {
  for (const item of batch.items) addBase(item, batch.base);
}
for (const ruin of ARENA.ruins) {
  const cos = Math.cos(ruin.rot);
  const sin = Math.sin(ruin.rot);
  for (const p of ruin.pillars) {
    const x = ruin.x + p.x * cos + p.z * sin;
    const z = ruin.z + p.z * cos - p.x * sin;
    if (p.fallen) addBeam(x, z, ruin.rot + p.rot + Math.PI, p.height, 0.55);
    else addCircle(x, z, 0.60);
  }
}
for (const [x, z, scale] of ARENA.trees) addCircle(x, z, 0.38 * scale);
for (const log of ARENA.logs) {
  addBeam(log.x - Math.cos(log.rot) * log.length / 2, log.z + Math.sin(log.rot) * log.length / 2, log.rot, log.length, 0.38);
}
for (const [x, z] of ARENA.fires) {
  addCircle(x, z, 1);
  addBeam(x - 1.1, z + 2.2, 0, 2.2, 0.3);
}

const EPSILON = 1e-6;
const MIN = PLAYER_RADIUS;
const MAX_X = WORLD.width - PLAYER_RADIUS;
const MAX_Y = WORLD.height - PLAYER_RADIUS;
const clamp = (value: number, max: number) => Math.max(MIN, Math.min(max, value));

export function isPlayerPositionClear({ x, y }: Position) {
  return x >= MIN && x <= MAX_X && y >= MIN && y <= MAX_Y &&
    !obstacles.some((o) => Math.hypot(x - o.x, y - o.y) < o.radius + PLAYER_RADIUS);
}

/** Move em pixels, varrendo o círculo do herói e projetando o restante do passo na tangente. */
export function movePlayer(position: Position, dx: number, dy: number) {
  let x = clamp(position.x, MAX_X);
  let y = clamp(position.y, MAX_Y);
  const reach = Math.hypot(dx, dy);
  if (reach > EPSILON) {
    const nearby = obstacles.filter((o) =>
      Math.abs(x - o.x) <= reach + o.radius + PLAYER_RADIUS &&
      Math.abs(y - o.y) <= reach + o.radius + PLAYER_RADIUS,
    );
    // Contatos consecutivos aparecem em cantos e entre pedras sobrepostas.
    for (let i = 0; i < 4; i++) {
      const speed2 = dx * dx + dy * dy;
      if (speed2 < EPSILON * EPSILON) break;
      let t = 1;
      let nx = 0;
      let ny = 0;
      const tx = dx === 0 ? Infinity : ((dx > 0 ? MAX_X : MIN) - x) / dx;
      const ty = dy === 0 ? Infinity : ((dy > 0 ? MAX_Y : MIN) - y) / dy;
      if (tx < t) { t = tx; nx = -Math.sign(dx); }
      if (ty < t) { t = ty; nx = 0; ny = -Math.sign(dy); }

      for (const o of nearby) {
        const ox = x - o.x;
        const oy = y - o.y;
        const approach = ox * dx + oy * dy;
        // Snapshots arredondados podem começar levemente dentro da base. Permite sair de lá.
        if (approach >= -EPSILON) continue;
        const radius = o.radius + PLAYER_RADIUS;
        const gap = Math.max(0, ox * ox + oy * oy - radius * radius);
        const discriminant = approach * approach - speed2 * gap;
        if (discriminant <= 0) continue;
        const hit = gap / (-approach + Math.sqrt(discriminant));
        if (hit >= t) continue;
        t = hit;
        const hx = ox + dx * hit;
        const hy = oy + dy * hit;
        const length = Math.hypot(hx, hy);
        nx = hx / length;
        ny = hy / length;
      }

      x = clamp(x + dx * t, MAX_X);
      y = clamp(y + dy * t, MAX_Y);
      if (t === 1) break;
      const inward = Math.min(0, dx * nx + dy * ny);
      dx = (dx - inward * nx) * (1 - t);
      dy = (dy - inward * ny) * (1 - t);
    }
  }
  position.x = x;
  position.y = y;
}
