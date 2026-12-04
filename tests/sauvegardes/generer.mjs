// Sauvegardes RÉELLES des anciennes versions (lot 1 · étape 1.3) : ce script joue de vraies séances sur une ancienne
// version de l'app (copie de travail git) et enregistre la sauvegarde qu'elle a écrite elle-même. Fichiers produits :
//   dojo-v1-267c52d.json  clé « dojo:v1 », ancien nom de l'app (commit 267c52d) : 2 séances de reconnaissance
//   v1-e457ae8.json       version 1 (commit e457ae8, dernière v1) : 3 séances, 5 cas de panne, insigne « Chasseur de pannes »
//   v2-f16b8c2.json       version 2 (commit f16b8c2, dernière v2) : idem
//   v1-e457ae8-puis-v2-f16b8c2.json  la sauvegarde v1 ci-dessus, convertie et écrite par l'app v2 elle-même (chainer.mjs)
// Pour les régénérer :
//   git worktree add --detach /tmp/v1 e457ae8
//   node tests/sauvegardes/generer.mjs /tmp/v1 elec-learning:v1 tests/sauvegardes/v1-e457ae8.json "#/entrainement/reco?n=1,…"
// Ces fichiers ne doivent pas être modifiés à la main : ils sont la preuve que les migrations lisent de vraies données.
import fs from 'node:fs';
import { demarrerServeur, chargerPlaywright } from '../outils.mjs';
const [dossier, cle, sortie, routes] = process.argv.slice(2);
const s = await demarrerServeur(dossier); const { chromium, devices } = chargerPlaywright();
const b = await chromium.launch(); const c = await b.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' });
const p = await c.newPage(); const err = []; p.on('pageerror', e => err.push(e.message));
p.on('dialog', d => d.accept());
await p.goto(s.url); await p.waitForTimeout(800);
if (await p.$('[data-profil="formation"]')) { await p.click('[data-profil="formation"]'); await p.waitForTimeout(500); }
let graine = 7; const hasard = n => { graine = (graine * 16807) % 2147483647; return graine % n; };
for (const r of routes.split(',')) {
  await p.goto(s.url + '#/x'); await p.goto(s.url + r); await p.waitForTimeout(600);
  for (let i = 0; i < 60; i++) {
    if (await p.$('.bilan, .rapport-panne')) break;
    const choix = await p.$$('.choix-btn:not([disabled])');
    if (choix.length) { await choix[hasard(choix.length)].click(); await p.waitForTimeout(80); }
    const suite = await p.$('#suivant, #suite');
    if (suite) { await suite.click(); await p.waitForTimeout(80); continue; }
    if (!choix.length) break;
  }
  console.log(r, (await p.$('.bilan, .rapport-panne')) ? 'terminé' : 'non terminé');
}
const brut = await p.evaluate(k => localStorage.getItem(k), cle);
fs.writeFileSync(sortie, brut);
const d = JSON.parse(brut);
const el = Object.values(d.stats ?? {}).flatMap(m => Object.values(m.elements ?? {}));
console.log({ version: d.version, xp: d.xp, modes: Object.keys(d.stats ?? {}), reponses: el.reduce((t, e) => t + e.essais, 0), aReviser: el.filter(e => e.boite).length, badges: Object.keys(d.badges ?? {}), err });
await b.close(); await s.arreter();
