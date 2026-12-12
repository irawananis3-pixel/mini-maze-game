// Firefly Lantern Maze — hand-in program.
//
// Copies game/ and screenshots/ from this repository into the output
// directory (MAKEFUN_OUTPUT_DIR, or /output in the grader) and writes
// dossier.json built by the kit's vendored buildDossier. Node standard
// library only; the copy order is sorted so two runs are byte-identical.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const repoDir = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

function copyTreeSorted(sourceDir, targetDir) {
  mkdirSync(targetDir, { recursive: true });
  const entries = readdirSync(sourceDir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  for (const entry of entries) {
    const source = join(sourceDir, entry.name);
    const target = join(targetDir, entry.name);
    if (entry.isDirectory()) {
      copyTreeSorted(source, target);
    } else if (entry.isFile()) {
      copyFileSync(source, target);
    }
  }
}

function countFiles(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) total += countFiles(join(dir, entry.name));
    else if (entry.isFile()) total += 1;
  }
  return total;
}

function main() {
  const gameDir = join(repoDir, "game");
  const screenshotsDir = join(repoDir, "screenshots");
  if (!existsSync(join(gameDir, "index.html"))) {
    throw new Error("game/index.html is missing — nothing to hand in");
  }
  if (!existsSync(screenshotsDir) || countFiles(screenshotsDir) === 0) {
    throw new Error("screenshots/ is empty — nothing to hand in");
  }

  mkdirSync(outputDir, { recursive: true });
  // Clear previous hand-in artefacts so stale files never linger.
  for (const name of ["game", "screenshots", "dossier.json"]) {
    rmSync(join(outputDir, name), { recursive: true, force: true });
  }

  copyTreeSorted(gameDir, join(outputDir, "game"));
  copyTreeSorted(screenshotsDir, join(outputDir, "screenshots"));

  // The competition's dossier caps: source text capped at 160 KiB,
  // 3-4 screenshots of at most 256 KiB, game/ within 993 entries and
  // 48 MiB, every path within 1,000 bytes.
  const dossier = buildDossier(repoDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 256 * 1024 },
    game_max_files: 993,
    game_max_bytes: 48 * 1024 * 1024,
    game_path_max_bytes: 1000,
  });
  writeFileSync(join(outputDir, "dossier.json"), dossier);

  const dossierBytes = statSync(join(outputDir, "dossier.json")).size;
  console.log(
    `handed in ${countFiles(join(outputDir, "game"))} game files, ` +
    `${countFiles(join(outputDir, "screenshots"))} screenshots, ` +
    `dossier.json ${dossierBytes} bytes -> ${outputDir}`
  );
}

main();
