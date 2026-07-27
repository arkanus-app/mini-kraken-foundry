import { build } from "esbuild";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";

await mkdir(new URL("../dist/", import.meta.url), { recursive: true });

await build({
  entryPoints: [fileURLToPath(new URL("../src/main.ts", import.meta.url))],
  outfile: fileURLToPath(new URL("../dist/mini-kraken.js", import.meta.url)),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: ["es2022"],
  define: {
    __MINI_KRAKEN_DEV__: JSON.stringify(process.env.MINI_KRAKEN_DEV === "1"),
  },
  sourcemap: true,
  logLevel: "info",
});
