// Dono: Amigo C (cliente) — junta rede + 3D + HUD
import * as THREE from "three";
import {
  RARITY_INFO,
  type DropState,
  type EnemyShotState,
  type EnemyState,
  type GemState,
  type OrbState,
  type PlayerState,
  type ProjectileState,
  type Snapshot,
} from "../../shared/src/protocol";
import { connect, getPlayerName } from "./net";
import { Keyboard } from "./input";
import { createStage, H, S, W, type Stage } from "./render/stage";
import {
  createEnemyModel,
  createEnemyShotModel,
  createGemModel,
  createItemDropModel,
  createOrbModel,
  createPlayerModel,
  createPotionModel,
  createProjectileModel,
  type Model,
  type PlayerModel,
} from "./render/models";
import { Effects } from "./render/effects";
import { Hud } from "./ui/hud";

const ME_COLOR = 0x4fc3f7;
const ALLY_COLORS = [0xff8a65, 0xf06292, 0xffd54f, 0xba68c8, 0x81c784];
const CAMERA_OFFSET = new THREE.Vector3(0, 15, 14); // câmera de cima (modo "topo")

// câmera em 3ª pessoa (modo "costas"): atrás do personagem, gira com o mouse (ou Q/E)
type CameraMode = "topo" | "costas";
const BACK_DISTANCE = 12;
const BACK_HEIGHT = 1.4; // altura do ponto que a câmera segue (cabeça)
const LOOK_AHEAD = 4; // olha um pouco à frente do personagem
const PITCH_MIN = 0.12;
const PITCH_MAX = 1.1;
const MOUSE_SENS = 0.0025;
const KEY_TURN_SPEED = 2.2; // rad/s com Q/E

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
  private effects: Effects;
  private hud: Hud;
  private keys = new Keyboard();
  private socket = connect();
  private clock = new THREE.Clock();
  private myId = "";
  private snapshot: Snapshot | null = null;
  private lastInput = "";
  private camTarget = new THREE.Vector3(W / 2, 0, H / 2);

  private players = new Map<string, Tracked<PlayerState, PlayerModel>>();
  private enemies = new Map<number, Tracked<EnemyState>>();
  private gems = new Map<number, Tracked<GemState>>();
  private projectiles = new Map<number, Tracked<ProjectileState>>();
  private orbs = new Map<string, Tracked<OrbState>>();
  private drops = new Map<number, Tracked<DropState>>();
  private enemyShots = new Map<number, Tracked<EnemyShotState>>();
  private shakeAmount = 0;

  private camMode: CameraMode = loadCameraMode();
  private camYaw = 0; // 0 = olhando para "cima" do mapa
  private camPitch = 0.6;

  constructor(container: HTMLElement) {
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    container.appendChild(r.domElement);

    this.stage = createStage(this.scene);
    this.effects = new Effects(this.scene);
    this.hud = new Hud(
      container,
      (button, down) => (this.keys.virtual[button] = down),
      (a) => {
        if (a.kind === "equip") this.socket.emit("equip", a.itemId, a.slot);
        else if (a.kind === "unequip") this.socket.emit("unequip", a.slot);
        else this.socket.emit("discard", a.itemId);
      },
    );

    const resize = () => {
      r.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      // em tela de celular (em pé) afasta a câmera para ver mais
      this.camera.fov = this.camera.aspect < 1 ? 60 : 45;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
    this.setupCameraControls(r.domElement);
    resize();

    this.socket.on("connect", () => this.socket.emit("join", getPlayerName()));
    this.socket.on("welcome", (id) => {
      this.myId = id;
      this.lastInput = "";
    });
    this.socket.on("snapshot", (s) => this.applySnapshot(s));

    r.setAnimationLoop(() => this.frame());
  }

  private applySnapshot(s: Snapshot) {
    const prevMe = this.snapshot?.players.find((p) => p.id === this.myId);
    this.snapshot = s;

    this.sync(
      this.players,
      s.players,
      (p) => createPlayerModel(p.id === this.myId ? ME_COLOR : allyColor(p.id), p.name, p.id === this.myId),
      (tr, next) => {
        if (next.hp < tr.state.hp - 0.5) tr.model.flash();
        if (next.level > tr.state.level) this.effects.ring(tr.model.root.position, 0x7cf7ff);
      },
    );
    for (const p of s.players) {
      const tr = this.players.get(p.id)!;
      tr.model.setHp(p.hp / p.maxHp);
      tr.model.setAlive(p.alive);
      tr.target.y = p.z * S; // altura do pulo
    }

    const me = s.players.find((p) => p.id === this.myId);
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
      (e) => createEnemyModel(e.type, e.radius, e.elite),
      (tr, next) => {
        if (next.hp < tr.state.hp) {
          tr.model.flash();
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
    this.sync(this.projectiles, s.projectiles, (pr) => createProjectileModel(pr.kind));
    this.sync(this.orbs, s.orbs, () => createOrbModel());
    this.sync(
      this.drops,
      s.drops,
      (d) =>
        d.kind === "pocao"
          ? createPotionModel()
          : createItemDropModel(d.rarity ?? "comum", RARITY_INFO[d.rarity ?? "comum"].color),
      undefined,
      (tr) => {
        this.effects.flash(tr.model.root.position, tr.model.color, 4, 0.4, 0.6);
        this.effects.burst(tr.model.root.position, tr.model.color, 10, 5);
      },
    );

    // efeitos de magia
    for (const fx of s.fx) {
      const pos = new THREE.Vector3(fx.x * S, 0, fx.y * S);
      const radius = (fx.radius ?? 60) * S;
      const near = !me || Math.hypot(pos.x - me.x * S, pos.z - me.y * S) < 20;
      switch (fx.kind) {
        case "explosao":
          this.effects.explosion(pos, radius);
          break;
        case "raio":
          this.effects.lightning(pos);
          break;
        case "nova":
          this.effects.nova(pos, radius);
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
      else if (n.rarity === "lendario") {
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
        tr = { model, state: it, target: new THREE.Vector3(), heading: 0 };
        map.set(it.id, tr);
      } else {
        onUpdate?.(tr, it);
      }
      tr.state = it;
      tr.target.set(it.x * S, 0, it.y * S);
    }
    for (const [id, tr] of map) {
      if (seen.has(id)) continue;
      onRemove?.(tr);
      this.scene.remove(tr.model.root);
      tr.model.dispose();
      map.delete(id);
    }
  }

  private frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    const t = this.clock.elapsedTime;
    this.sendInput();

    // suaviza o movimento entre snapshots (interpolação melhor = tarefa do Amigo A)
    const k = 1 - Math.exp(-dt * 14);
    const turn = 1 - Math.exp(-dt * 12);
    const maps = [this.players, this.enemies, this.gems, this.projectiles, this.orbs, this.drops, this.enemyShots] as Map<
      unknown,
      Tracked<unknown>
    >[];
    for (const map of maps) {
      for (const tr of map.values()) {
        const pos = tr.model.root.position;
        const dx = tr.target.x - pos.x;
        const dz = tr.target.z - pos.z;
        pos.x += dx * k;
        pos.y += (tr.target.y - pos.y) * Math.min(1, k * 1.6);
        pos.z += dz * k;
        const speed = Math.hypot(dx, dz) * 14;
        if (speed > 0.3) {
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
    if (this.camMode === "costas") {
      if (this.keys.isDown("KeyQ")) this.camYaw -= KEY_TURN_SPEED * dt;
      if (this.keys.isDown("KeyE")) this.camYaw += KEY_TURN_SPEED * dt;
      const p = me?.model.root.position;
      const headY = BACK_HEIGHT + (p ? p.y * 0.5 : 0); // acompanha um pouco o pulo
      const flat = Math.cos(this.camPitch) * BACK_DISTANCE;
      this.camera.position.set(
        this.camTarget.x - fx * flat,
        headY + Math.sin(this.camPitch) * BACK_DISTANCE,
        this.camTarget.z - fz * flat,
      );
      this.camera.lookAt(this.camTarget.x + fx * LOOK_AHEAD, headY, this.camTarget.z + fz * LOOK_AHEAD);
    } else {
      this.camera.position.copy(this.camTarget).add(CAMERA_OFFSET);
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

    this.effects.update(dt);
    this.hud.update(this.snapshot, this.myId);
    this.renderer.render(this.scene, this.camera);
  }

  private shake(amount: number) {
    this.shakeAmount = Math.min(1.5, Math.max(this.shakeAmount, amount));
  }

  // ---------- câmera ----------

  private setupCameraControls(canvas: HTMLCanvasElement) {
    // na 3ª pessoa: clicar na tela trava o mouse (Esc solta) e mover o mouse gira a câmera
    canvas.addEventListener("click", () => {
      if (this.camMode === "costas" && document.pointerLockElement !== canvas) {
        canvas.requestPointerLock?.();
      }
    });
    window.addEventListener("mousemove", (e) => {
      if (this.camMode !== "costas" || document.pointerLockElement !== canvas) return;
      this.camYaw += e.movementX * MOUSE_SENS;
      this.camPitch = Math.min(PITCH_MAX, Math.max(PITCH_MIN, this.camPitch + e.movementY * MOUSE_SENS));
    });
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyV" && !e.repeat) this.toggleCamera();
    });
  }

  private toggleCamera() {
    this.camMode = this.camMode === "topo" ? "costas" : "topo";
    try {
      localStorage.setItem("camera", this.camMode);
    } catch {
      // sem localStorage: só não lembra a escolha
    }
    if (this.camMode === "topo") {
      this.camYaw = 0; // volta ao WASD de sempre
      if (document.pointerLockElement) document.exitPointerLock();
      this.hud.notice("🎥 Câmera de cima");
    } else {
      this.hud.notice("🎥 Câmera atrás: clique na tela e gire com o mouse (ou Q/E) · V volta");
    }
  }

  private sendInput() {
    if (!this.myId) return;
    // yaw arredondado (~1°) para não mandar mensagem a cada pixel de mouse
    const yaw = this.camMode === "costas" ? Math.round(this.camYaw * 60) / 60 : 0;
    const input = { ...this.keys.state(), yaw };
    const key = JSON.stringify(input);
    if (key !== this.lastInput) {
      this.lastInput = key;
      this.socket.emit("input", input);
    }
  }
}
