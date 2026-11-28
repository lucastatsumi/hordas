// Dono: C — Fuzy (menus)
// Tela inicial: carrega os modelos e deixa escolher o herói. Resolve com o herói escolhido.
import "./heroSelect.css";
import { CLASS_INFO, DEFAULT_HERO, HEROES, HERO_KITS, isHeroId, type HeroId } from "../../../shared/src/protocol";

function savedHero(): HeroId {
  const fromUrl = new URLSearchParams(location.search).get("heroi");
  if (isHeroId(fromUrl)) return fromUrl;
  try {
    const v = localStorage.getItem("heroi");
    if (isHeroId(v)) return v;
  } catch {
    // sem localStorage: usa o padrão
  }
  return DEFAULT_HERO;
}

export function showHeroSelect(parent: HTMLElement, loading: Promise<void>, onProgress: (cb: (done: number, total: number) => void) => void) {
  return new Promise<HeroId>((resolve) => {
    let hero = savedHero();
    const el = document.createElement("div");
    el.className = "hero-select";
    el.innerHTML = `
      <div class="hs-box">
        <h1>HORDAS ONLINE</h1>
        <p class="hs-sub">Escolha seu herói</p>
        <div class="hs-grid">
          ${HEROES.map(
            (h) => `<button type="button" class="hs-card" data-hero="${h.id}">
              <span class="hs-icon">${h.icon}</span><b>${h.name}</b><em>${CLASS_INFO[h.cls].name}</em><small>${h.desc}</small>
              <span class="hs-kit" title="Básico automático · Q · E">${HERO_KITS[h.cls].basic.icon} ${HERO_KITS[h.cls].q.icon} ${HERO_KITS[h.cls].e.icon}</span></button>`,
          ).join("")}
        </div>
        <div class="hs-load"><div class="hs-load-fill"></div><span class="hs-load-text">Carregando modelos...</span></div>
        <button type="button" class="hs-play" disabled>JOGAR</button>
      </div>`;
    parent.appendChild(el);

    const mark = () => {
      for (const c of el.querySelectorAll<HTMLElement>(".hs-card")) c.classList.toggle("on", c.dataset.hero === hero);
    };
    mark();
    el.querySelector(".hs-grid")!.addEventListener("click", (e) => {
      const card = (e.target as HTMLElement).closest<HTMLElement>("[data-hero]");
      if (!card || !isHeroId(card.dataset.hero)) return;
      hero = card.dataset.hero;
      mark();
    });

    const fill = el.querySelector<HTMLElement>(".hs-load-fill")!;
    const text = el.querySelector<HTMLElement>(".hs-load-text")!;
    const play = el.querySelector<HTMLButtonElement>(".hs-play")!;
    onProgress((done, total) => {
      fill.style.width = `${(done / total) * 100}%`;
      text.textContent = `Carregando modelos... ${done}/${total}`;
    });
    void loading.then(() => {
      fill.style.width = "100%";
      text.textContent = "Pronto!";
      play.disabled = false;
      play.focus();
    });

    const start = () => {
      if (play.disabled) return;
      try {
        localStorage.setItem("heroi", hero);
      } catch {
        // tudo bem, só não lembra
      }
      el.remove();
      resolve(hero);
    };
    play.addEventListener("click", start);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") start();
    });
  });
}
