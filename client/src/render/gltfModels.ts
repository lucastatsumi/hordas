// Dono: C — Fuzy (cliente 3D)
// Heróis e monstros com modelos .glb animados (CC0). Se o arquivo não carregar, models.ts usa o modelo antigo.
import * as THREE from "three";
import type { HeroId } from "../../../shared/src/protocol";
import { findClip, instantiate } from "./assets";
import { S } from "./stage";
import type { Model, PlayerModel } from "./models";
import { addEliteAura, blobShadow, createLabel } from "./models";

const M = "/models/";

// ---------- tabelas (para trocar um modelo, mude só aqui) ----------

// herói -> arquivo + peças escondidas (os modelos KayKit vêm com várias armas/escudos de uma vez)
export const HERO_MODELS: Record<HeroId, { file: string; hide?: string[] }> = {
  cavaleiro: { file: "characters/kk_knight.glb", hide: ["1H_Sword_Offhand", "Badge_Shield", "Rectangle_Shield", "Spike_Shield", "2H_Sword"] },
  barbaro: { file: "characters/kk_barbarian.glb", hide: ["1H_Axe_Offhand", "2H_Axe", "Mug"] },
  maga: { file: "characters/kk_mage.glb", hide: ["Spellbook", "Spellbook_open", "1H_Wand"] },
  ladina: { file: "characters/kk_rogue.glb", hide: ["1H_Crossbow", "2H_Crossbow", "Throwable"] },
  encapuzado: { file: "characters/kk_rogue_hooded.glb", hide: ["Knife_Offhand", "Knife", "2H_Crossbow", "Throwable"] },
  aventureiro: { file: "characters/adventurer_man.glb" },
  aventureira: { file: "characters/adventurer_woman.glb" },
  andarilha: { file: "characters/hooded_adventurer.glb" },
  rei: { file: "characters/king.glb" },
  campones: { file: "characters/farmer.glb" },
};

// tipo de inimigo (do servidor) -> arquivo, tamanho (maior dimensão, em raios) e quanto flutua (em raios)
export const ENEMY_MODELS: Record<string, { file: string; size: number; fly?: number }> = {
  slime: { file: "monsters/pink_slime.glb", size: 2.0 },
  gosma: { file: "monsters/green_blob.glb", size: 2.0 },
  cogumelinho: { file: "monsters/mushnub.glb", size: 2.2 },
  rato: { file: "monsters/rat.glb", size: 2.6 },
  vespa: { file: "monsters/wasp.glb", size: 2.4, fly: 0.9 },
  goblin: { file: "monsters/orc_enemy.glb", size: 2.4 },
  aranha: { file: "monsters/spider.glb", size: 2.8 },
  cogumelo: { file: "monsters/mushnub_evolved.glb", size: 2.4 },
  cobra: { file: "monsters/snake.glb", size: 2.8 },
  esqueleto: { file: "monsters/kk_skeleton_minion.glb", size: 2.6 },
  slime_grande: { file: "monsters/green_spiky_blob.glb", size: 2.0 },
  fantasma: { file: "monsters/ghost.glb", size: 2.2, fly: 0.6 },
  esqueleto_guerreiro: { file: "monsters/kk_skeleton_warrior.glb", size: 2.6 },
  esqueleto_ladino: { file: "monsters/kk_skeleton_rogue.glb", size: 2.6 },
  esqueleto_mago: { file: "monsters/kk_skeleton_mage.glb", size: 2.6 },
  caveira: { file: "monsters/ghost_skull.glb", size: 2.2, fly: 0.7 },
  diabrete: { file: "monsters/demon.glb", size: 2.6, fly: 0.6 },
  orc: { file: "monsters/orc.glb", size: 2.4 },
  golem: { file: "monsters/goleling.glb", size: 2.0 },
  yeti: { file: "monsters/yeti_2.glb", size: 2.4 },
  dragaozinho: { file: "monsters/dragon.glb", size: 2.6, fly: 0.5 },
  // chefões
  rei_cogumelo: { file: "monsters/mushroom_king.glb", size: 2.4 },
  golem_ancestral: { file: "monsters/goleling_evolved.glb", size: 2.2 },
  dragao_anciao: { file: "monsters/dragon_evolved.glb", size: 2.6, fly: 0.3 },
  lorde_demonio: { file: "monsters/blue_demon.glb", size: 2.4 },
};

export const ALL_MODEL_FILES = [
  ...Object.values(HERO_MODELS).map((m) => M + m.file),
  ...Object.values(ENEMY_MODELS).map((m) => M + m.file),
];

// nomes das animações em cada pacote (KayKit, Quaternius e os bichos "Rat_Walk" etc.)
const CLIPS = {
  idle: ["Idle", "Idle_Neutral", "Flying_Idle", "Rat_Idle", "Spider_Idle", "Snake_Idle", "Wasp_Flying"],
  walk: ["Walking_D_Skeletons", "Walking_A", "Walk", "Fast_Flying", "Rat_Walk", "Spider_Walk", "Snake_Walk", "Wasp_Flying", "Run"],
  run: ["Running_A", "Run", "Fast_Flying", "Rat_Run", "Spider_Walk", "Snake_Walk", "Wasp_Flying", "Walk"],
  death: ["Death_A", "Death", "Rat_Death", "Spider_Death", "Wasp_Death"],
};

