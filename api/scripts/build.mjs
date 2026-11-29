// Bundles the Lambda into dist/index.mjs (+ the RDS CA bundle if present) for zipping.
import { build } from "esbuild";
import { copyFile, mkdir, rm } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

execFileSync(process.execPath, ["scripts/gen-migrations.mjs"], { stdio: "inherit" });

await rm("dist", { recursive: true, force: true });
await mkdir("dist");
await build({
  entryPoints: ["src/index.ts"],
  outfile: "dist/index.mjs",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  minify: true,
  sourcemap: false,
  // pg optionally requires pg-native; not used.
  external: ["pg-native"],
  banner: { js: "import { createRequire } from 'module'; const require = createRequire(import.meta.url);" },
});
if (existsSync("global-bundle.pem")) await copyFile("global-bundle.pem", "dist/global-bundle.pem");
console.log("built dist/index.mjs" + (existsSync("dist/global-bundle.pem") ? " + global-bundle.pem" : " (no CA bundle: download it before deploying)"));
