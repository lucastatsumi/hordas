import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type AddPart = (bone: string, geometry: THREE.BufferGeometry, color: number) => void;

// Coordenadas da pose de repouso: origem no centro da base, unidades pela maior dimensão do GLB.
function tools(add: AddPart) {
  const rock = (bone: string, at: Point, size: Point, color: number, angle = 0) => {
    const geometry = new THREE.IcosahedronGeometry(1, 0);
    geometry.scale(...size).rotateZ(angle).translate(...at);
    add(bone, geometry, color);
  };
  const gem = (bone: string, at: Point, size: Point, color: number, angle = 0) => {
    const geometry = new THREE.OctahedronGeometry(1, 0);
    geometry.scale(...size).rotateZ(angle).translate(...at);
    add(bone, geometry, color);
  };
  const taper = (bone: string, start: Point, end: Point, base: number, tip: number, color: number) => {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = to.clone().sub(from);
    const rotation = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, direction.clone().normalize());
    const geometry = new THREE.CylinderGeometry(tip, base, direction.length(), 5);
    geometry.applyQuaternion(rotation).translate(...from.lerp(to, 0.5).toArray());
    add(bone, geometry, color);
  };
  const spike = (bone: string, start: Point, end: Point, radius: number, color: number) => {
    taper(bone, start, end, radius, 0, color);
  };
  const horn = (bone: string, start: Point, bend: Point, tip: Point, radius: number, color: number) => {
    taper(bone, start, bend, radius, radius * 0.57, color);
    spike(bone, bend, tip, radius * 0.61, color);
  };
  return { rock, gem, taper, spike, horn };
}

type Sculpt = (shape: ReturnType<typeof tools>) => void;
const sides = [{ sign: 1, bone: "L", kay: "l" }, { sign: -1, bone: "R", kay: "r" }] as const;
const ivory = 0xe8cb94;
const iron = 0x778798;
const gold = 0xdca454;

// Cada detalhe se prende ao osso que move a região. A forma do piso e a normalização
// continuam vindo do modelo original, inclusive para as criaturas que flutuam.
const sculpts: Record<string, Sculpt> = {
  // Zona 1: malhas refeitas inteiras em remake/zona1.ts
  // Zona 2: malhas refeitas inteiras em remake/zona2.ts e remake/esqueletos.ts
  // Zona 3
  esqueleto_guerreiro({ rock, gem, spike }) {
    for (const { sign, kay } of sides) {
      const arm = "upperarm" + kay;
      rock(arm, [sign * .155, .467, .012], [.124, .105, .132], gold, sign * .26);
      rock(arm, [sign * .169, .505, .009], [.10, .075, .10], 0x617380, sign * .26);
      spike(arm, [sign * .166, .53, .013], [sign * .229, .669, -.018], .061, ivory);
    }
    gem("head", [0, .941, -.04], [.059, .13, .149], 0xa03941, -.16);
    gem("chest", [0, .429, .163], [.132, .104, .052], gold);
  },
  esqueleto_ladino({ rock, spike, gem }) {
    for (const { sign, kay } of sides) {
      const arm = "upperarm" + kay;
      rock(arm, [sign * .167, .507, .005], [.107, .069, .108], 0x874a43, sign * .4);
      spike(arm, [sign * .163, .521, -.028], [sign * .282, .609, -.127], .059, 0xbf8052);
      gem("lowerarm" + kay, [sign * .257, .478, .048], [.087, .062, .046], 0x634236, sign * .29);
    }
    spike("head", [0, .887, -.08], [0, 1.057, -.246], .115, 0x8e3c49);
    gem("head", [0, .802, .167], [.052, .075, .029], 0xb38158);
  },
  esqueleto_mago({ rock, gem, spike }) {
    rock("head", [0, .88, .12], [.118, .119, .087], gold);
    gem("head", [0, .932, .184], [.075, .18, .069], 0xa764d3);
    for (const { sign, kay } of sides) {
      const arm = "upperarm" + kay;
      rock(arm, [sign * .168, .45, .00], [.095, .09, .08], gold, sign * .36);
      spike(arm, [sign * .168, .476, 0], [sign * .272, .584, -.05], .063, 0x9052bd);
    }
    gem("chest", [0, .456, .123], [.085, .10, .039], 0xc078e2);
  },
  caveira({ horn, gem, spike }) {
    horn("Head", [0, .704, -.115], [-.05, .858, -.159], [.048, 1.05, -.257], .114, 0x52d6db);
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .13, .59, -.06], [sign * .247, .73, -.09], [sign * .231, .87, -.19], .083, 0x4dbec8);
      spike("LowerArm" + bone, [sign * .386, .207, -.081], [sign * .51, .14, -.17], .061, 0x52cbd0);
    }
    gem("Head", [0, .663, .118], [.056, .104, .034], 0x37aeba);
  },
  diabrete({ horn, rock, spike }) {
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .103, .521, -.047], [sign * .163, .642, -.074], [sign * .22, .71, -.17], .064, 0x56333e);
      rock("Wing2" + bone, [sign * .287, .355, -.136], [.081, .062, .073], 0x703a37);
      spike("Wing2" + bone, [sign * .29, .386, -.145], [sign * .385, .519, -.197], .052, 0xc76947);
    }
  },
  orc({ rock, spike, gem }) {
    for (const { sign, bone } of sides) {
      const arm = "UpperArm" + bone;
      rock(arm, [sign * .193, .555, -.098], [.14, .105, .143], iron, sign * .28);
      spike(arm, [sign * .203, .602, -.108], [sign * .284, .733, -.139], .065, ivory);
      rock("LowerArm" + bone, [sign * .346, .303, -.124], [.097, .092, .077], 0x654437);
    }
    gem("Torso", [.018, .468, .056], [.104, .13, .051], 0xa77a4f);
    gem("Torso", [.018, .471, .101], [.044, .063, .021], ivory);
  },
  golem({ rock, gem }) {
    for (const { sign, bone } of sides) {
      const wing = "Wing2" + bone;
      rock(wing, [sign * .243, .168, -.073], [.12, .15, .118], 0x625956, -sign * .25);
      gem(wing, [sign * .245, .171, .028], [.10, .087, .042], 0xd77139, -sign * .41);
    }
    gem("Head", [0, .215, .083], [.103, .112, .051], 0xe7873c);
    rock("Head", [0, .275, .014], [.12, .072, .11], 0x6c615b);
  },
  yeti({ rock, horn, gem }) {
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .119, .745, -.025], [sign * .205, .852, -.051], [sign * .219, .963, -.113], .071, 0x428fae);
      rock("UpperArm" + bone, [sign * .199, .476, -.112], [.147, .132, .12], 0xcbd9e3, sign * .34);
      gem("LowerArm" + bone, [sign * .335, .286, -.065], [.109, .117, .069], 0x54a9c5, sign * .21);
    }
    rock("Head", [0, .78, .02], [.115, .102, .13], 0xebedf1);
  },
  dragaozinho({ horn, spike, gem }) {
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .102, .524, -.018], [sign * .148, .62, -.059], [sign * .171, .66, -.111], .054, ivory);
      gem("Wing2" + bone, [sign * .32, .335, -.111], [.114, .053, .089], 0xb76534, sign * .2);
      spike("Wing2" + bone, [sign * .34, .346, -.137], [sign * .44, .475, -.192], .041, ivory);
    }
    spike("Neck", [0, .416, -.079], [0, .521, -.176], .061, 0xe18b49);
  },
  // Chefes
  // chefes: malhas refeitas inteiras em remake/ (os detalhes antigos não encaixam mais)
};

