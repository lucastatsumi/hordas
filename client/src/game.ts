// Dono: Amigo C (cliente) — junta rede + 3D + HUD
import * as THREE from "three";
import {
  RARITY_INFO,
  type HeroId,
  type InputState,
  type DropState,
  type ChestState,
  type EnemyShotState,
  type EnemyState,
  type GemState,
  type OrbState,
  type PlayerState,
  type ProjectileState,
  type Snapshot,
  roomIndex,
  MERCHANT,
  MERCHANT_RANGE,
  BLACKSMITH,
  BLACKSMITH_RANGE,
  WORLD,
  heroClass,
} from "../../shared/src/protocol";
import { Shop } from "./ui/shop";
import { Forge } from "./ui/forge";
import { createAnvil } from "./render/anvil";
import type { Login } from "./ui/heroSelect";
import { connect, onSnapshot, trackLatency, type LatencyMeter } from "./net";
import { INTERP_DELAY_MS, Interp, Predictor } from "./interp";
import { Keyboard } from "./input";
import { createStage, H, S, W, type Stage } from "./render/stage";
import {
  createEnemyModel,
  createEnemyShotModel,
  createGemModel,
  createChestModel,
  createItemDropModel,
  createOrbModel,
  createPlayerModel,
  createPotionModel,
  createProjectileModel,
  type Model,
  type PlayerModel,
} from "./render/models";
import { Effects } from "./render/effects";
import { fxQualidade } from "./render/fxPool";
import { FxDemo } from "./render/fxDemo";
import { criarPosProcesso, type PosProcesso } from "./mapa/posProcesso";
import { Hud } from "./ui/hud";
import { Minimap } from "./hud/minimapa";
import { PingDisplay } from "./hud/ping";

const ME_COLOR = 0x4fc3f7;
// efeitos de combate
const HEAVY_RADIUS = 100; // golpe com alcance maior que isso (px) conta como "forte" no visual
const CHARGE_DISTANCE = 240; // px da investida do guerreiro (heroes.ts: INVESTIDA.distance)
const PROJECTILE_TRAIL: Record<string, number> = { fogo: 60, arcano: 45, adaga: 22, flecha: 22 }; // partículas/s
const ALLY_COLORS = [0xff8a65, 0xf06292, 0xffd54f, 0xba68c8, 0x81c784];
const CAMERA_OFFSET = new THREE.Vector3(0, 15, 14); // câmera de cima (modo "topo")

// câmera em 3ª pessoa (modo "costas"): atrás do personagem, gira com o mouse
type CameraMode = "topo" | "costas";
const BACK_DISTANCE = 12; // distância inicial (o scroll muda)
const BACK_ZOOM_MIN = 4;
const BACK_ZOOM_MAX = 24;
const TOP_ZOOM_MIN = 0.5; // câmera de cima: multiplica CAMERA_OFFSET
const TOP_ZOOM_MAX = 1.8;
const ZOOM_SPEED = 0.0012; // por unidade de deltaY do scroll
const ZOOM_SMOOTH = 10; // quanto maior, mais rápido chega no zoom pedido
const BACK_HEIGHT = 1.4; // altura do ponto que a câmera segue (cabeça)
const LOOK_AHEAD = 4; // olha um pouco à frente do personagem
const PITCH_MIN = 0.12;
const PITCH_MAX = 1.1;
const MOUSE_SENS = 0.0025;

function loadCameraMode(): CameraMode {
  try {
    return localStorage.getItem("camera") === "costas" ? "costas" : "topo";
  } catch {
    return "topo";
  }
}

interface Tracked<T, M extends Model = Model> {
  model: M;
  state: T;
  target: THREE.Vector3;
  heading: number;
  faceAngle?: number; // virar para o lado do golpe (heróis)
  faceUntil?: number;
  interp: Interp; // posições recebidas, para desenhar entre dois snapshots (interp.ts)
  fxAcc?: number; // projéteis: partículas do rastro "devendo" (acumula entre quadros)
}

function allyColor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return ALLY_COLORS[Math.abs(h) % ALLY_COLORS.length];
}

