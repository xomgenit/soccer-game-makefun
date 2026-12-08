// Entrypoint: copy the static game and its screenshots to the output
// directory, then write dossier.json describing them for the judge.
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDossier } from './vendor/makefun-game.ts';

if (!existsSync('game/index.html')) throw new Error('game/index.html is missing');
if (!existsSync('screenshots')) throw new Error('screenshots/ is missing');
const outDir = process.env.MAKEFUN_OUTPUT_DIR || 'out';
mkdirSync(outDir, { recursive: true });
cpSync('game', join(outDir, 'game'), { recursive: true });
cpSync('screenshots', join(outDir, 'screenshots'), { recursive: true });

const dossier = buildDossier(outDir, {
  text_max_bytes: 200_000,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
});
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(`TIDEWIND CUP dossier written to ${join(outDir, 'dossier.json')} (${dossier.length} bytes)`);
