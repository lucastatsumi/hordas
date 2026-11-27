// Dono: Amigo C (cliente) — junta rede + 3D + HUD
import * as THREE from "three";
import type { EnemyState, GemState, PlayerState, ProjectileState, Snapshot } from "../../shared/src/protocol";
import { connect, getPlayerName } from "./net";
import { Keyboard } from "./input";
import { createStage, H, S, W, type Stage } from "./render/stage";
import {
  createEnemyModel,
  createGemModel,
  createPlayerModel,
  createProjectileModel,
  type Model,
  type PlayerModel,
} from "./render/models";
import { Effects } from "./render/effects";
import { Hud } from "./ui/hud";

const ME_COLOR = 0x4fc3f7;
const ALLY_COLORS = [0xff8a65, 0xf06292, 0xffd54f, 0xba68c8, 0x81c784];
const CAMERA_OFFSET = new THREE.Vector3(0, 15, 14);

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
    this.hud = new Hud(container);

    const resize = () => {
      r.setSize(window.innerWidth, window.innerHeight);
      this.camera.aspect = window.innerWidth / window.innerHeight;
      // em tela de celular (em pé) afasta a câmera para ver mais
      this.camera.fov = this.camera.aspect < 1 ? 60 : 45;
      this.camera.updateProjectionMatrix();
    };
    window.addEventListener("resize", resize);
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
    }

    const me = s.players.find((p) => p.id === this.myId);
    if (prevMe && me) {
      if (me.hp < prevMe.hp - 0.5) this.hud.hurt();
      if (me.level > prevMe.level) this.hud.levelUp(me.level);
    }

    this.sync(
      this.enemies,
      s.enemies,
      (e) => createEnemyModel(e.type, e.radius),
      (tr, next) => {
        if (next.hp < tr.state.hp) {
          tr.model.flash();
          this.effects.damageNumber(tr.model.root.position, tr.state.hp - Math.max(0, next.hp));
        }
      },
      (tr) => {
        if (tr.state.hp > 0) this.effects.damageNumber(tr.model.root.position, tr.state.hp);
        this.effects.burst(tr.model.root.position, tr.model.color);
      },
    );

    this.sync(this.gems, s.gems, () => createGemModel(), undefined, (tr) =>
      this.effects.burst(tr.model.root.position, 0x5ef2e0, 5, 3),
    );
    this.sync(this.projectiles, s.projectiles, () => createProjectileModel());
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
    const maps = [this.players, this.enemies, this.gems, this.projectiles] as Map<unknown, Tracked<unknown>>[];
    for (const map of maps) {
      for (const tr of map.values()) {
        const pos = tr.model.root.position;
        const dx = tr.target.x - pos.x;
        const dz = tr.target.z - pos.z;
        pos.x += dx * k;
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
    if (me) this.camTarget.lerp(me.model.root.position, 1 - Math.exp(-dt * 8));
    this.camera.position.copy(this.camTarget).add(CAMERA_OFFSET);
    this.camera.lookAt(this.camTarget.x, 0.8, this.camTarget.z);
    this.stage.follow(this.camTarget.x, this.camTarget.z);

    this.effects.update(dt);
    this.hud.update(this.snapshot, this.myId);
    this.renderer.render(this.scene, this.camera);
  }

  private sendInput() {
    if (!this.myId) return;
    const input = this.keys.state();
    const key = JSON.stringify(input);
    if (key !== this.lastInput) {
      this.lastInput = key;
      this.socket.emit("input", input);
    }
  }
}
