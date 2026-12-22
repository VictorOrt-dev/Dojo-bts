// Dessine les schémas du bâtiment et de l'industrie (data/schemas-*.json) dans docs/schemas/<id>.svg, pour la relecture.
// Les fichiers publiés sont régénérés à l'identique (vérifié par les suites « schemas » et « schemas-industrie »).
//
//   node outils/dessiner-schemas.mjs               réécrit docs/schemas/*.svg
//   node outils/dessiner-schemas.mjs --png <f>     et une capture PNG de tous les schémas (Playwright, densité 2)
//   ... --png <f> --seulement id1,id2              capture limitée à ces schémas

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { dessinerSchema } from '../js/schemas.js';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const DONNEES = ['data/schemas-batiment.json', 'data/schemas-industrie.json'];
export const DOSSIER = 'docs/schemas';

export const schemas = () => DONNEES.flatMap(f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8')).schemas);
export const fichier = id => `${DOSSIER}/${id}.svg`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  fs.mkdirSync(path.join(RACINE, DOSSIER), { recursive: true });
  const rendus = schemas().map(s => [s, dessinerSchema(s)]);
  for (const [s, svg] of rendus) fs.writeFileSync(path.join(RACINE, fichier(s.id)), svg);
  console.log(`${rendus.length} schémas dans ${DOSSIER}/`);
  const i = process.argv.indexOf('--png');
  if (i > 0) {
    const { createRequire } = await import('node:module');
    const { chromium } = createRequire(import.meta.url)('playwright');
    const navigateur = await chromium.launch();
    const page = await navigateur.newPage({ viewport: { width: 1400, height: 600 }, deviceScaleFactor: 2 });
    const j = process.argv.indexOf('--seulement');
    const choisis = j > 0 ? rendus.filter(([s]) => process.argv[j + 1].split(',').includes(s.id)) : rendus;
    await page.setContent(`<!doctype html><body style="margin:0;background:#fff;display:flex;flex-wrap:wrap;gap:16px;padding:16px;width:1368px">${choisis.map(([, svg]) => svg).join('')}</body>`);
    await page.screenshot({ path: process.argv[i + 1], fullPage: true });
    await navigateur.close();
    console.log(`Capture : ${process.argv[i + 1]}`);
  }
}
