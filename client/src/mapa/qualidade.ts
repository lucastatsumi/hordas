// Dono: C — Fuzy (visual)
// Opção de qualidade gráfica do mapa. "alta" liga o que é mais pesado (bloom, vinheta, sombras 2048, antisserrilhado no pós).
// Escolha: ?qualidade=baixa na URL, ou F8 durante o jogo (fica salvo no navegador).
export type Qualidade = "alta" | "baixa";

const KEY = "qualidade";
const ouvintes: ((q: Qualidade) => void)[] = [];

function inicial(): Qualidade {
  const daUrl = new URLSearchParams(location.search).get(KEY);
  if (daUrl === "alta" || daUrl === "baixa") return daUrl;
  try {
    const salvo = localStorage.getItem(KEY);
    if (salvo === "alta" || salvo === "baixa") return salvo;
  } catch {
    // sem localStorage: usa o padrão
  }
  return "alta";
}

export let QUALIDADE: Qualidade = inicial();

export function setQualidade(q: Qualidade) {
  QUALIDADE = q;
  try {
    localStorage.setItem(KEY, q);
  } catch {
    // tudo bem não salvar
  }
  for (const fn of ouvintes) fn(q);
}

/** Chama `fn` agora e toda vez que a qualidade mudar. */
export function aoMudarQualidade(fn: (q: Qualidade) => void) {
  ouvintes.push(fn);
  fn(QUALIDADE);
}

// F8 alterna alta/baixa
window.addEventListener("keydown", (e) => {
  if (e.code !== "F8") return;
  e.preventDefault();
  setQualidade(QUALIDADE === "alta" ? "baixa" : "alta");
  console.info(`[luz] qualidade: ${QUALIDADE}`);
});
