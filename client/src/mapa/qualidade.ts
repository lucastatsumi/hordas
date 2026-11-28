// Dono: C — Fuzy (cliente 3D)
// Nível de qualidade gráfica do mapa. Coisas pesadas (muita grama, vento...) olham isto.
// Para testar outro nível no navegador: localStorage.qualidade = "baixa" (ou "media"/"alta") e recarregue.
export type Qualidade = "baixa" | "media" | "alta";

function lerQualidade(): Qualidade {
  try {
    const q = localStorage.getItem("qualidade");
    if (q === "baixa" || q === "media" || q === "alta") return q;
  } catch {
    // sem localStorage (aba privada etc.): usa o padrão
  }
  return "alta";
}

export const QUALIDADE: Qualidade = lerQualidade();
