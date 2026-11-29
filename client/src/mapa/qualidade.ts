// Dono: C — Fuzy (visual)
// Qualidade gráfica do mapa (um só lugar para todos os módulos de client/src/mapa/).
//  - "alta":  bloom + vinheta, sombras 2048, tela retina, grama/flores cheias, vento, todas as partículas
//  - "media": bloom + vinheta (pós em 75% da resolução, sem MSAA), sombras 1024, sem retina, ~60% da grama, menos partículas
//  - "baixa": sem pós-processamento, sombras 1024, ~30% da grama, sem vento, quase sem partículas
// Escolha: ?qualidade=baixa|media|alta na URL (também aceita ?q=), ou F8 durante o jogo (alta → media → baixa).
// Fica salvo no navegador (localStorage "qualidade").
// Quem só lê QUALIDADE na criação (resolução do terreno) usa o valor do carregamento; o resto escuta aoMudarQualidade.
export type Qualidade = "baixa" | "media" | "alta";

const KEY = "qualidade";
const NIVEIS: Qualidade[] = ["alta", "media", "baixa"];
const valido = (v: string | null): v is Qualidade => v === "baixa" || v === "media" || v === "alta";
const ouvintes: ((q: Qualidade) => void)[] = [];

function salvar(q: Qualidade) {
  try {
    localStorage.setItem(KEY, q);
  } catch {
    // sem localStorage (aba anônima etc.): tudo bem não salvar
  }
}

function inicial(): Qualidade {
  try {
    const url = new URLSearchParams(location.search);
    const daUrl = url.get("qualidade") ?? url.get("q");
    if (valido(daUrl)) {
      salvar(daUrl);
      return daUrl;
    }
  } catch {
    // sem location (teste fora do navegador)
  }
  try {
    const salvo = localStorage.getItem(KEY);
    if (valido(salvo)) return salvo;
  } catch {
    // sem localStorage: usa o padrão
  }
  return "alta";
}

export let QUALIDADE: Qualidade = inicial();

/** 0 = baixa, 1 = media, 2 = alta (bom para tabelas: [baixa, media, alta][nivel]). */
export const nivel = (q: Qualidade = QUALIDADE) => (q === "baixa" ? 0 : q === "media" ? 1 : 2);

/** Escolhe um valor por qualidade. */
export const porQualidade = <T>(baixa: T, media: T, alta: T, q: Qualidade = QUALIDADE): T => [baixa, media, alta][nivel(q)];

export function setQualidade(q: Qualidade) {
  if (q === QUALIDADE) return;
  QUALIDADE = q;
  salvar(q);
  for (const fn of ouvintes) fn(q);
}

/** Chama `fn` agora e toda vez que a qualidade mudar. */
export function aoMudarQualidade(fn: (q: Qualidade) => void) {
  ouvintes.push(fn);
  fn(QUALIDADE);
}

// F8 alterna alta → media → baixa → alta
if (typeof window !== "undefined") {
  window.addEventListener("keydown", (e) => {
    if (e.code !== "F8") return;
    e.preventDefault();
    setQualidade(NIVEIS[(NIVEIS.indexOf(QUALIDADE) + 1) % NIVEIS.length]);
    console.info(`[mapa] qualidade: ${QUALIDADE}`);
  });
}