// ---------- animação ----------

function animator(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map<string, THREE.AnimationAction>();
  for (const [key, names] of Object.entries(CLIPS)) {
    const clip = findClip(clips, names);
    if (clip) actions.set(key, mixer.clipAction(clip));
  }
  const death = actions.get("death");
  if (death) {
    death.setLoop(THREE.LoopOnce, 1);
    death.clampWhenFinished = true;
  }
  let current: THREE.AnimationAction | undefined;
  return {
    mixer,
    play(key: keyof typeof CLIPS, fade = 0.2, timeScale = 1) {
      const next = actions.get(key) ?? actions.get("idle");
      if (!next) return;
      next.timeScale = timeScale;
      if (next === current) return;
      next.reset().fadeIn(fade).play();
      current?.fadeOut(fade);
      current = next;
    },
    deathDuration: death ? death.getClip().duration : 0,
  };
}

// pisca ao tomar dano / azul quando congelado
function flasher(materials: THREE.MeshStandardMaterial[], hex: number) {
  let left = 0;
  let base = 0x000000;
  const set = (h: number) => {
    for (const m of materials) m.emissive.setHex(h);
  };
  return {
    flash() {
      left = 0.09;
      set(hex);
    },
    setSlowed(slowed: boolean) {
      const next = slowed ? 0x1e6fb8 : 0x000000;
      if (next === base) return;
      base = next;
      if (left <= 0) set(base);
    },
    tick(dt: number) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) set(base);
    },
  };
}

// coloca o modelo no tamanho certo e com os pés no chão.
// by = "height": altura fixa (heróis); "size": maior dimensão (bichos largos como aranha não ficam gigantes)
function fit(inst: NonNullable<ReturnType<typeof instantiate>>, target: number, by: "height" | "size" = "height") {
  const k = target / (by === "size" ? inst.size : inst.height);
  inst.root.scale.multiplyScalar(k);
  inst.root.position.y = -inst.minY * k;
  const holder = new THREE.Group();
  holder.add(inst.root);
  return holder;
}

// ---------- inimigos ----------

export function createGltfEnemyModel(type: string, radiusPx: number, elite: boolean, boss: boolean): Model | null {
  const info = ENEMY_MODELS[type];
  if (!info) return null;
  const inst = instantiate(M + info.file);
  if (!inst) return null;
  const r = radiusPx * S * 1.2;
  const body = fit(inst, r * info.size, "size");
  const lift = (info.fly ?? 0) * r;
  body.position.y = lift;
  inst.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = boss; // sombra de verdade só nos chefes (desempenho)
  });

  const root = new THREE.Group();
  root.add(body);
  if (!boss) root.add(blobShadow(r));
  const anim = animator(inst.root, inst.clips);
  anim.play("idle", 0);
  anim.mixer.setTime(Math.random() * 2); // cada um num ponto da animação (não ficam sincronizados)
  const f = flasher(inst.materials, 0xffffff);
  let dying = false;

  const model: Model = {
    root,
    color: elite ? 0xffd54f : 0xff8a65,
    flash: f.flash,
    setSlowed: f.setSlowed,
    animate(t, dt, speed) {
      f.tick(dt);
      if (!dying) anim.play(speed > 0.3 ? "walk" : "idle");
      anim.mixer.update(dt);
      if (lift) body.position.y = lift + Math.sin(t * 3 + root.id) * r * 0.12;
    },
    die() {
      dying = true;
      anim.play("death", 0.08);
      return Math.min(1.1, anim.deathDuration || 0.4);
    },
    dispose() {
      for (const m of inst.materials) m.dispose();
    },
  };
  if (elite) addEliteAura(model, r);
  return model;
}

// ---------- heróis ----------

const HERO_HEIGHT = 2.3;

export function createGltfPlayerModel(hero: HeroId, color: number, name: string, isMe: boolean): PlayerModel | null {
  const info = HERO_MODELS[hero] ?? HERO_MODELS.cavaleiro;
  const inst = instantiate(M + info.file, info.hide);
  if (!inst) return null;
  const body = fit(inst, HERO_HEIGHT);
  inst.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });

  const root = new THREE.Group();
  root.add(body);
  // anel colorido no chão: o seu é mais forte, aliados na cor deles
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 0.95, 32),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: isMe ? 0.9 : 0.55, depthWrite: false }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  root.add(ring);

  const label = createLabel(name);
  label.sprite.position.y = HERO_HEIGHT + 0.7;
  root.add(label.sprite);

  const anim = animator(inst.root, inst.clips);
  anim.play("idle", 0);
  const f = flasher(inst.materials, 0xff2222);
  let alive = true;

  return {
    root,
    color,
    flash: f.flash,
    setHp: label.setHp,
    setAlive(a) {
      if (a === alive) return;
      alive = a;
      anim.play(a ? "idle" : "death", 0.15);
    },
    animate(_t, dt, speed) {
      f.tick(dt);
      if (alive) anim.play(speed > 0.5 ? "run" : "idle");
      anim.mixer.update(dt);
    },
    dispose() {
      for (const m of inst.materials) m.dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      label.dispose();
    },
  };
}
