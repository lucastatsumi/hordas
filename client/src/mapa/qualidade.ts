// Dono: C — Fuzy (cliente / visual)
// Nível de qualidade gráfica do mapa. Coisas pesadas ficam atrás disso.
// Dá para forçar pela URL (?q=baixa) ou no console: localStorage.setItem("qualidade", "baixa").
export type Qualidade = "baixa" | "media" | "alta";

function ler(): Qualidade {
  const valido = (v: string | null): v is Qualidade => v === "baixa" || v === "media" || v === "alta";
  try {
    const url = new URLSearchParams(location.search).get("q");
    if (valido(url)) return url;
    const salvo = localStorage.getItem("qualidade");
    if (valido(salvo)) return salvo;
  } catch {
    // sem localStorage (aba anônima etc.): usa o padrão
  }
  return "alta";
}

export const QUALIDADE: Qualidade = ler();
