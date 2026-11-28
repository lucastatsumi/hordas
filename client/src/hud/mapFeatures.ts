// Dono: C — Fuzy (HUD / mapa)
// Registro do cenário para o minimapa e o mapa grande (tecla M).
// O servidor não manda o cenário (é só enfeite, sorteado no cliente com semente), então quem monta o
// cenário 3D (render/stage.ts) avisa aqui onde ficou cada coisa. Coordenadas em PIXELS do servidor (0..3000).
// Mexeu no cenário? Continue chamando addMapFeature para o mapa mostrar lagos, ruínas, trilhas e bosques.

export type MapFeature =
  | { kind: "lago"; x: number; y: number; rx: number; ry: number }
  | { kind: "ruina"; x: number; y: number; r: number }
  | { kind: "trilha"; trail: number; x: number; y: number } // pontos de uma mesma trilha (ligados no mapa)
  | { kind: "bosque"; x: number; y: number; r: number };

const features: MapFeature[] = [];
let version = 0;

export function addMapFeature(f: MapFeature) {
  features.push(f);
  version++;
}

export const mapFeatures = (): readonly MapFeature[] => features;
// muda sempre que algo é registrado (o mapa redesenha o fundo)
export const mapFeaturesVersion = () => version;
