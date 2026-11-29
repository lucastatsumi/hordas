// Dono: C — Fuzy (cliente 3D)
// Heróis e monstros com modelos .glb animados (CC0). Se o arquivo não carregar, models.ts usa o modelo antigo.
import * as THREE from "three";
import { heroClass, type AbilityKey, type HeroClass, type HeroId } from "../../../shared/src/protocol";
import { findClip, instantiate } from "./assets";
import { S } from "./stage";
import type { Model, PlayerModel } from "./models";
import { addEliteAura, blobShadow, createLabel, glowSprite } from "./models";

const M = "/models/";

// ---------- tabelas (para trocar um modelo, mude só aqui) ----------

// herói -> arquivo + peças escondidas (os modelos KayKit vêm com várias armas/escudos de uma vez)
export const HERO_MODELS: Record<HeroId, { file: string; hide?: string[] }> = {
  cavaleiro: { file: "characters/kk_knight.glb", hide: ["1H_Sword_Offhand", "Badge_Shield", "Rectangle_Shield", "Spike_Shield", "2H_Sword"] },
  barbaro: { file: "characters/kk_barbarian.glb", hide: ["1H_Axe_Offhand", "2H_Axe", "Mug"] },
  maga: { file: "characters/kk_mage.glb", hide: ["Spellbook", "Spellbook_open", "1H_Wand"] },
  ladina: { file: "characters/kk_rogue.glb", hide: ["1H_Crossbow", "2H_Crossbow", "Throwable"] },
  encapuzado: { file: "characters/kk_rogue_hooded.glb", hide: ["Knife_Offhand", "Knife", "2H_Crossbow", "Throwable"] },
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

export const ITEM_MODELS = [
  "sword_1handed", "sword_2handed", "axe_1handed", "axe_2handed", "hammer", "spear", "staff", "wand", "scythe",
  "dagger", "crossbow_1handed", "wooden_bow", "shield_round", "shield_badge_color", "shield_spikes", "shield_celtic",
  "spellbook_closed", "quiver", "crown", "armor_leather", "armor_metal", "armor_golden", "glove", "necklace",
];

export const PROP_FILES = ["chest", "chest_gold", "torch_lit", "coin_stack_small"].map((n) => M + "props/" + n + ".glb");

export const ALL_MODEL_FILES = [
  ...PROP_FILES,
  ...ITEM_MODELS.map((m) => M + "items/" + m + ".glb"),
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

// animação de ataque de cada classe: lista de nomes (o primeiro que existir no modelo), corpo inteiro? e velocidade
const ATTACK_CLIPS: Record<HeroClass, Record<AbilityKey, { names: string[]; full?: boolean; speed: number }>> = {
  guerreiro: {
    basic: { names: ["1H_Melee_Attack_Chop", "Sword_Slash", "Punch_Right"], speed: 1.6 },
    q: { names: ["Dodge_Forward", "Roll", "Sword_Slash"], full: true, speed: 1.5 },
    e: { names: ["2H_Melee_Attack_Spin", "Sword_Slash"], full: true, speed: 1.4 },
  },
  mago: {
    basic: { names: ["Spellcast_Shoot", "Punch_Right", "Gun_Shoot"], speed: 1.7 },
    q: { names: ["Spellcast_Shoot", "Punch_Right"], speed: 1.3 },
    e: { names: ["Spellcasting", "Wave", "Cheer"], full: true, speed: 1.6 },
  },
  ladino: {
    basic: { names: ["Throw", "1H_Melee_Attack_Stab", "Punch_Right"], speed: 1.9 },
    q: { names: ["Dodge_Forward", "Roll"], full: true, speed: 1.5 },
    e: { names: ["1H_Melee_Attack_Slice_Diagonal", "Kick_Right", "Sword_Slash"], speed: 1.4 },
  },
};

// ossos da parte de cima do corpo (KayKit e Quaternius). O resto (quadril, pernas) é "parte de baixo".
const UPPER_BONES = /spine|chest|torso|abdomen|neck|head|shoulder|clavicle|arm|wrist|hand|fist|finger|thumb|index|middle|pinky|weapon|slot/i;

// cópia da animação só com a parte de cima ou só com a de baixo do corpo
function splitClip(clip: THREE.AnimationClip, upper: boolean) {
  const tracks = clip.tracks.filter((t) => UPPER_BONES.test(t.name.slice(0, t.name.lastIndexOf("."))) === upper);
  return new THREE.AnimationClip(`${clip.name}_${upper ? "cima" : "baixo"}`, clip.duration, tracks);
}

// ---------- animação ----------

function animator(root: THREE.Object3D, clips: THREE.AnimationClip[]) {
  const mixer = new THREE.AnimationMixer(root);
  const full = new Map<string, THREE.AnimationAction>();
  const lower = new Map<string, THREE.AnimationAction>(); // pernas só (para correr enquanto ataca)
  for (const [key, names] of Object.entries(CLIPS)) {
    const clip = findClip(clips, names);
    if (!clip) continue;
    full.set(key, mixer.clipAction(clip));
    if (key === "walk" || key === "run") lower.set(key, mixer.clipAction(splitClip(clip, false)));
  }
  const death = full.get("death");
  if (death) {
    death.setLoop(THREE.LoopOnce, 1);
    death.clampWhenFinished = true;
  }
  let current: THREE.AnimationAction | undefined;
  let wanted: keyof typeof CLIPS = "idle";
  let wantedScale = 1;
  let attack: THREE.AnimationAction | undefined;
  let attackLeft = 0;
  let attackUpper = false;
  const attackCache = new Map<string, THREE.AnimationAction>();

  const switchTo = (next: THREE.AnimationAction | undefined, fade: number) => {
    if (!next || next === current) return;
    next.reset().fadeIn(fade).play();
    current?.fadeOut(fade);
    current = next;
  };
  const locomotion = () => (attackLeft > 0 && attackUpper ? lower.get(wanted) : undefined) ?? full.get(wanted) ?? full.get("idle");

  return {
    mixer,
    play(key: keyof typeof CLIPS, fade = 0.2, timeScale = 1) {
      wanted = key;
      wantedScale = timeScale;
      const next = locomotion();
      if (next) next.timeScale = wantedScale;
      switchTo(next, fade);
    },
    // golpe/magia por cima do andar. upperOnly = só braços/tronco (as pernas continuam correndo)
    attack(names: string[], speed: number, upperOnly: boolean) {
      const clip = findClip(clips, names);
      if (!clip) return;
      const key = clip.name + (upperOnly ? "_cima" : "");
      let action = attackCache.get(key);
      if (!action) {
        action = mixer.clipAction(upperOnly ? splitClip(clip, true) : clip);
        action.setLoop(THREE.LoopOnce, 1);
        attackCache.set(key, action);
      }
      attack?.fadeOut(0.05);
      attack = action;
      attackUpper = upperOnly;
      action.timeScale = speed;
      action.reset().setEffectiveWeight(1).fadeIn(0.05).play();
      attackLeft = clip.duration / speed;
      if (!upperOnly) current?.fadeOut(0.05), (current = undefined);
      else switchTo(locomotion(), 0.1);
    },
    update(dt: number) {
      if (attackLeft > 0) {
        attackLeft -= dt;
        if (attackLeft <= 0) {
          attack?.fadeOut(0.15);
          attack = undefined;
          switchTo(locomotion(), 0.15);
        }
      }
      mixer.update(dt);
    },
    attacking: () => attackLeft > 0,
    deathDuration: death ? death.getClip().duration : 0,
  };
}

// pisca ao tomar dano / azul quando congelado
function flasher(materials: THREE.MeshStandardMaterial[], hex: number, preserveEmissive = false) {
  let left = 0;
  let base = 0x000000;
  // Os materiais dos mobs podem ter brilho próprio mesmo fora do combate.
  const original = preserveEmissive ? materials.map((m) => m.emissive.clone()) : [];
  const set = (h: number) => {
    materials.forEach((m, i) => {
      if (h === 0 && original[i]) m.emissive.copy(original[i]);
      else m.emissive.setHex(h);
    });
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

// animação de ataque dos monstros (o primeiro nome que o modelo tiver)
const ENEMY_ATTACK_CLIPS = [
  "1H_Melee_Attack_Chop", "Spellcast_Shoot", "Punch", "Bite_Front", "Headbutt", "Weapon",
  "Rat_Attack", "Spider_Attack", "Snake_Attack", "Wasp_Attack", "Jump",
];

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
  const f = flasher(inst.materials, 0xffffff, true);
  let dying = false;

  const model: Model = {
    root,
    color: elite ? 0xffd54f : 0xff8a65,
    flash: f.flash,
    setSlowed: f.setSlowed,
    animate(t, dt, speed) {
      f.tick(dt);
      if (!dying) anim.play(speed > 0.3 ? "walk" : "idle");
      anim.update(dt);
      if (lift) body.position.y = lift + Math.sin(t * 3 + root.id) * r * 0.12;
    },
    enemyAttack() {
      if (!dying) anim.attack(ENEMY_ATTACK_CLIPS, 1.2, false);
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

// ---------- espada em chamas (Cavaleiro) ----------
// Lâmina avermelhada brilhando + labaredas que sobem da lâmina. As chamas vivem no espaço do herói (root),
// nascem em pontos da lâmina e sobem em direção ao céu, então continuam subindo mesmo com a espada girando.
const FLAME_COLORS = [0xff3d00, 0xff6d00, 0xffab00];
function flamingSword(root: THREE.Object3D, model: THREE.Object3D, bladeName: string) {
  const blade = model.getObjectByName(bladeName) as THREE.Mesh | undefined;
  if (!blade?.isMesh) return null;
  // material próprio (o original é compartilhado com o corpo do herói)
  const mat = (blade.material as THREE.MeshStandardMaterial).clone();
  mat.color.setHex(0xff4a2e);
  mat.emissive.setHex(0xff2a00);
  mat.emissiveIntensity = 0.9;
  blade.material = mat;
  blade.geometry.computeBoundingBox();
  const box = blade.geometry.boundingBox!;
  const local = new THREE.Vector3();
  const flames = Array.from({ length: 22 }, (_, i) => {
    const s = glowSprite(FLAME_COLORS[i % 3], 0.3);
    s.visible = false;
    root.add(s);
    return { s, life: 0, max: 1, size: 0.3, vx: 0, vz: 0 };
  });
  const core = glowSprite(0xff5722, 1.7); // brilho em volta da lâmina
  root.add(core);
  let spawn = 0;
  let t = 0;
  // ponto da lâmina (k: 0 = cabo, 1 = ponta) no espaço do herói
  const bladePoint = (k: number, out: THREE.Vector3) => {
    out.set(0, box.min.y + (box.max.y - box.min.y) * (0.3 + 0.7 * k), 0);
    blade.localToWorld(out);
    return root.worldToLocal(out);
  };
  return {
    update(dt: number, visible: boolean) {
      t += dt;
      core.visible = visible;
      if (visible) {
        bladePoint(0.6, core.position);
        core.scale.setScalar(1.6 + Math.sin(t * 17) * 0.12 + Math.sin(t * 7) * 0.1);
      }
      spawn -= dt;
      for (const f of flames) {
        if (f.life > 0) {
          f.life -= dt;
          const p = f.life / f.max; // 1 -> 0
          f.s.position.x += f.vx * dt;
          f.s.position.z += f.vz * dt;
          f.s.position.y += (1.1 + (1 - p) * 0.6) * dt;
          f.s.scale.setScalar(f.size * (0.4 + p * 0.8));
          f.s.visible = f.life > 0;
        } else if (visible && spawn <= 0) {
          spawn = 0.022;
          f.max = f.life = 0.35 + Math.random() * 0.3;
          f.size = 0.4 + Math.random() * 0.35;
          f.vx = (Math.random() - 0.5) * 0.4;
          f.vz = (Math.random() - 0.5) * 0.4;
          bladePoint(Math.random(), f.s.position);
          f.s.visible = true;
        }
      }
    },
    dispose() {
      mat.dispose();
    },
  };
}

export function createGltfPlayerModel(hero: HeroId, color: number, name: string, isMe: boolean): PlayerModel | null {
  const info = HERO_MODELS[hero] ?? HERO_MODELS.cavaleiro;
  const cls = heroClass(hero);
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
  let moving = false;
  root.updateMatrixWorld(true);
  const fire = hero === "cavaleiro" ? flamingSword(root, inst.root, "1H_Sword") : null;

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
    attack(key) {
      if (!alive) return;
      const c = ATTACK_CLIPS[cls][key];
      anim.attack(c.names, c.speed, !c.full && moving);
    },
    animate(_t, dt, speed) {
      f.tick(dt);
      moving = speed > 0.5;
      if (alive) anim.play(moving ? "run" : "idle");
      anim.update(dt);
      if (fire) {
        root.updateMatrixWorld(true);
        fire.update(dt, alive);
      }
    },
    dispose() {
      fire?.dispose();
      for (const m of inst.materials) m.dispose();
      ring.geometry.dispose();
      (ring.material as THREE.Material).dispose();
      label.dispose();
    },
  };
}
