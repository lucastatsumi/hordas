// Ferramentas de medição (não fazem parte do jogo). Ver TASKS.md (Lag / ping alto).
// Mede o tempo do tick e o tamanho do snapshot (sem rede).
import { createWorld, toSnapshot } from "../server/src/game/world";
import { createPlayer, updatePlayers } from "../server/src/game/players";
import { updateEnemies, updateEnemyShots, updateSpawns } from "../server/src/game/enemies";
import { updateProjectiles, updateSpells } from "../server/src/game/spells";
import { updatePickups } from "../server/src/game/progression";
import { updateChests } from "../server/src/game/chests";
import { HEROES } from "../shared/src/protocol";
import { ClientView, TickPayload } from "../server/src/sync";
import { deflateRawSync } from "node:zlib";
const views = new Map<string, ClientView>();
let wireBytes = 0, wireMsgs = 0, wireMax = 0, encMs = 0, defl = 0;

const N = Number(process.argv[2] ?? 4);
const w = createWorld();
for (let i = 0; i < N; i++) {
  const p = createPlayer("p" + i, "Jog" + i, HEROES[i % 5].id);
  w.players.set(p.id, p);
}
const dt = 0.05;
const times: number[] = [];
const snapTimes: number[] = [];
let bytes = 0, maxBytes = 0;
for (let t = 0; t < 1200; t++) {
  let k = 0;
  for (const p of w.players.values()) {
    const a = t * 0.01 + k++;
    p.input = { up: Math.sin(a) > 0, down: Math.sin(a) < -0.5, left: Math.cos(a) > 0.3, right: Math.cos(a) < -0.3, jump: false, dash: false, ult: false, q: t % 40 === 0, e: t % 60 === 0 } as any;
    if (t % 40 === 0) p.qPress = true;
  }
  const t0 = performance.now();
  w.elapsed += dt;
  updatePlayers(w, dt); updateSpawns(w, dt); updateEnemies(w, dt); updateEnemyShots(w, dt);
  updateSpells(w, dt); updateProjectiles(w, dt); updatePickups(w, dt); updateChests(w);
  const t1 = performance.now();
  const snap0 = toSnapshot(w);
  const s = JSON.stringify(snap0);
  const t2 = performance.now();
  const pay = new TickPayload(snap0, t);
  for (const id of w.players.keys()) {
    const v = views.get(id) ?? views.set(id, new ClientView()).get(id)!;
    const m = pay.encodeFor(id, v);
    if (t > 0) { wireBytes += m.length; wireMsgs++; wireMax = Math.max(wireMax, m.length); if (t % 20 === 0) defl += deflateRawSync(m).length * 20; }
  }
  encMs += performance.now() - t2;
  w.fx = []; w.notices = [];
  times.push(t1 - t0); snapTimes.push(t2 - t1);
  bytes += s.length; maxBytes = Math.max(maxBytes, s.length);
}
const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
const p99 = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length * 0.99)];
console.log(`jogadores=${N} inimigos=${w.enemies.length}`);
console.log(`tick sim: média ${avg(times).toFixed(3)} ms, p99 ${p99(times).toFixed(3)} ms`);
console.log(`snapshot (montar+JSON): média ${avg(snapTimes).toFixed(3)} ms`);
console.log(`snapshot: média ${(bytes / times.length / 1024).toFixed(1)} KB, máx ${(maxBytes / 1024).toFixed(1)} KB`);
console.log(`banda por cliente @20Hz: ${(bytes / times.length * 20 / 1024).toFixed(0)} KB/s; total p/ ${N} clientes: ${(bytes / times.length * 20 * N / 1024).toFixed(0)} KB/s`);
console.log(`NOVO: msg média ${(wireBytes / wireMsgs / 1024).toFixed(2)} KB, máx ${(wireMax / 1024).toFixed(1)} KB, por cliente @20Hz ${(wireBytes / wireMsgs * 20 / 1024).toFixed(1)} KB/s (deflate ~${(defl / wireMsgs * 20 / 1024).toFixed(1)} KB/s), encode+toSnapshot ${(encMs / times.length).toFixed(3)} ms/tick`);
const snap = toSnapshot(w) as any;
for (const k of Object.keys(snap)) console.log(k.padEnd(12), JSON.stringify(snap[k]).length);
console.log("1 player:", JSON.stringify(snap.players[0]).length, "stats+spells+equip+bag:", JSON.stringify([snap.players[0].stats, snap.players[0].equipment, snap.players[0].bag]).length);
