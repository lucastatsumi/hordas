import { randomUUID } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  const version = command === "build" ? randomUUID() : null;
  return {
    define: { __GAME_VERSION__: JSON.stringify(version) },
    plugins: version ? [{
      name: "game-version",
      async writeBundle({ dir }) {
        await writeFile(join(dir!, "version.json"), JSON.stringify({ version }));
      },
    }] : [],
  };
});
