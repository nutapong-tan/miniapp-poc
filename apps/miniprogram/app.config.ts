import path from "node:path";
import { fileURLToPath } from "node:url";

import { defineConfig } from "@solidjs/start/config";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  vite: {
    envDir: path.resolve(__dirname, "../.."),
  },
});
