// Chaîne réelle v1 → v2 (lot 1 · étape 1.3) : une sauvegarde v1 réelle, ouverte par l'app v2 elle-même, qui la convertit
// et l'écrit en v2 (fichier v1-e457ae8-puis-v2-f16b8c2.json). Les tests la font ensuite passer en v3 : v1 → v2 → v3.
//   git worktree add --detach /tmp/v2 f16b8c2
//   node tests/sauvegardes/chainer.mjs /tmp/v2 tests/sauvegardes/v1-e457ae8.json tests/sauvegardes/v1-e457ae8-puis-v2-f16b8c2.json
import fs from 'node:fs';
import { demarrerServeur, chargerPlaywright } from '../outils.mjs';
const [dossier, entree, sortie] = process.argv.slice(2);
const brut = fs.readFileSync(entree, 'utf8');
const s = await demarrerServeur(dossier); const { chromium, devices } = chargerPlaywright();
const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
await c.addInitScript(x => { if (!sessionStorage.getItem('pose')) { sessionStorage.setItem('pose', '1'); localStorage.setItem('elec-learning:v1', x); } }, brut);
const p = await c.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
await p.goto(s.url + '#/profil'); await p.waitForSelector('.selecteur-profil');
await p.click('.selecteur-profil [data-profil="formation"]'); await p.waitForTimeout(300);   // une écriture : l'app v2 enregistre
const v2 = await p.evaluate(() => localStorage.getItem('elec-learning:v1'));
fs.writeFileSync(sortie, v2);
console.log({ version: JSON.parse(v2).version, xp: JSON.parse(v2).xp, acquis: JSON.parse(v2).acquisAncienneRegle, err });
await b.close(); await s.arreter();
