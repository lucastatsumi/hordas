// Dono: C — Fuzy (cliente 3D)
// "Acabamento" visual dos monstros, igual para todos os tipos (só visual — nada de lógica de jogo):
//  - barra de vida em cima do monstro (aparece quando ele toma dano, com o pedaço perdido "escorrendo");
//  - flash branco que apaga suave, monstro amassa e balança ao levar dano;
//  - avisa o golpe (fica avermelhado e dá um bote para a frente);
//  - surge "pulando" do chão, morre tombando/encolhendo quando o modelo não tem animação de morte;
//  - sombra suave no chão e um contorno de luz (rim) com a cor da zona, para destacar a silhueta na grama.
// Desempenho: geometrias, texturas e materiais das barras/sombras são compartilhados por todos;
// o contorno usa um único programa de shader (customProgramCacheKey) e uma uniform por cor.
import * as THREE from "three";
import type { Model } from "./models";

// ---------- recursos compartilhados ----------

const shadowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(0,0,0,0.55)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.35)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const shadowGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });

const barMat = (color: number, opacity = 1) =>
  new THREE.SpriteMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false });
const BAR = {
  border: barMat(0x120a06, 0.85),
  back: barMat(0x3a1414, 0.9),
  lag: barMat(0xfff1c9, 0.95),
  green: barMat(0x5be37a),
  yellow: barMat(0xffc94d),
  red: barMat(0xff4d4d),
  elite: barMat(0xffd54f),
};

