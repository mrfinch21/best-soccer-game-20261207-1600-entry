// main.ts — Harbor Cup hand-in runner (Node 22+, standard library only).
//
// Stages the deliverable for the make.fun scorer: it mirrors game/ and
// screenshots/ into the output directory, then asks the vendored library to
// write dossier.json. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for
// /output:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

// Where this file lives, and where the hand-in goes.
function repoRoot(): string {
  return fileURLToPath(new URL('.', import.meta.url));
}

function outputDir(): string {
  return process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
}

// The scorer's limits: at most 4 screenshots under 256 KiB, game/ under
// 993 files and 48 MiB, and the dossier text under 160 KiB.
function scorerCaps(): DossierCaps {
  return {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  };
}

// Mirror the playable game and its screenshots into the output directory.
function stageHandIn(root: string, out: string): void {
  mkdirSync(out, { recursive: true });
  cpSync(join(root, 'game'), join(out, 'game'), { recursive: true });
  // Only stage screenshots when the source folder is there, so a missing
  // screenshots/ never leaves an empty folder behind in the output.
  const shots = join(root, 'screenshots');
  if (existsSync(shots)) {
    cpSync(shots, join(out, 'screenshots'), { recursive: true });
  }
}

// Build dossier.json from the staged output; true when it was written.
function writeDossier(out: string): boolean {
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, scorerCaps()));
    return true;
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
      return false;
    }
    throw err;
  }
}

const root = repoRoot();
const out = outputDir();
// Fail fast with a plain message when the playable entry point is absent,
// instead of staging a game folder the scorer cannot open.
if (!existsSync(join(root, 'game', 'index.html'))) {
  console.error('main.ts: game/index.html is missing, nothing staged');
  process.exitCode = 1;
} else {
  stageHandIn(root, out);
  if (writeDossier(out)) {
    console.log(`wrote ${out}/dossier.json`);
  }
}
