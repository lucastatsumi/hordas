// Dono: C — Fuzy (cliente 3D)
// Visual do herói conforme o que está equipado. Sem nada ele é um mendigo: roupa encardida, sem capa,
// sem elmo/chapéu, e um pedaço de pau na mão. Peito devolve a roupa limpa e a capa; cabeça devolve o elmo.
// Arma e mão secundária aparecem nas mãos, e o visual cresce com a raridade:
// comum = surrado e sem brilho ... lendário = grande, dourado, brilhando e soltando chamas.
// A COR vem do material do item (materialTint.ts): nas mãos e nas partes do corpo que ele cobre.
import * as THREE from "three";
import type { BodySlot, HandSlot, PlayerState, Rarity } from "../../../shared/src/protocol";
import { getAsset } from "./assets";
import { glowSprite } from "./models";
import { TINT_GLSL, materialColor, tintMaterial } from "./materialTint";

// ---------- aparência por raridade (para ajustar, mude só aqui) ----------
interface Look {
  scale: number;
  tint: number; // multiplica a cor original
  emissive: number;
  glow: number; // força do brilho do próprio objeto
  halo: number; // tamanho do brilho em volta (0 = nenhum)
  sparks: number; // faíscas/chamas subindo
}
const LOOKS: Record<Rarity, Look> = {
  comum: { scale: 0.85, tint: 0x8c7b68, emissive: 0x000000, glow: 0, halo: 0, sparks: 0 },
  incomum: { scale: 1, tint: 0xffffff, emissive: 0x2e9e45, glow: 0.25, halo: 0, sparks: 0 },
  raro: { scale: 1.1, tint: 0xbfe0ff, emissive: 0x1e78ff, glow: 0.6, halo: 1.1, sparks: 0 },
  epico: { scale: 1.22, tint: 0xe3b8ff, emissive: 0x9b30ff, glow: 0.85, halo: 1.7, sparks: 14 },
  lendario: { scale: 1.45, tint: 0xffd45a, emissive: 0xff7a00, glow: 1.15, halo: 2.6, sparks: 34 },
  mitico: { scale: 1.6, tint: 0xff6b80, emissive: 0xff0033, glow: 1.3, halo: 3, sparks: 44 },
};

// ---------- melhorias do ferreiro: o brilho cresce a cada nível, por cima do visual da raridade ----------
const UPGRADE_PLAIN = 0xffd98a; // cor do brilho de quem é comum (não tem cor própria)
function upgraded(look: Look, level: number): Look {
  if (!level) return look;
  const emissive = look.emissive || UPGRADE_PLAIN;
  return {
    scale: look.scale * (1 + level * 0.012),
    // o comum vai ficando polido: sai do tom surrado em direção ao original
    tint: new THREE.Color(look.tint).lerp(new THREE.Color(0xffffff), level / 12).getHex(),
    emissive,
    glow: look.glow + level * 0.11,
    halo: look.halo + 0.45 + level * 0.2,
    sparks: look.sparks + (level >= 3 ? (level - 2) * 4 : 0), // faíscas a partir do +3
  };
}

// ---------- como cada modelo fica na mão ----------
// Os modelos KayKit já vêm na posição certa (só giram). Os de outros pacotes são redimensionados:
// length = altura na escala do herói; grip = onde a mão segura (0 = ponta de baixo, 1 = ponta de cima).
const HALF_TURN: [number, number, number] = [0, Math.PI, 0];
const FIT: Record<string, { rot?: [number, number, number]; length?: number; grip?: number; z?: number }> = {
  crossbow_1handed: { rot: [0, Math.PI / 2, 0] },
  spellbook_closed: { rot: [Math.PI / 2, Math.PI, 0] },
  hammer: { length: 2, grip: 0.2 },
  spear: { length: 3.2, grip: 0.4 },
  scythe: { length: 2.7, grip: 0.35 },
  wooden_bow: { length: 1.9, grip: 0.5 },
  shield_celtic: { length: 1, grip: 0.5, z: 0.18 },
};

interface Piece {
  update(t: number, dt: number, visible: boolean): void;
  dispose(): void;
}

