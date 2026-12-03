// Tidebreak Grand Prix hand-in: copies game/ and screenshots/ into the
// output directory and writes the dossier buildDossier derives from them.
import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function emptyDir(dir) {
  mkdirSync(dir, { recursive: true });
  for (const entry of readdirSync(dir)) {
    const target = join(dir, entry);
    try {
      rmSync(target, { recursive: true, force: true });
    } catch (err) {
      if (err && err.code === 'EPERM') {
        chmodSync(target, 0o700);
        rmSync(target, { recursive: true, force: true });
      } else {
        throw err;
      }
    }
  }
}

function copyTree(src, dest) {
  const entries = readdirSync(src, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (const entry of entries) {
    const from = join(src, entry.name);
    const to = join(dest, entry.name);
    if (entry.isDirectory()) {
      mkdirSync(to, { recursive: true });
      copyTree(from, to);
    } else if (entry.isFile()) {
      cpSync(from, to);
    }
  }
}

emptyDir(outDir);
mkdirSync(join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
copyTree(join(repoRoot, 'game'), join(outDir, 'game'));
if (existsSync(join(repoRoot, 'screenshots'))) {
  copyTree(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'));
}
const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
// Self-check: the written dossier must parse and its image list must match
// the screenshots actually copied (cover first), so a corrupt or partial
// write fails loudly here instead of shipping a broken hand-in.
const written = JSON.parse(readFileSync(join(outDir, 'dossier.json'), 'utf8'));
const shotCount = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).length;
if (written.cover !== 0 || !Array.isArray(written.images) || written.images.length !== shotCount) {
  throw new Error('dossier self-check failed: image list does not match screenshots/');
}
