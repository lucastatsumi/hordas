declare const __GAME_VERSION__: string | null;
export const GAME_VERSION = __GAME_VERSION__;

// Intervalo da checagem com a aba visível (o aviso aparece em até ~20 s depois do deploy).
const CHECK_INTERVAL_MS = 20_000;
// Parâmetro que força o navegador (e qualquer proxy) a pedir o HTML novo ao clicar em "Atualizar jogo".
const RELOAD_PARAM = "v";

/** Lê a versão publicada sem passar por nenhum cache (navegador, servidor ou proxy). */
async function fetchPublishedVersion(): Promise<string | null> {
  const response = await fetch(`/version.json?t=${Date.now()}`, {
    cache: "no-store",
    headers: { "Cache-Control": "no-cache", Pragma: "no-cache" },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return null;
  const { version } = await response.json();
  return typeof version === "string" && version ? version : null;
}

export function watchGameVersion(button: HTMLButtonElement) {
  if (!GAME_VERSION) return;

  // Veio do botão "Atualizar jogo": tira o ?v=... da barra de endereço (os outros parâmetros ficam).
  const url = new URL(window.location.href);
  if (url.searchParams.has(RELOAD_PARAM)) {
    url.searchParams.delete(RELOAD_PARAM);
    history.replaceState(history.state, "", url);
  }

  let published: string | null = null;
  let checking = false;
  async function check() {
    if (checking || document.visibilityState !== "visible") return;
    checking = true;
    try {
      const version = await fetchPublishedVersion();
      if (version) {
        published = version;
        button.hidden = version === GAME_VERSION;
      }
    } catch {
      // O servidor pode ficar indisponível por alguns segundos durante a publicação.
    } finally {
      checking = false;
    }
  }

  button.addEventListener("click", () => {
    // Endereço novo (?v=<versão>) = o navegador não reaproveita o HTML antigo de nenhum cache.
    const target = new URL(window.location.href);
    target.searchParams.set(RELOAD_PARAM, published ?? String(Date.now()));
    window.location.replace(target);
  });
  button.addEventListener("keydown", (event) => event.stopPropagation());
  // Checa ao voltar para a aba/janela, ao voltar a internet e periodicamente.
  document.addEventListener("visibilitychange", check);
  window.addEventListener("focus", check);
  window.addEventListener("online", check);
  window.addEventListener("pageshow", check);
  window.setInterval(check, CHECK_INTERVAL_MS);
  void check();
}
