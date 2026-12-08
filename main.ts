// Sepak Bola Senja — program penyerahan (Node 22, stdlib saja).
// Menyalin game/ dan screenshots/ dari repo ini ke /output lalu menulis
// /output/dossier.json dengan buildDossier dari vendor/makefun-game.ts.
// Di luar grader, MAKEFUN_OUTPUT_DIR menggantikan /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { lstatSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES,
  INDEX_HTML_MAX_BYTES, GAME_PATH_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// Caps yang dipakai scorer: teks dossier, screenshot, dan ukuran game/.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: dossier.json tidak tertulis: ${err.message}`);
  console.error(listRefusals(out, caps).join('\n'));
  process.exitCode = 1;
}

// Semua penolakan yang bisa ditemukan di pohon output, satu baris tiap
// penolakan, supaya kegagalan terbaca sebelum submit (bukan hanya yang
// pertama buildDossier temui).
function listRefusals(dir: string, caps: DossierCaps): string[] {
  const found: string[] = [];
  const gameDir = join(dir, 'game');
  const countEntries = (path: string): { entries: number; bytes: number } => {
    let entries = 0;
    let bytes = 0;
    const stack = [path];
    while (stack.length > 0) {
      const current = stack.pop()!;
      for (const entry of readdirSync(current, { withFileTypes: true })) {
        entries += 1;
        const full = join(current, entry.name);
        const stat = lstatSync(full);
        if (stat.isDirectory()) stack.push(full);
        else if (stat.isFile()) bytes += stat.size;
        else found.push(`dossier: game/${full.slice(gameDir.length + 1)} bukan file biasa`);
        if (Buffer.byteLength(full.slice(gameDir.length + 1)) > GAME_PATH_MAX_BYTES) {
          found.push(`dossier cap: game/${full.slice(gameDir.length + 1)} jalurnya melebihi ${GAME_PATH_MAX_BYTES} byte`);
        }
      }
    }
    return { entries, bytes };
  };
  try {
    const { entries, bytes } = countEntries(gameDir);
    if (entries > 993) found.push(`dossier cap: game/ berisi ${entries} entri (maks 993)`);
    if (bytes > 50331648) found.push(`dossier cap: game/ sebesar ${bytes} byte (maks 50331648)`);
  } catch {
    found.push('dossier: game/ tidak bisa dibaca');
  }
  const indexPath = join(gameDir, 'index.html');
  try {
    const size = lstatSync(indexPath).size;
    if (size > INDEX_HTML_MAX_BYTES) found.push(`dossier cap: game/index.html ${size} byte (maks ${INDEX_HTML_MAX_BYTES})`);
  } catch {
    found.push('dossier: game/index.html hilang');
  }
  const shotsDir = join(dir, 'screenshots');
  try {
    const shots = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxShot = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (shots.length === 0) found.push('dossier: screenshots/ kosong');
    if (shots.length > maxShots) found.push(`dossier cap: screenshots/ berisi ${shots.length} file (maks ${maxShots})`);
    for (const name of shots) {
      const size = lstatSync(join(shotsDir, name)).size;
      if (size > maxShot) found.push(`dossier cap: screenshots/${name} ${size} byte (maks ${maxShot})`);
    }
  } catch {
    found.push('dossier: screenshots/ tidak bisa dibaca');
  }
  return found;
}