function createPiece(
  root: THREE.Object3D,
  parent: THREE.Object3D,
  slot: HandSlot,
  model: string,
  rarity: Rarity,
  level: number,
  material?: string,
): Piece | null {
  const asset = getAsset(`/models/items/${model}.glb`);
  if (!asset) return null;
  const look = upgraded(LOOKS[rarity], level);
  // brilho pulsando: épico para cima, ou muito melhorado
  const pulses = rarity === "mitico" || rarity === "lendario" || rarity === "epico" || level >= 5;
  // com material conhecido, a cor é a dele e o brilho da raridade no próprio item fica mais fraco (não esconder)
  const glow = materialColor(material) === undefined ? look.glow : look.glow * 0.4;
  const fit = FIT[model] ?? {};
  const onBack = model === "quiver"; // aljava vai nas costas, não na mão

  const mesh = asset.scene.clone(true);
  const materials: THREE.MeshStandardMaterial[] = [];
  mesh.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = true;
    const mat = (m.material as THREE.MeshStandardMaterial).clone();
    if (!tintMaterial(mat, material)) mat.color.multiply(new THREE.Color(look.tint));
    mat.emissive?.setHex(look.emissive);
    mat.emissiveIntensity = glow;
    if (rarity === "comum" && level < 5) (mat.roughness = 1), (mat.metalness = 0);
    if (rarity === "lendario" || rarity === "mitico") (mat.roughness = 0.3), (mat.metalness = 0.6);
    m.material = mat;
    materials.push(mat);
  });

  if (fit.length) {
    const box = new THREE.Box3().setFromObject(mesh);
    const height = box.max.y - box.min.y;
    const k = fit.length / height;
    mesh.scale.setScalar(k);
    mesh.position.set(0, -(box.min.y + height * (fit.grip ?? 0.5)) * k, fit.z ?? 0);
  }

  const holder = new THREE.Group();
  const [rx, ry, rz] = fit.rot ?? (slot === "arma" ? HALF_TURN : [0, 0, 0]);
  holder.rotation.set(rx, ry, rz);
  if (onBack) holder.position.set(0.22, 0.25, -0.42);
  holder.scale.setScalar(look.scale);
  holder.add(mesh);
  parent.add(holder);

  // caixa da peça no espaço do holder (de onde saem as faíscas)
  holder.updateWorldMatrix(true, true);
  const inverse = holder.matrixWorld.clone().invert();
  const bounds = new THREE.Box3().setFromObject(holder, true).applyMatrix4(inverse);

  // o brilho e as faíscas vivem no espaço do herói: continuam subindo mesmo com a arma girando
  const strength = slot === "arma" ? 1 : 0.6; // mão secundária brilha menos
  const halo = look.halo ? glowSprite(look.emissive, look.halo * strength) : null;
  if (halo) root.add(halo);
  const sparks = Array.from({ length: Math.round(look.sparks * strength) }, (_, i) => {
    const s = glowSprite(i % 3 ? look.emissive : look.tint, 0.3);
    s.visible = false;
    root.add(s);
    return { s, life: 0, max: 1, size: 0.3, vx: 0, vz: 0 };
  });
  const point = (out: THREE.Vector3) => {
    bounds.getCenter(out);
    out.y = THREE.MathUtils.lerp(bounds.min.y, bounds.max.y, 0.25 + Math.random() * 0.75);
    holder.localToWorld(out);
    return root.worldToLocal(out);
  };
  const center = new THREE.Vector3();
  let wait = 0;

  return {
    update(t, dt, visible) {
      holder.visible = visible;
      if (pulses) {
        for (const m of materials) m.emissiveIntensity = glow * (0.8 + Math.sin(t * 6) * 0.2);
      }
      if (halo) {
        halo.visible = visible;
        bounds.getCenter(center);
        holder.localToWorld(center);
        halo.position.copy(root.worldToLocal(center));
        halo.scale.setScalar(look.halo * strength * (1 + Math.sin(t * 8) * 0.1));
      }
      wait -= dt;
      for (const f of sparks) {
        if (f.life > 0) {
          f.life -= dt;
          const p = Math.max(0, f.life / f.max);
          f.s.position.x += f.vx * dt;
          f.s.position.z += f.vz * dt;
          f.s.position.y += (0.8 + (1 - p)) * dt;
          f.s.scale.setScalar(f.size * (0.3 + p));
          f.s.visible = visible && f.life > 0;
        } else if (visible && wait <= 0) {
          wait = 0.6 / sparks.length;
          f.max = f.life = 0.4 + Math.random() * 0.35;
          f.size = (rarity === "lendario" || rarity === "mitico" ? 0.45 : 0.25) + Math.random() * 0.2;
          f.vx = (Math.random() - 0.5) * 0.6;
          f.vz = (Math.random() - 0.5) * 0.6;
          point(f.s.position);
          f.s.visible = true;
        }
      }
    },
    dispose() {
      parent.remove(holder);
      for (const s of [halo, ...sparks.map((f) => f.s)]) if (s) root.remove(s);
      for (const m of materials) m.dispose(); // geometria e texturas são do modelo original
    },
  };
}

// ---------- mendigo ----------

// pedaço de pau de quem não tem arma (compartilhado entre os heróis)
const stickGeo = new THREE.CylinderGeometry(0.085, 0.05, 1.3, 6).translate(0, 0.4, 0);
const stickMat = new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 1, flatShading: true });

// cor do material numa peça do corpo (cada peça do modelo tem o seu material)
interface Paint {
  color: { value: THREE.Color };
  strength: { value: number };
}