type Details = { geometry: THREE.BufferGeometry; bones: string[] };
const cache = new Map<string, Details>();
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, flatShading: true });

function buildDetails(root: THREE.Object3D, size: number, sculpt: Sculpt): Details {
  const bounds = new THREE.Box3().setFromObject(root, true);
  const center = bounds.getCenter(new THREE.Vector3());
  center.y = bounds.min.y;
  const transform = root.matrixWorld.clone().invert()
    .multiply(new THREE.Matrix4().makeTranslation(...center.toArray()))
    .scale(new THREE.Vector3(size, size, size));
  const geometries: THREE.BufferGeometry[] = [];
  const bones: string[] = [];

  sculpt(tools((bone, part, hex) => {
    if (!bones.includes(bone)) bones.push(bone);
    const joint = bones.indexOf(bone);
    const geometry = part.index ? part.toNonIndexed() : part;
    geometry.applyMatrix4(transform);
    const vertices = geometry.getAttribute("position").count;
    const indices = new Uint16Array(vertices * 4);
    const weights = new Float32Array(vertices * 4);
    const colors = new Float32Array(vertices * 3);
    const color = new THREE.Color(hex);
    for (let vertex = 0; vertex < vertices; vertex++) {
      indices[vertex * 4] = joint;
      weights[vertex * 4] = 1;
      color.toArray(colors, vertex * 3);
    }
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometries.push(geometry);
  }));

  return { geometry: mergeGeometries(geometries), bones };
}

/** Um draw por monstro, com geometria compartilhada. Os ossos vêm da instância já clonada. */
export function addEnemyDetails(
  type: string,
  { root, size, materials }: { root: THREE.Object3D; size: number; materials: THREE.MeshStandardMaterial[] },
) {
  const sculpt = sculpts[type];
  if (!sculpt) return;
  root.updateMatrixWorld(true);
  let details = cache.get(type);
  if (!details) {
    details = buildDetails(root, size, sculpt);
    cache.set(type, details);
  }
  const bones = details.bones.map((name) => root.getObjectByName(name));
  if (!bones.every((bone): bone is THREE.Bone => bone instanceof THREE.Bone)) return;

  const skin = new THREE.Skeleton(bones);
  const surface = material.clone();
  const mesh = new THREE.SkinnedMesh(details.geometry, surface);
  mesh.name = "MobDetails";
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.bind(skin);
  materials.push(surface);
  return skin;
}
