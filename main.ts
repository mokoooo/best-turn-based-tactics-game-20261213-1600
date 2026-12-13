// The Ninth Lantern — hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ beside this file into the output directory
// (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere) and writes
// dossier.json with the vendored make.fun library, byte for byte.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps: only text_max_bytes shapes the dossier bytes; the rest
// refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  // A receipt for whoever runs this by hand: what was handed in (game file
  // count, each screenshot's name and size) and proof the dossier on disk
  // is the size the library produced. Sorted names keep it deterministic.
  const countFiles = (dir: string): number => readdirSync(dir, { withFileTypes: true })
    .reduce((n, e) => n + (e.isDirectory() ? countFiles(join(dir, e.name)) : 1), 0);
  const shots = readdirSync(join(outDir, 'screenshots'))
    .filter((n) => !n.startsWith('.')).sort()
    .map((n) => `${n} (${statSync(join(outDir, 'screenshots', n)).size} B)`);
  const written = statSync(join(outDir, 'dossier.json')).size;
  console.log(`The Ninth Lantern: game/ (${countFiles(join(outDir, 'game'))} files) + `
    + `${shots.length} screenshots [${shots.join(', ')}] -> ${outDir}; dossier.json ${written} bytes`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: dossier refused (${err.message})`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
