// Dono: C — Fuzy (menus)
// Tela inicial: carrega os modelos, pede nome e senha e deixa escolher o herói.
import "./heroSelect.css";
import { CLASS_INFO, DEFAULT_HERO, HEROES, HERO_KITS, PASSWORD_MAX, PASSWORD_MIN, ULT_INFO, isHeroId, type HeroId } from "../../../shared/src/protocol";
import { getPlayerName } from "../net";

export interface Login {
  hero: HeroId;
  name: string;
  password: string; // fica só na memória, para reconectar sozinho; nunca é salva no navegador
}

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
  return new Promise<Login>((resolve) => {
    let hero = savedHero();
    const el = document.createElement("div");
    el.className = "hero-select";
    el.innerHTML = `
      <div class="hs-box">
        <h1>HORDAS ONLINE</h1>
        <p class="hs-sub">Entre e escolha seu herói</p>
        <div class="hs-login">
          <label>Nome<input class="hs-name" type="text" maxlength="16" autocomplete="username"></label>
          <label>Senha<input class="hs-pass" type="password" maxlength="${PASSWORD_MAX}" autocomplete="current-password"></label>
        </div>
        <p class="hs-help">Nome novo cria a conta. Use uma senha só do jogo.</p>
        <p class="hs-error" role="alert"></p>
        <div class="hs-grid">
          ${HEROES.map(
            (h) => `<button type="button" class="hs-card" data-hero="${h.id}">
              <span class="hs-icon">${h.icon}</span><b>${h.name}</b><em>${CLASS_INFO[h.cls].name} · ${CLASS_INFO[h.cls].range}</em><small>${h.desc}</small>
              <span class="hs-kit" title="Básico automático · Q · E · R">${HERO_KITS[h.cls].basic.icon} ${HERO_KITS[h.cls].q.icon} ${HERO_KITS[h.cls].e.icon} ${ULT_INFO[h.cls].icon}</span></button>`,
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
      const empty = [...el.querySelectorAll<HTMLInputElement>(".hs-login input")].find((i) => !i.value);
      (empty ?? play).focus();
    });

    const nameInput = el.querySelector<HTMLInputElement>(".hs-name")!;
    const passInput = el.querySelector<HTMLInputElement>(".hs-pass")!;
    const error = el.querySelector<HTMLElement>(".hs-error")!;
    const remembered = getPlayerName();
    nameInput.value = /^Jogador\d+$/.test(remembered) ? "" : remembered;

    const start = () => {
      if (play.disabled) return;
      const name = nameInput.value.trim();
      const password = passInput.value;
      if (!name || password.length < PASSWORD_MIN) {
        error.textContent = !name ? "Digite um nome." : `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
        (name ? passInput : nameInput).focus();
        return;
      }
      try {
        localStorage.setItem("heroi", hero);
        localStorage.setItem("nome", name);
      } catch {
        // tudo bem, só não lembra
      }
      el.remove();
      resolve({ hero, name, password });
    };
    play.addEventListener("click", start);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") start();
    });
  });
}
