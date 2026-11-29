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
  // Zona 1
  slime({ rock, gem, horn }) {
    rock("Head", [0, .29, .39], [.21, .21, .10], 0xa52362);
    gem("Head", [0, .31, .47], [.13, .17, .08], 0xffa1ce);
    horn("Head3", [-.08, .90, -.04], [-.17, 1.05, -.04], [-.31, 1.10, -.02], .085, 0xf24c9f);
    rock("Head3", [-.30, 1.08, -.02], [.095, .07, .08], 0xf776b6);
    for (const { sign } of sides) rock("Head", [sign * .39, .15, .08], [.16, .11, .19], 0xe34b9b);
  },
  gosma({ gem, spike }) {
    spike("Head3", [0, .72, -.04], [.02, 1.02, -.09], .14, 0xc6ea49);
    for (const { sign } of sides) {
      spike("Head2", [sign * .27, .57, -.04], [sign * .46, .76, -.07], .10, 0xa9d534);
      spike("Head", [sign * .36, .35, .04], [sign * .57, .44, .09], .095, 0x8db92b);
    }
    gem("Head", [0, .23, .45], [.12, .11, .07], 0xb5e13a);
  },
  cogumelinho({ rock }) {
    for (const { sign } of sides) {
      rock("Head2", [sign * .27, .71, .22], [.11, .079, .105], ivory);
      rock("Head3", [sign * .16, .93, -.09], [.09, .06, .078], 0xf4deb3);
      rock("Body", [sign * .255, .18, .08], [.108, .115, .105], 0xc58751);
    }
    rock("Head3", [-.03, .88, .23], [.101, .085, .095], ivory);
  },
  rato({ rock, spike }) {
    for (const { sign } of sides) {
      rock("Head", [sign * .049, .257, .395], [.047, .074, .027], 0x67392d, -sign * .31);
      rock("Head", [sign * .054, .265, .411], [.031, .052, .018], 0xd4856c, -sign * .31);
      spike("Head", [sign * .023, .162, .464], [sign * .022, .102, .486], .016, ivory);
    }
    for (const [at, to] of [
      [[0, .251, -.04], [0, .28, -.151]],
      [[0, .269, .06], [0, .315, -.055]],
      [[0, .268, .17], [0, .328, .07]],
    ] as [Point, Point][]) spike("Back", at, to, .047, 0x875439);
  },
  vespa({ rock, horn, spike }) {
    for (const { sign, bone } of sides) {
      horn("Head", [.241, .609, sign * .115], [.325, .736, sign * .17], [.436, .73, sign * .21], .026, 0x3c282e);
      rock("Thorax", [-.034, .518, sign * .086], [.113, .086, .041], 0xcc8c23);
      spike("Wing" + bone, [-.19, .551, -sign * .165], [-.40, .497, -sign * .258], .021, 0xf0d695);
    }
    spike("Sting", [-.017, .059, -.015], [.106, .014, -.023], .054, 0xc18e3b);
  },
  // Zona 2
  goblin({ rock, gem, spike }) {
    rock("Head3", [0, .78, -.04], [.31, .20, .28], 0x674339);
    gem("Head3", [0, .84, .22], [.14, .12, .08], 0x875344);
    for (const { sign } of sides) {
      rock("Head", [sign * .28, .28, .04], [.16, .12, .145], iron, -sign * .34);
      spike("Head", [sign * .29, .33, .04], [sign * .422, .47, .04], .057, ivory);
    }
  },
  aranha({ rock, gem, horn }) {
    rock("Abdomen", [0, .23, -.275], [.18, .155, .20], 0x563363);
    gem("Abdomen", [0, .358, -.271], [.083, .071, .13], 0xbb4fcb);
    for (const { sign, bone } of sides) {
      gem("Abdomen", [sign * .132, .28, -.261], [.067, .083, .139], 0x784792, sign * .5);
      horn("Head", [sign * .09, .17, .196], [sign * .118, .125, .276], [sign * .063, .090, .335], .04, ivory);
      rock("FrontLeg" + bone, [sign * .153, .20, .059], [.075, .069, .079], 0x785187);
    }
  },
  cogumelo({ rock, spike }) {
    for (const { sign } of sides) {
      rock("Head2", [sign * .31, .68, .18], [.12, .11, .12], ivory);
      rock("Head3", [sign * .17, .92, -.13], [.11, .098, .103], ivory);
      rock("Head", [sign * .25, .33, .1], [.15, .15, .12], 0x776945);
      spike("Head", [sign * .29, .35, .13], [sign * .4, .52, .15], .071, ivory);
    }
    rock("Head3", [0, .95, .124], [.12, .082, .108], 0xf2d9a3);
  },
  cobra({ gem, horn }) {
    for (const { sign } of sides) {
      gem("Head", [sign * .13, .738, -.038], [.103, .165, .06], 0x3b9462, -sign * .44);
      gem("Head", [sign * .206, .807, -.048], [.072, .112, .034], 0xa3b958, -sign * .52);
      horn("Head", [sign * .09, .884, -.035], [sign * .12, 1.008, -.072], [sign * .153, 1.069, -.13], .047, ivory);
    }
    gem("Head", [0, .926, .072], [.064, .055, .074], 0x548f4d);
  },
  esqueleto({ rock, gem, spike }) {
    for (const { sign, kay } of sides) {
      const bone = "upperarm" + kay;
      rock(bone, [sign * .173, .545, .018], [.105, .087, .123], 0x5a6571, sign * .24);
      spike(bone, [sign * .185, .583, .01], [sign * .23, .68, .013], .045, ivory);
    }
    gem("chest", [0, .47, .157], [.12, .118, .038], 0x97704a);
    gem("chest", [0, .476, .195], [.041, .047, .018], 0x55cdd6);
  },
  slime_grande({ rock, gem, spike }) {
    for (const { sign } of sides) {
      rock("Head", [sign * .35, .18, .08], [.18, .146, .21], 0x71a42b);
      gem("Head2", [sign * .32, .5, .18], [.13, .14, .11], 0x8bbf37);
      spike("Head2", [sign * .36, .48, .14], [sign * .52, .68, .21], .098, 0xc8d67b);
    }
    gem("Head", [0, .255, .429], [.19, .153, .11], 0xb4d745);
  },
  fantasma({ horn, gem, spike }) {
    horn("Head", [0, .833, -.095], [0, .966, -.182], [0, 1.057, -.31], .128, 0xa3d8e3);
    for (const { sign, bone } of sides) {
      gem("Head", [sign * .142, .622, -.009], [.075, .227, .067], 0x77b3c4, -sign * .23);
      spike("UpperArm" + bone, [sign * .222, .385, -.115], [sign * .318, .16, -.236], .083, 0x78b8c9);
    }
    spike("Body2", [-.02, .25, -.185], [-.21, .085, -.25], .073, 0x5caebf);
  },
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
  rei_cogumelo({ rock, gem, spike, taper }) {
    taper("Head", [0, .907, -.045], [0, 1.01, -.045], .142, .158, gold);
    spike("Head", [0, .982, .036], [0, 1.229, .021], .112, gold);
    gem("Head", [0, 1.094, .111], [.061, .088, .026], 0xb63b32);
    for (const { sign, bone } of sides) {
      spike("Head", [sign * .11, .983, -.037], [sign * .20, 1.16, -.065], .066, gold);
      rock("Head", [sign * .219, .856, .132], [.092, .069, .079], ivory);
      rock("UpperArm" + bone, [sign * .166, .465, -.121], [.149, .117, .125], 0x895436);
      taper("UpperArm" + bone, [sign * .201, .485, -.126], [sign * .219, .58, -.13], .034, .036, ivory);
      rock("UpperArm" + bone, [sign * .219, .586, -.13], [.10, .056, .087], 0xc94e2a);
    }
  },
  golem_ancestral({ rock, gem, taper }) {
    for (const { sign, bone } of sides) {
      const shoulder = "Wing2" + bone;
      rock(shoulder, [sign * .257, .252, -.086], [.137, .159, .12], 0x6e7460);
      rock(shoulder, [sign * .265, .352, -.101], [.108, .076, .104], 0x829638);
      taper(shoulder, [sign * .241, .32, -.151], [sign * .232, .515, -.174], .069, .053, 0x666b5c);
      rock(shoulder, [sign * .232, .514, -.169], [.079, .045, .063], 0x858c70);
      gem(shoulder, [sign * .266, .259, .019], [.071, .07, .036], 0xa8bf43);
    }
    rock("Head", [0, .375, .076], [.131, .128, .055], 0x5e664f);
    gem("Head", [0, .375, .135], [.084, .102, .038], 0xb3cb4f);
  },
  dragao_anciao({ horn, spike, gem, rock }) {
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .118, .511, -.018], [sign * .177, .646, -.081], [sign * .25, .697, -.172], .074, ivory);
      rock("Wing2" + bone, [sign * .237, .366, -.126], [.104, .075, .102], 0x774d42);
      gem("Wing2" + bone, [sign * .273, .345, -.086], [.101, .048, .116], 0xc46b40, -sign * .32);
      spike("Wing3" + bone, [sign * .33, .374, -.147], [sign * .439, .506, -.222], .059, ivory);
      spike("Head", [sign * .099, .36, .096], [sign * .138, .291, .188], .038, ivory);
    }
    spike("Torso", [0, .308, -.101], [0, .446, -.222], .092, 0xba5136);
    spike("Neck", [0, .415, -.083], [0, .545, -.19], .069, 0xc65b38);
  },
  lorde_demonio({ rock, gem, horn, spike }) {
    for (const { sign, bone } of sides) {
      horn("Head", [sign * .165, .732, -.078], [sign * .289, .849, -.103], [sign * .326, .986, -.151], .084, 0x6942a3);
      const arm = "UpperArm" + bone;
      rock(arm, [sign * .184, .541, -.164], [.158, .127, .147], gold, sign * .31);
      rock(arm, [sign * .204, .583, -.163], [.115, .099, .11], 0x563873, sign * .33);
      spike(arm, [sign * .213, .624, -.169], [sign * .365, .778, -.21], .067, ivory);
      gem("LowerArm" + bone, [sign * .337, .294, -.11], [.093, .115, .067], 0x9050bc, sign * .32);
    }
    rock("Torso", [.01, .525, -.012], [.144, .13, .062], 0x573d80);
    gem("Torso", [.01, .534, .044], [.097, .124, .048], 0xbd76e7);
  },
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
