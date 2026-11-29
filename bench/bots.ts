// Ferramentas de medição (não fazem parte do jogo). Ver TASKS.md (Lag / ping alto).
// 3+ clientes de teste: conectam, andam e conferem o delta
import { io } from "socket.io-client";
const URL = process.argv[2] ?? "http://localhost:3177";
const N = Number(process.argv[3] ?? 3);
const SECS = Number(process.argv[4] ?? 15);
for (let b = 0; b < N; b++) {
  const s = io(URL, { transports: ["websocket"] });
  const lists: Record<string, Map<any, any>> = {};
  let bytes = 0, msgs = 0, misses = 0, maxAge = 0, sumAge = 0, offs = 0, gaps: number[] = [], last = 0, me: any;
  s.on("connect", () => {
    s.emit("join", "bot" + b, ["cavaleiro", "maga", "ladina"][b % 3]);
    const t0 = Date.now();
    s.emit("latency", t0, (st: number) => { const rtt = Date.now() - t0; offs = st - (t0 + rtt / 2); });
  });
  s.on("snapshot", (data: string) => {
    const now = Date.now();
    if (last) gaps.push(now - last); last = now;
    bytes += data.length; msgs++;
    const w = JSON.parse(data);
    const age = now + offs - w.st; sumAge += age; maxAge = Math.max(maxAge, age);
    if (w.full) for (const m of Object.values(lists)) m.clear();
    for (const [k, d] of Object.entries<any>(w.L)) {
      const m = (lists[k] ??= new Map());
      for (const id of d.r ?? []) m.delete(id);
      for (const it of d.u ?? []) m.set(it.id, it);
      const mv = d.m ?? [];
      for (let i = 0; i < mv.length; i += 3) { const it = m.get(mv[i]); if (!it) misses++; else m.set(it.id, { ...it, x: mv[i + 1], y: mv[i + 2] }); }
    }
    me = w.p.find((p: any) => p.id === s.id);
  });
  let t = 0;
  const iv = setInterval(() => { t++; const a = t / 10 + b; s.emit("input", { up: Math.sin(a) > 0, down: Math.sin(a) < -0.3, left: Math.cos(a) > 0.3, right: Math.cos(a) < -0.3, jump: false, dash: false, ult: false, yaw: 0, q: t % 30 === 0 }); }, 100);
  setTimeout(() => {
    clearInterval(iv);
    gaps.sort((x, y) => x - y);
    console.log(`bot${b}: ${msgs} msgs, média ${(bytes / msgs / 1024).toFixed(2)} KB, ${(bytes / SECS / 1024).toFixed(1)} KB/s, monstros conhecidos ${lists.e?.size ?? 0}, misses ${misses}, idade média ${(sumAge / msgs).toFixed(0)} ms (máx ${maxAge}), intervalo p50 ${gaps[gaps.length >> 1]} p99 ${gaps[Math.floor(gaps.length * 0.99)]} ms, eu em ${me?.x},${me?.y} bag=${Array.isArray(me?.bag)}`);
    s.close();
  }, SECS * 1000);
}
