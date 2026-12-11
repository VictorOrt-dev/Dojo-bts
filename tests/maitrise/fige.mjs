// Contenu figé de la caractérisation (porteur, 2026-12-11) : les 300 sauvegardes sont tirées des modules, et la
// progression les évalue d'après eux. Pour qu'un ajout de contenu ne casse jamais la référence, tests/maitrise charge le
// code actuel depuis une copie de js/ où modules-donnees.js est remplacé par l'instantané modules-figes.js.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ICI = path.dirname(fileURLToPath(import.meta.url));
const RACINE = path.resolve(ICI, '../..');
let copie = null;

function preparer() {
  const dossier = fs.mkdtempSync(path.join(os.tmpdir(), 'maitrise-figee-'));
  fs.cpSync(path.join(RACINE, 'js'), path.join(dossier, 'js'), { recursive: true });
  fs.copyFileSync(path.join(ICI, 'modules-figes.js'), path.join(dossier, 'js', 'modules-donnees.js'));
  process.once('exit', () => fs.rmSync(dossier, { recursive: true, force: true }));
  return dossier;
}

/** Un module de js/ (ex. « progression.js »), chargé avec le contenu figé des modules. */
export function chargerFige(fichier) {
  copie ??= preparer();
  return import(pathToFileURL(path.join(copie, 'js', fichier)).href);
}
