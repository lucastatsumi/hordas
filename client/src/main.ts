// Dono: Amigo C (cliente / visual)
// Tela inicial (escolha de herói + carregamento dos modelos .glb) -> jogo
import { Game } from "./game";
import { loadAssets } from "./render/assets";
import { ALL_MODEL_FILES } from "./render/gltfModels";
import { SCENERY_FILES } from "./render/scenery";
import { showHeroSelect } from "./ui/heroSelect";
import { watchGameVersion } from "./version";

const app = document.getElementById("app")!;
watchGameVersion(document.querySelector<HTMLButtonElement>("#game-update")!);

let progress: (done: number, total: number) => void = () => {};
const loading = loadAssets([...ALL_MODEL_FILES, ...SCENERY_FILES], (d, t) => progress(d, t));

// `?vitrine`: só os monstros, sem servidor (para conferir modelos e animações)
if (new URLSearchParams(location.search).has("vitrine")) {
  void loading.then(() => import("./render/vitrine")).then((v) => v.startShowcase(app));
} else {
  void showHeroSelect(app, loading, (cb) => (progress = cb)).then((login) => new Game(app, login));
}
