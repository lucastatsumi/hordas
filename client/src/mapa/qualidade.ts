// Dono: C — Fuzy (visual)
// Qualidade gráfica do mapa: "baixa" | "media" | "alta".
// Escolha por URL (?qualidade=baixa) ou localStorage ("qualidade"). Padrão: alta.
export type Qualidade = "baixa" | "media" | "alta";

function lerQualidade(): Qualidade {
  const ok = (v: string | null): v is Qualidade => v === "baixa" || v === "media" || v === "alta";
  const daUrl = new URLSearchParams(location.search).get("qualidade");
  if (ok(daUrl)) return daUrl;
  try {
    const salva = localStorage.getItem("qualidade");
    if (ok(salva)) return salva;
  } catch {
    // sem localStorage: usa o padrão
  }
  return "alta";
}

export const QUALIDADE: Qualidade = lerQualidade();
