// Dono: C — Fuzy (cliente)
import type { InputState } from "../../shared/src/protocol";

export type VirtualButton = "jump" | "dash" | "ult" | "q" | "e";

// Usa e.code (posição física da tecla), então funciona em teclado ABNT e US
export class Keyboard {
  private down = new Set<string>();
  private tapped = new Set<string>(); // apertou desde o último state() (não perde toque rápido)
  virtual: Record<VirtualButton, boolean> = { jump: false, dash: false, ult: false, q: false, e: false }; // botões na tela / mouse

  constructor() {
    window.addEventListener("keydown", (e) => {
      this.down.add(e.code);
      this.tapped.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
  }

  isDown(code: string) {
    return this.down.has(code);
  }

  private any(...codes: string[]) {
    return codes.some((c) => this.down.has(c) || this.tapped.has(c));
  }

  state(): InputState {
    const t = this.tapped;
    queueMicrotask(() => t.clear()); // limpa depois de montar o estado deste quadro
    return {
      up: this.any("KeyW", "ArrowUp"),
      down: this.any("KeyS", "ArrowDown"),
      left: this.any("KeyA", "ArrowLeft"),
      right: this.any("KeyD", "ArrowRight"),
      jump: this.any("Space") || this.virtual.jump,
      dash: this.any("ShiftLeft", "ShiftRight") || this.virtual.dash,
      ult: this.any("KeyR") || this.virtual.ult,
      q: this.any("KeyQ") || this.virtual.q,
      e: this.any("KeyE") || this.virtual.e,
      interact: this.any("KeyF"),
    };
  }
}
