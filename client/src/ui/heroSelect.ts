// Dono: C — Fuzy (menus)
import "./heroSelect.css";
import { CLASS_INFO, DEFAULT_HERO, HEROES, HERO_KITS, PASSWORD_MAX, PASSWORD_MIN, ULT_INFO, isHeroId, type HeroId } from "../../../shared/src/protocol";
import { getPlayerName } from "../net";
import { abilityIcon, arrow, classIcon, crest } from "./lobbyIcons";

export interface Login {
  hero: HeroId;
  name: string;
  password: string; // fica só na memória, para reconectar sozinho
}

function savedHero(): HeroId {
  const fromUrl = new URLSearchParams(location.search).get("heroi");
  if (isHeroId(fromUrl)) return fromUrl;
  try {
    const value = localStorage.getItem("heroi");
    if (isHeroId(value)) return value;
  } catch {
    // sem localStorage: usa o padrão
  }
  return DEFAULT_HERO;
}

export function showHeroSelect(parent: HTMLElement, loading: Promise<void>, onProgress: (cb: (done: number, total: number) => void) => void) {
  return new Promise<Login>((resolve) => {
    let hero = savedHero();
    const el = document.createElement("main");
    el.className = "hero-select";
    el.innerHTML = `
      <div class="hs-box">
        <header class="hs-masthead">
          <span class="hs-crest">${crest}</span>
          <h1>Hordas <span>Online</span></h1>
          <p>RPG de ação cooperativo</p>
        </header>
        <div class="hs-layout">
          <section class="hs-camp" aria-labelledby="hs-roster">
            <div class="hs-stage">
              <div class="hs-stage-caption">Acampamento central</div>
              <div class="hs-art-frame" aria-hidden="true"></div>
              <span class="hs-portrait hs-portrait-main" aria-hidden="true"></span>
              <div class="hs-hero-summary" aria-live="polite" aria-atomic="true"></div>
            </div>
            <div class="hs-roster">
              <h2 id="hs-roster">Escolha seu herói</h2>
              <div class="hs-grid" role="group" aria-labelledby="hs-roster">
                ${HEROES.map((h) => `
                  <button type="button" class="hs-card" data-hero="${h.id}" aria-pressed="false">
                    <span class="hs-portrait" data-portrait="${h.id}" aria-hidden="true"></span>
                    <span class="hs-card-name">${h.name}</span>
                  </button>`).join("")}
              </div>
            </div>
          </section>
          <div class="hs-sidebar">
            <section class="hs-panel" aria-labelledby="hs-kit-title">
              <h2 id="hs-kit-title">Habilidades</h2>
              <ul class="hs-kit"></ul>
            </section>
            <form class="hs-panel hs-access" aria-labelledby="hs-access-title" novalidate>
              <h2 id="hs-access-title">Entrar no jogo</h2>
              <p class="hs-help" id="hs-help">Nome novo cria a conta. Use uma senha só do jogo.</p>
              <div class="hs-login">
                <label>Nome<input class="hs-name" name="username" type="text" maxlength="16" autocomplete="username" required></label>
                <label>Senha<input class="hs-pass" name="password" type="password" minlength="${PASSWORD_MIN}" maxlength="${PASSWORD_MAX}" autocomplete="current-password" aria-describedby="hs-help" required></label>
              </div>
              <p class="hs-error" id="hs-error" role="alert"></p>
              <div class="hs-load">
                <progress max="100" aria-label="Carregamento dos modelos"></progress>
                <span class="hs-load-text" role="status">Carregando modelos...</span>
              </div>
              <button type="submit" class="hs-play" disabled><span>Jogar</span>${arrow}</button>
            </form>
          </div>
        </div>
      </div>`;
    parent.appendChild(el);

    const summary = el.querySelector<HTMLElement>(".hs-hero-summary")!;
    const portrait = el.querySelector<HTMLElement>(".hs-portrait-main")!;
    const kit = el.querySelector<HTMLElement>(".hs-kit")!;
    const cards = el.querySelectorAll<HTMLButtonElement>(".hs-card");

    const mark = () => {
      const selected = HEROES.find((h) => h.id === hero)!;
      const info = CLASS_INFO[selected.cls];
      const abilities = HERO_KITS[selected.cls];
      const skills = [abilities.basic, abilities.q, abilities.e, ULT_INFO[selected.cls]];
      portrait.dataset.portrait = hero;
      summary.innerHTML = `
        <p class="hs-class">${classIcon(selected.cls)} ${info.name} <span>·</span> ${info.range}</p>
        <h2>${selected.name}</h2>
        <p class="hs-description">${selected.desc}</p>`;
      kit.innerHTML = skills.map((skill, index) => `
        <li>
          <span class="hs-skill-icon">${abilityIcon(selected.cls, index)}</span>
          <span class="hs-skill-copy"><strong>${skill.name}</strong><span>${skill.desc}</span></span>
          ${index === 0 ? '<span class="hs-key">Auto</span>' : `<kbd class="hs-key">${["", "Q", "E", "R"][index]}</kbd>`}
        </li>`).join("");
      for (const card of cards) card.setAttribute("aria-pressed", String(card.dataset.hero === hero));
    };
    for (const card of cards) {
      card.addEventListener("click", () => {
        if (!isHeroId(card.dataset.hero) || card.dataset.hero === hero) return;
        hero = card.dataset.hero;
        mark();
      });
    }
    mark();

    const form = el.querySelector<HTMLFormElement>("form")!;
    const progress = el.querySelector<HTMLProgressElement>("progress")!;
    const loadText = el.querySelector<HTMLElement>(".hs-load-text")!;
    const play = el.querySelector<HTMLButtonElement>(".hs-play")!;
    const nameInput = el.querySelector<HTMLInputElement>(".hs-name")!;
    const passInput = el.querySelector<HTMLInputElement>(".hs-pass")!;
    const error = el.querySelector<HTMLElement>(".hs-error")!;
    const remembered = getPlayerName();
    nameInput.value = /^Jogador\d+$/.test(remembered) ? "" : remembered;

    onProgress((done, total) => {
      if (total > 0) progress.value = Math.min(100, (done / total) * 100);
    });
    void loading.then(() => {
      progress.value = 100;
      loadText.textContent = "Pronto para jogar";
      play.disabled = false;
    });

    const clearError = () => {
      const invalid = form.querySelector<HTMLInputElement>('[aria-invalid="true"]');
      invalid?.removeAttribute("aria-invalid");
      invalid?.removeAttribute("aria-errormessage");
      error.textContent = "";
    };
    form.addEventListener("input", clearError);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (play.disabled) return;
      clearError();
      const name = nameInput.value.trim();
      const password = passInput.value;
      if (!name || password.length < PASSWORD_MIN) {
        const invalid = name ? passInput : nameInput;
        error.textContent = !name ? "Digite um nome." : `A senha precisa ter pelo menos ${PASSWORD_MIN} caracteres.`;
        invalid.setAttribute("aria-invalid", "true");
        invalid.setAttribute("aria-errormessage", error.id);
        invalid.focus();
        return;
      }
      try {
        localStorage.setItem("heroi", hero);
        localStorage.setItem("nome", name);
      } catch {
        // a entrada continua mesmo sem armazenamento local
      }
      el.remove();
      resolve({ hero, name, password });
    });
  });
}
