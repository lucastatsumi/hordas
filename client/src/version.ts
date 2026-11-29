declare const __GAME_VERSION__: string | null;
export const GAME_VERSION = __GAME_VERSION__;

export function watchGameVersion(button: HTMLButtonElement) {
  if (!GAME_VERSION) return;

  let checking = false;
  async function check() {
    if (checking || document.visibilityState !== "visible") return;
    checking = true;
    try {
      const response = await fetch("/version.json", {
        cache: "no-store",
        signal: AbortSignal.timeout(5000),
      });
      if (!response.ok) return;
      const { version } = await response.json();
      if (typeof version === "string" && version) button.hidden = version === GAME_VERSION;
    } catch {
      // O servidor pode ficar indisponível por alguns segundos durante a publicação.
    } finally {
      checking = false;
    }
  }

  button.addEventListener("click", () => window.location.reload());
  button.addEventListener("keydown", (event) => event.stopPropagation());
  document.addEventListener("visibilitychange", check);
  window.setInterval(check, 30_000);
  void check();
}