function lerpAngle(a: number, b: number, t: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

export class Game {
  private renderer = new THREE.WebGLRenderer({ antialias: true });
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(45, 1, 0.1, 250);
  private stage: Stage;
  private pos: PosProcesso;
  private effects: Effects;
  private hud: Hud;
  private minimap: Minimap;
  private ping: PingDisplay;
  private latency: LatencyMeter;
  private pred = new Predictor(); // predição do meu herói (interp.ts)
  private lastButtons: InputState | null = null;
  private keys = new Keyboard();
  private socket = connect();
  private clock = new THREE.Clock();
  private myId = "";
  private snapshot: Snapshot | null = null;
  private lastInput = "";
  private lastAim = 0;
  private camTarget = new THREE.Vector3(W / 2, 0, H / 2);

  private players = new Map<string, Tracked<PlayerState, PlayerModel>>();
  private enemies = new Map<number, Tracked<EnemyState>>();
  private gems = new Map<number, Tracked<GemState>>();
  private projectiles = new Map<number, Tracked<ProjectileState>>();
  private orbs = new Map<string, Tracked<OrbState>>();
  private drops = new Map<number, Tracked<DropState>>();
  private enemyShots = new Map<number, Tracked<EnemyShotState>>();
  private chests = new Map<number, Tracked<ChestState, ReturnType<typeof createChestModel>>>();
  private shakeAmount = 0;
  private dying: { model: Model; left: number }[] = []; // tocando animação de morte

  private camMode: CameraMode = loadCameraMode();
  private camYaw = 0; // 0 = olhando para "cima" do mapa
  private camPitch = 0.6;
  // zoom progressivo: o scroll muda o "alvo" e a câmera vai suavemente até ele
  private backZoom = BACK_DISTANCE;
  private backZoomTarget = BACK_DISTANCE;
  private topZoom = 1;
  private topZoomTarget = 1;

  constructor(
    container: HTMLElement,
    private login: Login,
  ) {
    const r = this.renderer;
    container.appendChild(r.domElement);
    // luz/cor/sombras/bloom/vinheta e qualidade: client/src/mapa/posProcesso.ts
    this.pos = criarPosProcesso(r, this.scene, this.camera);

    this.stage = createStage(this.scene);
    this.effects = new Effects(this.scene);
    this.hud = new Hud(
      container,
      (button, down) => (this.keys.virtual[button] = down),
      (a) => {
        if (a.kind === "equip") this.socket.emit("equip", a.itemId, a.slot);
        else if (a.kind === "unequip") this.socket.emit("unequip", a.slot);
        else if (a.kind === "sell") this.socket.emit("sell", a.itemId);
        else if (a.kind === "sellMany") this.shop.show(!this.nearMerchant());
        else if (a.kind === "attribute") this.socket.emit("attribute", a.key);
        else if (a.kind === "attributeReset") this.socket.emit("attributeReset");
        else this.socket.emit("discard", a.itemId);
      },
    );
    this.minimap = new Minimap(container, (id) => (id === this.myId ? ME_COLOR : allyColor(id)));
    this.setupMerchant(container);
    this.setupBlacksmith(container);
    // medidor de ping (net.ts mede, hud/ping.ts mostra embaixo do minimapa)
    this.latency = trackLatency(this.socket);
    this.ping = new PingDisplay(container, this.latency);

    const resize = () => {
      this.pos.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      // em tela de celular (em pé) afasta a câmera para ver mais
      this.camera.fov = this.camera.aspect < 1 ? 60 : 45;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
    this.setupCameraControls(r.domElement);
    resize();

    this.socket.on("connect", () => this.socket.emit("join", this.login.name, this.login.hero, this.login.password));
    this.socket.on("joinError", (message) => this.showJoinError(container, message));
    this.socket.on("welcome", (id) => {
      this.myId = id;
      this.lastInput = "";
    });
    // ?fxdemo (só no npm run dev): bonecos de treino + efeitos em ciclo, para ver/printar os efeitos
    const demo = FxDemo.enabled() ? new FxDemo() : null;
    if (demo) (window as unknown as { __game: Game }).__game = this; // só para depurar a vitrine
    onSnapshot(this.socket, (s) => this.applySnapshot(demo ? demo.inject(s, this.myId) : s));

    r.setAnimationLoop(() => this.frame());
  }

  private applySnapshot(s: Snapshot) {
    const prevMe = this.snapshot?.players.find((p) => p.id === this.myId);
    this.snapshot = s;
    this.stage.setRoom(roomIndex(s.phase)); // barato: só atualiza cores e luzes

    this.sync(
      this.players,
      s.players,
      (p) => createPlayerModel(p.id === this.myId ? ME_COLOR : allyColor(p.id), p.name, p.id === this.myId, p.hero),
      (tr, next) => {
        if (next.hp < tr.state.hp - 0.5) tr.model.flash();
        if (next.level > tr.state.level) this.effects.ring(tr.model.root.position, 0x7cf7ff);
      },
    );
    for (const p of s.players) {
      const tr = this.players.get(p.id)!;
      tr.model.setNameplate(p.hp / p.maxHp, p.level);
      tr.model.setAlive(p.alive);
      tr.model.setHeld?.(p.held);
      tr.target.y = p.z * S; // altura do pulo
    }

    const me = s.players.find((p) => p.id === this.myId);
    // predição: compara a posição do servidor com onde eu estava há ~1 ping e corrige a diferença
    if (me) this.pred.reconcile(performance.now(), me.x, me.y, this.latency.avg ?? 100, me.alive && !me.dashing);
    if (prevMe && me) {
      if (me.hp < prevMe.hp - 0.5) {
        this.hud.hurt();
        this.shake(me.hp < prevMe.hp - 8 ? 0.5 : 0.15);
      }
      if (me.level > prevMe.level) this.hud.levelUp(me.level);
    }

    this.sync(
      this.enemies,
      s.enemies,
      (e) => {
        const m = createEnemyModel(e.type, e.radius, e.elite, e.boss);
        m.setHealth?.(e.hp);
        return m;
      },
      (tr, next) => {
        tr.model.setHealth?.(next.hp);
        if (next.hp < tr.state.hp) {
          tr.model.flash();
          this.effects.hit(tr.model.root.position);
          this.effects.damageNumber(tr.model.root.position, tr.state.hp - Math.max(0, next.hp));
        }
        tr.model.setSlowed?.(next.slowed);
      },
      (tr) => {
        if (tr.state.hp > 0) this.effects.damageNumber(tr.model.root.position, tr.state.hp);
        if (tr.state.boss) {
          this.effects.explosion(tr.model.root.position, 6);
          this.effects.burst(tr.model.root.position, tr.model.color, 40, 18);
          this.shake(1.2);
        } else {
          this.effects.burst(tr.model.root.position, tr.model.color, tr.state.elite ? 24 : 12);
        }
      },
    );
    this.sync(this.enemyShots, s.enemyShots, (sh) => createEnemyShotModel(sh.kind), undefined, (tr) =>
      this.effects.burst(tr.model.root.position, tr.model.color, 5, 4),
    );

    this.sync(this.gems, s.gems, () => createGemModel(), undefined, (tr) =>
      this.effects.burst(tr.model.root.position, 0x5ef2e0, 5, 3),
    );
    this.sync(this.projectiles, s.projectiles, (pr) => createProjectileModel(pr.kind), undefined, (tr) =>
      this.effects.projectilePop(tr.state.kind, tr.model.root.position),
    );
    this.sync(this.orbs, s.orbs, () => createOrbModel());
    this.sync(
      this.drops,
      s.drops,
      (d) =>
        d.kind === "pocao"
          ? createPotionModel()
          : createItemDropModel(d.rarity ?? "comum", RARITY_INFO[d.rarity ?? "comum"].color, d.model, d.material),
      undefined,
      (tr) => {
        this.effects.flash(tr.model.root.position, tr.model.color, 4, 0.4, 0.6);
        this.effects.burst(tr.model.root.position, tr.model.color, 10, 5);
      },
    );

    // baús (ficam sempre no mapa; abrem e fecham)
    this.sync(this.chests, s.chests ?? [], (c) => createChestModel(c.tier), undefined);
    for (const c of s.chests ?? []) this.chests.get(c.id)?.model.setOpen(c.open);

    // efeitos de magia
    for (const fx of s.fx) {
      // monstro avisando o golpe / atirando: anima o ataque dele
      if (fx.enemyId !== undefined) this.enemies.get(fx.enemyId)?.model.enemyAttack?.();
      const pos = new THREE.Vector3(fx.x * S, 0, fx.y * S);
      const radius = (fx.radius ?? 60) * S;
      const near = !me || Math.hypot(pos.x - me.x * S, pos.z - me.y * S) < 20;
      // golpe de um herói: anima o modelo e vira ele para o lado do golpe
      if (fx.owner && fx.anim) {
        const hero = this.players.get(fx.owner);
        if (hero) {
          hero.model.attack?.(fx.anim);
          if (fx.angle !== undefined) {
            hero.faceAngle = Math.atan2(Math.cos(fx.angle), Math.sin(fx.angle));
            hero.faceUntil = this.clock.elapsedTime + 0.35;
          }
        }
      }
      switch (fx.kind) {
        case "ouro":
          if (fx.owner === this.myId) this.effects.goldNumber(pos, fx.amount ?? 0); // só vejo o meu
          break;
        case "flechas":
          this.effects.arrowRain(pos, radius);
          break;
        case "golpe": {
          // golpe leve (rápido) x forte: o forte tem arco maior, faíscas, poeira, rachadura e tremida
          const forte = fx.anim === "e" || (fx.radius ?? 0) >= HEAVY_RADIUS;
          this.effects.swing(pos, fx.angle ?? 0, radius * 1.15, forte ? "forte" : "leve");
          if (forte && near) this.shake(0.28);
          break;
        }
        case "giro":
          this.effects.whirlwind(pos, radius);
          if (near) this.shake(0.35);
          break;
        case "investida":
          this.effects.charge(pos, fx.angle ?? 0, CHARGE_DISTANCE * S);
          if (near) this.shake(0.18);
          break;
        case "lancar":
          this.castFx(fx.owner, pos, fx.angle ?? 0, fx.anim);
          break;
        case "rolamento":
          this.effects.smoke(pos, radius);
          break;
        case "linha":
          this.effects.lineWarning(pos, fx.angle ?? 0, (fx.length ?? 200) * S, (fx.radius ?? 20) * S, fx.delay ?? 0.7);
          break;
        case "bau":
          this.effects.chestOpen(pos, radius);
          break;
        case "explosao":
          this.effects.explosion(pos, radius);
          if (near) this.shake(0.3);
          break;
        case "raio":
          this.effects.lightning(pos);
          break;
        case "nova":
          this.effects.nova(pos, radius);
          if (near) this.shake(0.15);
          break;
        case "meteoro":
          this.effects.meteor(pos, radius);
          if (near) this.shake(0.12);
          break;
        case "aviso":
          this.effects.warning(pos, radius, fx.delay ?? 1);
          break;
        case "impacto":
          this.effects.impact(pos, radius);
          if (near) this.shake(0.9);
          break;
        case "dash":
          this.effects.dash(pos);
          break;
        case "ult":
          this.effects.ultCast(pos, radius);
          if (near) this.shake(0.6);
          break;
      }
    }

    // mensagens: as minhas, as gerais ("*") e lendários dos amigos
    for (const n of s.notices) {
      if (n.playerId === this.myId || n.playerId === "*") this.hud.notice(n.text, n.rarity);
      else if (n.rarity === "lendario" || n.rarity === "mitico") {
        const who = s.players.find((p) => p.id === n.playerId)?.name ?? "Alguém";
        this.hud.notice(`${who} achou ${n.text}`, n.rarity);
      }
    }
  }

  // Cria / atualiza / remove modelos para bater com o snapshot.
  // onUpdate recebe o estado ANTERIOR em tr.state e o novo em `next`.
  private sync<K, T extends { id: K; x: number; y: number }, M extends Model>(
    map: Map<K, Tracked<T, M>>,
    items: T[],
    create: (it: T) => M,
    onUpdate?: (tr: Tracked<T, M>, next: T) => void,
    onRemove?: (tr: Tracked<T, M>) => void,
  ) {
    const seen = new Set<K>();
    for (const it of items) {
      seen.add(it.id);
      let tr = map.get(it.id);
      if (!tr) {
        const model = create(it);
        model.root.position.set(it.x * S, 0, it.y * S);
        this.scene.add(model.root);
        tr = { model, state: it, target: new THREE.Vector3(), heading: 0, interp: new Interp() };
        map.set(it.id, tr);
      } else {
        onUpdate?.(tr, it);
      }
      tr.state = it;
      tr.target.set(it.x * S, tr.target.y, it.y * S);
      tr.interp.push(performance.now(), it.x * S, it.y * S);
    }
    for (const [id, tr] of map) {
      if (seen.has(id)) continue;
      onRemove?.(tr);
      map.delete(id);
      const linger = tr.model.die?.() ?? 0;
      if (linger > 0 && this.dying.length < 60) {
        this.dying.push({ model: tr.model, left: linger });
      } else {
        this.scene.remove(tr.model.root);
        tr.model.dispose();
      }
    }
  }

  private frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.sendInput();

    // meu herói anda na hora (predição); os outros são desenhados ~110 ms no passado, entre dois snapshots
    const now = performance.now();
    const meSnap = this.snapshot?.players.find((p) => p.id === this.myId);
    this.pred.step(now, dt, this.lastButtons, meSnap?.stats.moveSpeed ?? 0);
    const renderT = now - INTERP_DELAY_MS;
    const k = 1 - Math.exp(-dt * 14);
    const turn = 1 - Math.exp(-dt * 12);
    const want = { x: 0, z: 0 };
    const maps = [this.players, this.enemies, this.gems, this.projectiles, this.orbs, this.drops, this.enemyShots] as Map<
      unknown,
      Tracked<unknown>
    >[];
    for (const map of maps) {
      for (const [id, tr] of map) {
        const pos = tr.model.root.position;
        let dx: number; // quanto andou neste quadro (velocidade da animação e para onde vira)
        let dz: number;
        if (map === this.players && id === this.myId) {
          if (this.pred.active) {
            want.x = this.pred.x * S;
            want.z = this.pred.y * S;
          } else {
            // dash/investida/morto: segue o servidor (suavizado), sem atraso de interpolação
            want.x = pos.x + (tr.target.x - pos.x) * k;
            want.z = pos.z + (tr.target.z - pos.z) * k;
          }
        } else if (!tr.interp.sample(renderT, want)) {
          want.x = tr.target.x;
          want.z = tr.target.z;
        }
        dx = want.x - pos.x;
        dz = want.z - pos.z;
        pos.x = want.x;
        pos.z = want.z;
        pos.y += (tr.target.y - pos.y) * Math.min(1, k * 1.6);
        const speed = dt > 0 ? Math.hypot(dx, dz) / dt : 0;
        if (tr.faceUntil !== undefined && tr.faceUntil > t) {
          tr.heading = lerpAngle(tr.heading, tr.faceAngle!, 0.45);
          tr.model.root.rotation.y = tr.heading;
        } else if (speed > 0.3) {
          tr.heading = lerpAngle(tr.heading, Math.atan2(dx, dz), turn);
          tr.model.root.rotation.y = tr.heading;
        }
        tr.model.animate(t, dt, speed);
      }
    }

    const me = this.players.get(this.myId);
    if (me) {
      const p = me.model.root.position;
      this.camTarget.lerp(new THREE.Vector3(p.x, 0, p.z), 1 - Math.exp(-dt * 8)); // câmera não pula junto
    }
    const fx = Math.sin(this.camYaw); // "frente" da câmera no chão (x, z)
    const fz = -Math.cos(this.camYaw);
    const zk = 1 - Math.exp(-dt * ZOOM_SMOOTH);
    this.backZoom += (this.backZoomTarget - this.backZoom) * zk;
    this.topZoom += (this.topZoomTarget - this.topZoom) * zk;
    if (this.camMode === "costas") {
      const p = me?.model.root.position;
      const headY = BACK_HEIGHT + (p ? p.y * 0.5 : 0); // acompanha um pouco o pulo
      const flat = Math.cos(this.camPitch) * this.backZoom;
      this.camera.position.set(
        this.camTarget.x - fx * flat,
        headY + Math.sin(this.camPitch) * this.backZoom,
        this.camTarget.z - fz * flat,
      );
      this.camera.lookAt(this.camTarget.x + fx * LOOK_AHEAD, headY, this.camTarget.z + fz * LOOK_AHEAD);
    } else {
      // câmera de cima: mesma altura/distância de sempre, girada pelo yaw em volta do herói
      const back = CAMERA_OFFSET.z * this.topZoom;
      this.camera.position.set(this.camTarget.x - fx * back, CAMERA_OFFSET.y * this.topZoom, this.camTarget.z - fz * back);
      this.camera.lookAt(this.camTarget.x, 0.8, this.camTarget.z);
    }
    if (this.shakeAmount > 0.01) {
      // tremida de câmera
      this.camera.position.x += (Math.random() - 0.5) * this.shakeAmount;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount *= Math.exp(-dt * 9);
    }
    // sombras centradas onde a câmera olha (na 3ª pessoa, um pouco à frente)
    const ahead = this.camMode === "costas" ? 12 : 0;
    this.stage.follow(this.camTarget.x + fx * ahead, this.camTarget.z + fz * ahead);
    this.stage.update(t);

    // monstros morrendo: termina a animação, afunda no chão e some
    this.dying = this.dying.filter((d) => {
      d.left -= dt;
      d.model.animate(t, dt, 0);
      if (d.left < 0.3) d.model.root.position.y -= dt * 2;
      if (d.left > 0) return true;
      this.scene.remove(d.model.root);
      d.model.dispose();
      return false;
    });

    // rastro dos projéteis: partículas do pool, ritmo fixo por segundo (não depende do FPS)
    for (const tr of this.projectiles.values()) {
      const rate = PROJECTILE_TRAIL[tr.state.kind] ?? 20;
      tr.fxAcc = (tr.fxAcc ?? 0) + rate * fxQualidade.qtd * dt;
      const k = Math.floor(tr.fxAcc);
      if (k > 0) {
        tr.fxAcc -= k;
        const p = tr.model.root.position;
        this.effects.projectileTrail(tr.state.kind, p.x, 1.2, p.z, k);
      }
    }
    this.effects.update(dt);
    this.hud.update(this.snapshot, this.myId);
    this.minimap.update(this.snapshot, this.myId, this.camYaw);
    const meState = this.snapshot?.players.find((p) => p.id === this.myId);
    const nearChest =
      meState?.alive && (this.snapshot?.chests ?? []).some((c) => !c.open && Math.hypot(c.x - meState.x, c.y - meState.y) < 75);
    const nearShop = this.nearMerchant();
    // andou para longe ou caiu (a venda aberta pelo inventário vale em qualquer lugar)
    if (this.shop.open && (this.shop.remote ? !meState?.alive : !nearShop)) this.shop.hide();
    this.shop.update(meState ?? null);
    this.merchant.animate(t, dt, 0);
    const nearForge = this.nearBlacksmith();
    if (this.forge.open && !nearForge) this.forge.hide();
    this.forge.update(meState ?? null);
    this.blacksmith.animate(t, dt, 0);
    this.hud.prompt(
      nearShop && !this.shop.open
        ? "F · falar com o Mercador"
        : nearForge && !this.forge.open
          ? "F · falar com o Ferreiro"
          : nearChest
            ? "F · abrir baú"
            : null,
    );
    this.pos.render();
  }

  // não entrou (ou a conta abriu em outro lugar): avisa e volta para a tela inicial
  private showJoinError(container: HTMLElement, message: string) {
    this.socket.disconnect();
    const el = document.createElement("div");
    el.className = "join-error";
    el.innerHTML = `<div><p></p><button type="button">Voltar</button></div>`;
    el.querySelector("p")!.textContent = message;
    el.querySelector("button")!.addEventListener("click", () => location.reload());
    container.appendChild(el);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ---------- mercador ----------

  private shop!: Shop;
  private merchant!: PlayerModel;

  private setupMerchant(container: HTMLElement) {
    this.merchant = createPlayerModel(0xffd54f, "🪙 Mercador", false, "encapuzado");
    this.merchant.root.position.set(MERCHANT.x * S, 0, MERCHANT.y * S);
    // virado para a fogueira, no centro do acampamento
    this.merchant.root.rotation.y = Math.atan2(WORLD.width / 2 - MERCHANT.x, WORLD.height / 2 - MERCHANT.y);
    this.merchant.setNameplate(1);
    this.merchant.setAlive(true);
    this.scene.add(this.merchant.root);

    this.shop = new Shop(container, {
      buy: (id) => this.socket.emit("buy", id, (stock) => this.shop.setStock(stock)),
      sell: (id) => this.socket.emit("sell", id),
      sellMany: (ids) => this.socket.emit("sellMany", ids),
      market: () => this.socket.emit("market", (l) => this.shop.setListings(l)),
      list: (id, price) => this.socket.emit("marketList", id, price, (l) => this.shop.setListings(l)),
      marketBuy: (id) => this.socket.emit("marketBuy", id, (l) => this.shop.setListings(l)),
      cancel: (id) => this.socket.emit("marketCancel", id, (l) => this.shop.setListings(l)),
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") this.shop.hide();
      if (e.code !== "KeyF" || e.repeat) return;
      if (this.shop.open) return this.shop.hide();
      if (!this.nearMerchant()) return;
      this.shop.show();
      this.socket.emit("shop", (stock) => this.shop.setStock(stock));
    });
  }

  // ---------- ferreiro ----------

  private forge!: Forge;
  private blacksmith!: PlayerModel;

  private setupBlacksmith(container: HTMLElement) {
    this.blacksmith = createPlayerModel(0xff7043, "⚒️ Ferreiro", false, "barbaro");
    this.blacksmith.root.position.set(BLACKSMITH.x * S, 0, BLACKSMITH.y * S);
    this.blacksmith.root.rotation.y = Math.atan2(WORLD.width / 2 - BLACKSMITH.x, WORLD.height / 2 - BLACKSMITH.y);
    this.blacksmith.setNameplate(1);
    this.blacksmith.setAlive(true);
    this.scene.add(this.blacksmith.root, createAnvil((BLACKSMITH.x + 30) * S, (BLACKSMITH.y + 18) * S));

    this.forge = new Forge(container, (id) => this.socket.emit("upgrade", id));
    window.addEventListener("keydown", (e) => {
      if (e.code === "Escape") this.forge.hide();
      if (e.code !== "KeyF" || e.repeat) return;
      if (this.forge.open) return this.forge.hide();
      if (this.nearBlacksmith()) this.forge.show();
    });
  }

  private nearBlacksmith() {
    const me = this.snapshot?.players.find((p) => p.id === this.myId);
    return !!me?.alive && Math.hypot(me.x - BLACKSMITH.x, me.y - BLACKSMITH.y) <= BLACKSMITH_RANGE;
  }

  private nearMerchant() {
    const me = this.snapshot?.players.find((p) => p.id === this.myId);
    return !!me?.alive && Math.hypot(me.x - MERCHANT.x, me.y - MERCHANT.y) <= MERCHANT_RANGE;
  }

  // herói lançou algo: o mago ganha círculo de conjuração (cor da magia); os outros não têm círculo
  private castFx(owner: string | undefined, pos: THREE.Vector3, angle: number, anim?: string) {
    const hero = owner ? this.players.get(owner) : undefined;
    if (!hero || heroClass(hero.state.hero) !== "mago") return;
    const at = hero.model.root.position; // onde o herói está desenhado (o fx vem da posição do servidor)
    if (anim === "q") this.effects.cast(at, angle, 0xff7a1a, 2.2, true); // bola de fogo
    else if (anim === "e") this.effects.cast(at, angle, 0x8fe3ff, 2.6, true); // nova glacial
    else this.effects.cast(at, angle, 0xb388ff, 1.3, false); // orbe arcano (básico)
  }

  private shake(amount: number) {
    this.shakeAmount = Math.min(1.5, Math.max(this.shakeAmount, amount));
  }

  // ---------- câmera ----------

  private setupCameraControls(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    // na 3ª pessoa o mouse fica "preso" no jogo e girar o mouse gira a câmera.
    // Esc solta o mouse; clicar na tela prende de novo.
    canvas.addEventListener("click", () => this.lockMouse());
    // botão esquerdo = Q, direito = E (habilidades); o mouse também mira
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("mousedown", (e) => {
      if (e.button === 1) e.preventDefault(); // sem o "auto-scroll" do navegador na rodinha
    });
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 1) {
        this.middleDown = true; // rodinha apertada: arrastar gira a câmera (nas duas câmeras)
        e.preventDefault();
      }
      if (e.button === 0) this.keys.virtual.q = true;
      if (e.button === 2) this.keys.virtual.e = true;
    });
    window.addEventListener("pointerup", (e) => {
      if (e.button === 1) this.middleDown = false;
      if (e.button === 0) this.keys.virtual.q = false;
      if (e.button === 2) this.keys.virtual.e = false;
    });
    window.addEventListener("mousemove", (e) => {
      this.mouseNdc.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    });
    document.addEventListener("pointerlockchange", () => {
      const locked = document.pointerLockElement === canvas;
      if (!locked && this.camMode === "costas") this.hud.notice("🖱️ Clique na tela para voltar a girar a câmera com o mouse");
    });
    // scroll = zoom progressivo (nos dois modos). Em cima de painel com rolagem, rola o painel.
    window.addEventListener(
      "wheel",
      (e) => {
        if ((e.target as HTMLElement)?.closest?.(".inv, .panel, .mm, .mapa, .shop")) return;
        const f = Math.exp(e.deltaY * ZOOM_SPEED);
        if (this.camMode === "costas") {
          this.backZoomTarget = Math.min(BACK_ZOOM_MAX, Math.max(BACK_ZOOM_MIN, this.backZoomTarget * f));
        } else {
          this.topZoomTarget = Math.min(TOP_ZOOM_MAX, Math.max(TOP_ZOOM_MIN, this.topZoomTarget * f));
        }
      },
      { passive: true },
    );
    window.addEventListener("mousemove", (e) => {
      const locked = this.camMode === "costas" && document.pointerLockElement === canvas;
      if (!locked && !this.middleDown) return;
      this.camYaw += e.movementX * MOUSE_SENS;
      this.camPitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.camPitch + e.movementY * MOUSE_SENS));
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyV" && !e.repeat) this.toggleCamera();
    });
  }

  private canvas: HTMLCanvasElement | null = null;
  private mouseNdc = new THREE.Vector2(0, 0);
  private middleDown = false;
  private raycaster = new THREE.Raycaster();
  private groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private lastSend = 0;

  // direção da mira em radianos no mapa (cos, sin) = (x, y)
  private aimAngle() {
    if (this.camMode === "costas") return Math.atan2(-Math.cos(this.camYaw), Math.sin(this.camYaw));
    const me = this.players.get(this.myId);
    if (!me) return 0;
    this.raycaster.setFromCamera(this.mouseNdc, this.camera);
    const hit = new THREE.Vector3();
    if (!this.raycaster.ray.intersectPlane(this.groundPlane, hit)) return 0;
    const p = me.model.root.position;
    return Math.atan2(hit.z - p.z, hit.x - p.x);
  }

  private lockMouse() {
    if (this.camMode !== "costas" || !this.canvas || document.pointerLockElement === this.canvas) return;
    try {
      void Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {});
    } catch {
      // navegador pode recusar sem um clique; aí o clique na tela resolve
    }
  }

  private toggleCamera() {
    this.camMode = this.camMode === "topo" ? "costas" : "topo";
    try {
      localStorage.setItem("camera", this.camMode);
    } catch {
      // sem localStorage: só não lembra a escolha
    }
    if (this.camMode === "topo") {
      if (document.pointerLockElement) document.exitPointerLock();
      this.hud.notice("🎥 Câmera de cima · segure a rodinha do mouse e arraste para girar");
    } else {
      this.lockMouse();
      this.hud.notice("🎥 Câmera atrás: gire com o mouse · scroll = zoom · Esc solta o mouse · V volta");
    }
  }

  private sendInput() {
    if (!this.myId) return;
    // yaw arredondado (~1°) para não mandar mensagem a cada pixel de mouse
    const yaw = Math.round(this.camYaw * 60) / 60; // as duas câmeras podem estar giradas
    const aim = Math.round(this.aimAngle() * 50) / 50;
    const buttons = { ...this.keys.state(), yaw };
    this.lastButtons = buttons; // a predição usa o mesmo input que vai para o servidor
    const key = JSON.stringify(buttons);
    const now = performance.now();
    // botões mudaram = manda já; só a mira mudou = no máximo ~16x por segundo
    if (key !== this.lastInput || (aim !== this.lastAim && now - this.lastSend > 60)) {
      this.lastInput = key;
      this.lastAim = aim;
      this.lastSend = now;
      this.socket.emit("input", { ...buttons, aim });
    }
  }
}
