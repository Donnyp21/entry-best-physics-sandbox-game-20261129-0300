// SPANSMITH — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the kit's vendored library, the summary the
// judge reads. Run it locally first to catch dossier refusals:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier written:', join(out, 'dossier.json'));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error('main.ts: no dossier.json written. buildDossier refuses:');
  for (const line of localRefusals(out)) console.error(`  ${line}`);
  console.error(`  (buildDossier stopped at: ${err.message})`);
  process.exitCode = 1;
}

// A short local pre-check mirroring the gate's caps, so a refusal names
// every problem at once instead of one at a time.
function localRefusals(dir) {
  const found = [];
  const gameDir = join(dir, 'game');
  let entries = 0; let bytes = 0;
  const walk = (d, rel) => {
    for (const e of readdirSync(d, { withFileTypes: true })) {
      const p = rel ? `${rel}/${e.name}` : e.name;
      entries++;
      if (Buffer.byteLength(p) > 1000) found.push(`game/${p}: path over 1000 bytes`);
      const st = lstatSync(join(d, e.name));
      if (e.isDirectory()) walk(join(d, e.name), p);
      else if (e.isFile()) bytes += st.size;
      else found.push(`game/${p}: not a plain file`);
    }
  };
  if (!existsSync(gameDir)) {
    found.push('game/ is missing');
  } else {
    walk(gameDir, '');
    if (entries > 993) found.push(`game/ has ${entries} entries (max 993)`);
    if (bytes > 50331648) found.push(`game/ is ${bytes} bytes (max 48 MiB)`);
    const index = join(gameDir, 'index.html');
    if (!existsSync(index)) found.push('game/index.html is missing');
    else if (lstatSync(index).size > 1048576) found.push('game/index.html is over 1 MiB');
  }
  const shotsDir = join(dir, 'screenshots');
  if (!existsSync(shotsDir)) {
    found.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) found.push('screenshots/ holds no image');
    if (shots.length > 4) found.push(`screenshots/ has ${shots.length} files (max 4)`);
    for (const name of shots) {
      const st = lstatSync(join(shotsDir, name));
      if (st.size > 262144) found.push(`screenshots/${name} is ${st.size} bytes (max 256 KiB)`);
      const head = readFileSync(join(shotsDir, name)).subarray(0, 8);
      const isPng = head.equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!isPng && !isJpeg) found.push(`screenshots/${name} is neither PNG nor JPEG`);
    }
  }
  return found.length ? found : ['(local pre-check found nothing: see buildDossier’s message above)'];
}
