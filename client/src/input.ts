// Dono: Amigo C (cliente)
import type { InputState } from "../../shared/src/protocol";

// Usa e.code (posição física da tecla), então funciona em teclado ABNT e US
export class Keyboard {
  private down = new Set<string>();

  constructor() {
    window.addEventListener("keydown", (e) => {
      this.down.add(e.code);
      if (e.code.startsWith("Arrow")) e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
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
    };
  }
}
