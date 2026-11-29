// Dono: C — Fuzy (cliente 3D)
// Vitrine dos monstros (só para desenvolvimento): abra o jogo com `?vitrine` na URL.
// Mostra todos os tipos lado a lado, sem servidor, e fica repetindo: andar, levar dano, atacar, morrer e renascer.
// Serve para conferir modelo, cores, barra de vida e animações sem precisar achar o bicho no mapa.
import * as THREE from "three";
import { ENEMY_MODELS } from "./gltfModels";
import { createEnemyModel, type Model } from "./models";

// raio (px do servidor) de cada tipo, só para o tamanho ficar parecido com o do jogo
const RADIUS: Record<string, number> = {
  slime: 14, gosma: 15, cogumelinho: 13, rato: 11, vespa: 10, goblin: 13, aranha: 14, cogumelo: 14, cobra: 13,
  esqueleto: 14, slime_grande: 24, fantasma: 14, esqueleto_guerreiro: 16, esqueleto_ladino: 14, esqueleto_mago: 14,
  caveira: 13, diabrete: 15, orc: 20, golem: 26, yeti: 24, dragaozinho: 18,
  rei_cogumelo: 28, golem_ancestral: 28, dragao_anciao: 28, lorde_demonio: 28,
};
const BOSSES = new Set(["rei_cogumelo", "golem_ancestral", "dragao_anciao", "lorde_demonio"]);

export function startShowcase(app: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(2, devicePixelRatio));
  renderer.shadowMap.enabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  app.appendChild(renderer.domElement);
  (window as unknown as { vitrine: unknown }).vitrine = { renderer }; // para inspecionar no console

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9fd3ff);
  scene.add(new THREE.HemisphereLight(0xdff1ff, 0x5a7d3a, 1.4));
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
  sun.position.set(10, 20, 8);
  sun.castShadow = true;
  sun.shadow.camera.left = sun.shadow.camera.bottom = -30;
  sun.shadow.camera.right = sun.shadow.camera.top = 30;
  scene.add(sun);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x6fae4a, roughness: 1 }),
  );
  ground.receiveShadow = true;
  scene.add(ground);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 300);
  const resize = () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  const types = Object.keys(ENEMY_MODELS);
  const cols = 7;
  const gap = 4.2;
  const rows = Math.ceil(types.length / cols);
  camera.position.set(0, rows * gap * 1.55, rows * gap * 1.25);
  camera.lookAt(0, 0, 0);

  type Slot = { type: string; x: number; z: number; model: Model; hp: number; max: number; next: number; dying: number };
  const slots: Slot[] = types.map((type, i) => {
    const x = ((i % cols) - (cols - 1) / 2) * gap;
    const z = (Math.floor(i / cols) - (rows - 1) / 2) * gap;
    return { type, x, z, model: spawn(type, x, z), hp: 100, max: 100, next: 1 + Math.random() * 2, dying: 0 };
  });
  function spawn(type: string, x: number, z: number) {
    const m = createEnemyModel(type, RADIUS[type] ?? 14, type === "orc", BOSSES.has(type));
    m.root.position.set(x, 0, z);
    m.setHealth?.(100);
    scene.add(m.root);
    return m;
  }

  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => {
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    for (const s of slots) {
      if (s.dying > 0) {
        s.dying -= dt;
        s.model.animate(t, dt, 0);
        if (s.dying <= 0) {
          scene.remove(s.model.root);
          s.model.dispose();
          s.model = spawn(s.type, s.x, s.z);
          s.hp = s.max;
        }
        continue;
      }
      const walking = Math.sin(t * 0.5 + s.x) > 0.2;
      s.model.root.rotation.y = Math.sin(t * 0.3 + s.z) * 0.6;
      s.model.animate(t, dt, walking ? 4 : 0);
      s.next -= dt;
      if (s.next > 0) continue;
      s.next = 0.9 + Math.random() * 1.6;
      const roll = Math.random();
      if (roll < 0.3) s.model.enemyAttack?.();
      else {
        s.hp -= 18 + Math.random() * 14;
        s.model.flash();
        s.model.setHealth?.(Math.max(0, s.hp));
        if (s.hp <= 0) s.dying = s.model.die?.() ?? 0.5;
      }
    }
    renderer.render(scene, camera);
  });
}