// deixa a roupa desbotada e marrom de sujeira (`dirt.value`: 1 = encardido, 0 = limpo) e permite pintar
// cada peça com a cor do material equipado nela. Devolve a tinta de cada material
function addDirt(materials: THREE.MeshStandardMaterial[], dirt: { value: number }) {
  const paints = new Map<THREE.Material, Paint>();
  for (const mat of materials) {
    const paint: Paint = { color: { value: new THREE.Color() }, strength: { value: 0 } };
    paints.set(mat, paint);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uDirt = dirt;
      shader.uniforms.uPaint = paint.color;
      shader.uniforms.uPaintStrength = paint.strength;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uDirt;\nuniform vec3 uPaint;\nuniform float uPaintStrength;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            float claro = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            vec3 trapo = vec3(0.62, 0.47, 0.30) * (claro * 0.75 + 0.015);
            diffuseColor.rgb = mix(diffuseColor.rgb, trapo, uDirt * 0.85);
            ${TINT_GLSL("uPaint", "uPaintStrength", "claro")}
          }`,
        );
    };
    mat.customProgramCacheKey = () => "mendigo";
    mat.needsUpdate = true;
  }
  return paints;
}

// que equipamento cobre cada peça do modelo (pelo nome dela)
const BODY_PARTS: [RegExp, BodySlot][] = [
  [/_(Helmet|Hat)/, "cabeca"],
  [/_(Body|Cape)/, "peito"],
  [/_Arm(Left|Right)/, "luvas"],
  [/_Leg(Left|Right)/, "botas"],
];

/**
 * Controla a aparência do herói `model` pelo equipamento. `root` = grupo do herói (onde ficam brilho e faíscas),
 * `materials` = materiais do corpo. Nada muda até o primeiro `set` (o mercador continua como o modelo vem).
 */
export function createHeldItems(root: THREE.Object3D, model: THREE.Object3D, materials: THREE.MeshStandardMaterial[]) {
  const dirt = { value: 0 };
  let stick: THREE.Mesh | undefined;
  let applied: string | undefined;
  // peças de roupa que só aparecem com equipamento
  const parts: { o: THREE.Object3D; slot: "cabeca" | "peito" }[] = [];
  model.traverse((o) => {
    if (/_(Helmet|Hat)$/.test(o.name)) parts.push({ o, slot: "cabeca" });
    else if (/_Cape$/.test(o.name)) parts.push({ o, slot: "peito" });
  });
  const bones: Record<HandSlot, THREE.Object3D | undefined> = {
    arma: model.getObjectByName("handslotr"),
    secundaria: model.getObjectByName("handslotl"),
  };
  const chest = model.getObjectByName("chest");
  // armas e escudos que o modelo já traz nas mãos: ninguém começa com eles
  const builtIn = [...(bones.arma?.children ?? []), ...(bones.secundaria?.children ?? [])];
  const current: Partial<Record<HandSlot, { key: string; piece: Piece }>> = {};
  // malhas do corpo que mudam de cor conforme o material
  const painted: { material: THREE.Material; slot: BodySlot }[] = [];
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const part = BODY_PARTS.find(([name]) => name.test(o.name) || name.test(o.parent?.name ?? ""));
    if (part) painted.push({ material: mesh.material as THREE.Material, slot: part[1] });
  });
  let paints = new Map<THREE.Material, Paint>();

  return {
    set(held: PlayerState["held"]) {
      const state = JSON.stringify(held);
      if (state === applied) return;
      if (applied === undefined) {
        paints = addDirt(materials, dirt);
        for (const o of builtIn) o.visible = false;
        if (bones.arma) bones.arma.add((stick = new THREE.Mesh(stickGeo, stickMat)));
        if (stick) stick.castShadow = true;
      }
      applied = state;
      dirt.value = held.peito ? 0 : 1;
      for (const part of parts) part.o.visible = !!held[part.slot];
      for (const { material, slot } of painted) {
        const paint = paints.get(material);
        if (!paint) continue;
        const color = materialColor(held.parts?.[slot]);
        if (color !== undefined) paint.color.value.setHex(color);
        paint.strength.value = color === undefined ? 0 : 0.78;
      }
      for (const slot of ["arma", "secundaria"] as const) {
        const item = held[slot];
        const key = item ? `${item.model}|${item.rarity}|${item.upgrade ?? 0}|${item.material ?? ""}` : "";
        if ((current[slot]?.key ?? "") === key) continue;
        current[slot]?.piece.dispose();
        delete current[slot];
        const parent = item?.model === "quiver" ? chest : bones[slot];
        if (item && parent) {
          const piece = createPiece(root, parent, slot, item.model, item.rarity, item.upgrade ?? 0, item.material);
          if (piece) current[slot] = { key, piece };
        }
      }
      if (stick) stick.visible = !current.arma;
    },
    update(t: number, dt: number, visible: boolean) {
      if (!current.arma && !current.secundaria) return;
      root.updateMatrixWorld(true);
      current.arma?.piece.update(t, dt, visible);
      current.secundaria?.piece.update(t, dt, visible);
    },
    dispose() {
      current.arma?.piece.dispose();
      current.secundaria?.piece.dispose();
    },
  };
}
