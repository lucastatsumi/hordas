// Dono: C — Fuzy (cliente)
import type { InputState } from "../../shared/src/protocol";

export type VirtualButton = "jump" | "dash" | "ult";

// Usa e.code (posição física da tecla), então funciona em teclado ABNT e US
export class Keyboard {
  private down = new Set<string>();
  virtual: Record<VirtualButton, boolean> = { jump: false, dash: false, ult: false }; // botões na tela

  constructor() {
    window.addEventListener("keydown", (e) => {
      this.down.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
  }

  isDown(code: string) {
    return this.down.has(code);
  }

  private any(...codes: string[]) {
    return codes.some((c) => this.down.has(c));
  }

  state(): InputState {
    return {
      up: this.any("KeyW", "ArrowUp"),
      down: this.any("KeyS", "ArrowDown"),
      left: this.any("KeyA", "ArrowLeft"),
      right: this.any("KeyD", "ArrowRight"),
      jump: this.any("Space") || this.virtual.jump,
      dash: this.any("ShiftLeft", "ShiftRight") || this.virtual.dash,
      ult: this.any("KeyR") || this.virtual.ult,
    };
  }
}