// contorno de luz por cor (uma uniform por cor, compartilhada)
const rimUniforms = new Map<number, { value: THREE.Color }>();
const RIM_STRENGTH = { value: 0.55 };
function addRim(mat: THREE.MeshStandardMaterial, color: number) {
  let u = rimUniforms.get(color);
  if (!u) rimUniforms.set(color, (u = { value: new THREE.Color(color) }));
  const rim = u;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRimColor = rim;
    shader.uniforms.uRimStrength = RIM_STRENGTH;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uRimColor;\nuniform float uRimStrength;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rimDot = 1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        totalEmissiveRadiance += uRimColor * pow(rimDot, 3.0) * uRimStrength;`,
      );
  };
  mat.customProgramCacheKey = () => "mob-rim";
}

// cor do contorno: zona 1 (perto) clara, zona 2 âmbar, zona 3 vermelha/roxa, chefes dourado
const ZONE_RIM: Record<string, number> = {
  slime: 0xfff3d6, gosma: 0xfff3d6, cogumelinho: 0xfff3d6, rato: 0xfff3d6, vespa: 0xfff3d6,
  goblin: 0xffb347, aranha: 0xffb347, cogumelo: 0xffb347, cobra: 0xffb347, esqueleto: 0xffb347,
  slime_grande: 0xffb347, fantasma: 0x9fe3ff,
  esqueleto_guerreiro: 0xff5a5a, esqueleto_ladino: 0xff5a5a, esqueleto_mago: 0xc77dff, caveira: 0x7dffb0,
  diabrete: 0xff6a2a, orc: 0xff5a5a, golem: 0x6fe7ff, yeti: 0xbfe9ff, dragaozinho: 0xff7a2a,
};
const BOSS_RIM = 0xffd54f;
export function rimColorFor(type: string, boss: boolean) {
  return boss ? BOSS_RIM : ZONE_RIM[type] ?? 0xfff3d6;
}

const easeOutBack = (x: number) => {
  const c = 1.9;
  return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2);
};

export interface EnemyFxOptions {
  r: number; // raio em unidades 3D
  height: number; // altura aproximada do topo do modelo (para a barra)
  type: string;
  elite: boolean;
  boss: boolean;
  materials?: THREE.MeshStandardMaterial[]; // se vier, o acabamento controla o emissivo (flash/gelo/aviso) e o contorno
  hasDeathClip?: boolean;
  hasWalkClip?: boolean;
}

// Envolve um modelo de monstro. O root original vira o "corpo" (amassa/tomba) dentro de um root novo,
// que é o que o jogo move. Barra e sombra ficam no root novo (não amassam).
export function decorateEnemy(inner: Model, o: EnemyFxOptions): Model {
  const outer = new THREE.Group();
  const body = inner.root;
  outer.add(body);
  const r = o.r;

  // sombra suave
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.03;
  shadow.scale.setScalar(r * 1.15);
  shadow.renderOrder = 1;
  outer.add(shadow);

  // barra de vida (chefes já têm a barra grande no HUD)
  const barW = THREE.MathUtils.clamp(r * 1.9, 1.15, 2.6);
  const barH = 0.17;
  const bar = new THREE.Group();
  bar.position.y = o.height + 0.45;
  bar.visible = false;
  const mk = (m: THREE.SpriteMaterial, order: number) => {
    const s = new THREE.Sprite(m);
    s.renderOrder = order;
    bar.add(s);
    return s;
  };
  const border = mk(BAR.border, 20);
  border.scale.set(barW + 0.09, barH + 0.09, 1);
  const back = mk(BAR.back, 21);
  back.scale.set(barW, barH, 1);
  const lag = mk(BAR.lag, 22);
  const fill = mk(o.elite ? BAR.elite : BAR.green, 23);
  // ancora na esquerda em espaço de tela: com escala w*ratio, center.x = 0.5/ratio
  const setWidth = (s: THREE.Sprite, ratio: number) => {
    s.visible = ratio > 0.002;
    if (!s.visible) return;
    s.scale.set(barW * ratio, barH * (s === lag ? 1 : 0.78), 1);
    s.center.set(0.5 / ratio, 0.5);
  };
  if (!o.boss) outer.add(bar);

  let maxHp = 0;
  let ratio = 1;
  let lagRatio = 1;
  let showFor = 0;

  // emissivo: gelo (base) + aviso de golpe (vermelho) + flash (branco)
  const mats = o.materials ?? [];
  if (mats.length) {
    const rim = rimColorFor(o.type, o.boss);
    for (const m of mats) addRim(m, rim);
  }
  let slowed = false;
  let hit = 0; // 1 -> 0 depois do dano
  let warn = 0; // 1 -> 0 durante o aviso
  let emissiveDirty = true;
  const tmp = new THREE.Color();
  const ICE = new THREE.Color(0x1e6fb8);
  const WARN = new THREE.Color(0xff2a10);
  const WHITE = new THREE.Color(0xffffff);
  // alguns materiais dos mobs têm brilho próprio (olhos, cristais): ele volta depois do flash
  const original = mats.map((m) => m.emissive.clone());
  const updateEmissive = () => {
    if (!mats.length || !emissiveDirty) return;
    mats.forEach((m, i) => {
      tmp.copy(slowed ? ICE : original[i]);
      if (warn > 0) tmp.lerp(WARN, Math.min(1, warn * 0.6));
      if (hit > 0) tmp.lerp(WHITE, Math.min(1, hit * 1.15));
      m.emissive.copy(tmp);
    });
    emissiveDirty = hit > 0 || warn > 0;
  };

  let born = 0; // segundos desde que apareceu
  let attackT = 0; // 1 -> 0 (bote)
  let dead = false;
  let deadT = 0;
  let linger = 0;
  const phase = Math.random() * 10;

  const model: Model = {
    root: outer,
    color: inner.color,
    flash() {
      if (dead) return;
      hit = 1;
      emissiveDirty = true;
      if (!mats.length) inner.flash();
    },
    setSlowed(s) {
      if (!mats.length) return inner.setSlowed?.(s);
      if (s === slowed) return;
      slowed = s;
      emissiveDirty = true;
    },
    setHealth(hp) {
      if (hp > maxHp) maxHp = hp;
      const next = maxHp > 0 ? Math.max(0, hp / maxHp) : 1;
      if (next < ratio - 0.0001) showFor = 5;
      if (next > lagRatio) lagRatio = next;
      ratio = next;
    },
    enemyAttack() {
      if (dead) return;
      attackT = 1;
      warn = 1;
      emissiveDirty = true;
      inner.enemyAttack?.();
    },
    die() {
      dead = true;
      bar.visible = false;
      hit = 1;
      warn = 0;
      emissiveDirty = true;
      linger = Math.max(o.hasDeathClip ? 0 : 0.7, inner.die?.() ?? 0.7);
      return linger;
    },
    animate(t, dt, speed) {
      born += dt;
      inner.animate(t, dt, dead ? 0 : speed);
      if (hit > 0) hit = Math.max(0, hit - dt * 6);
      if (warn > 0) warn = Math.max(0, warn - dt * 1.6);
      if (attackT > 0) attackT = Math.max(0, attackT - dt * 2.6);
      updateEmissive();

      // corpo: surgir + amassar no dano + bote do ataque + pulinho ao andar (modelos sem animação de andar)
      const pop = born < 0.4 ? easeOutBack(born / 0.4) : 1;
      const h = hit * hit;
      const a = attackT > 0 ? Math.sin((1 - attackT) * Math.PI) : 0;
      let sx = pop * (1 + 0.16 * h - 0.06 * a);
      let sy = pop * (1 - 0.14 * h + 0.1 * a);
      body.position.set(0, 0, a * r * 0.45);
      body.rotation.x = -0.18 * h + 0.12 * a;
      if (!o.hasWalkClip && speed > 0.3 && !dead) {
        const hop = Math.abs(Math.sin(t * 9 + phase));
        body.position.y = hop * r * 0.25;
        sy *= 1 - (1 - hop) * 0.12;
        sx *= 1 + (1 - hop) * 0.06;
      }
      if (dead) {
        deadT += dt;
        if (!o.hasDeathClip) {
          const k = Math.min(1, deadT / 0.3);
          body.rotation.z = k * 1.35;
          body.position.y = k * r * 0.2;
        }
        const left = linger - deadT;
        const shrink = left < 0.35 ? Math.max(0.05, left / 0.35) : 1;
        sx *= shrink;
        sy *= shrink;
        shadow.scale.setScalar(r * 1.15 * shrink);
      }
      body.scale.set(sx, sy, sx);

      // barra de vida
      if (!dead && !o.boss) {
        if (showFor > 0) showFor -= dt;
        const visible = ratio < 0.999 && (showFor > 0 || o.elite);
        bar.visible = visible;
        if (visible) {
          lagRatio += (ratio - lagRatio) * Math.min(1, dt * 3.5);
          if (lagRatio - ratio < 0.003) lagRatio = ratio;
          if (!o.elite) fill.material = ratio > 0.5 ? BAR.green : ratio > 0.25 ? BAR.yellow : BAR.red;
          setWidth(fill, ratio);
          setWidth(lag, lagRatio);
        }
      }
    },
    dispose() {
      inner.dispose();
    },
  };
  return model;
}
