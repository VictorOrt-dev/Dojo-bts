// Active les garde-fous du dépôt dans une session de Claude Code qui ne s'est pas ouverte dans le dépôt.
//
// Claude Code ne lit les réglages (.claude/settings.json, donc les hooks des garde-fous) que dans le dossier où la
// session démarre. Une session ouverte sans le dépôt, qui le clone ensuite en cours de route, n'a donc aucun garde-fou
// (incident du 6 décembre 2026). Ce script recopie les hooks de .claude/settings.json dans les réglages du dossier de
// départ, avec des chemins absolus vers ce dépôt : Claude Code les applique aussitôt, sans redémarrer.
// Contrôle ensuite : « node outils/sonde-garde-fous.mjs » doit être REFUSÉ par le garde-fou.
//
// Usage : node outils/activer-garde-fous.mjs <dossier de départ de la session>
// N'écrit rien dans le dépôt ; garde les autres réglages du fichier ; relancé, il n'ajoute rien de plus. Refuse le
// dossier personnel : ses réglages vaudraient pour tous les projets.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Hooks du dépôt, réécrits pour un dépôt situé en `racine` : chemins absolus et CLAUDE_PROJECT_DIR fixé. */
export function hooksDuDepot(racine) {
  if (/["$`\\]/.test(racine)) throw new Error(`chemin du dépôt inutilisable dans une commande : ${racine}`);
  const reglages = JSON.parse(fs.readFileSync(path.join(racine, '.claude/settings.json'), 'utf8'));
  const absolue = c => `CLAUDE_PROJECT_DIR="${racine}" ${c.replaceAll('$CLAUDE_PROJECT_DIR', racine)}`;
  const hooks = {};
  for (const [evenement, entrees] of Object.entries(reglages.hooks ?? {})) {
    hooks[evenement] = entrees.map(e => ({ ...e, hooks: (e.hooks ?? []).map(h => (h.type === 'command' ? { ...h, command: absolue(h.command) } : h)) }));
  }
  return hooks;
}

/**
 * Ajoute les hooks du dépôt aux réglages du dossier de départ.
 * @returns {{ etat: 'rien-a-faire' | 'active' | 'deja-actif', fichier?: string, ajoutes: number }}
 */
export function activer(depart, racine = RACINE) {
  const dossier = path.resolve(depart);
  // Chemins réels : un lien vers le dépôt ou vers le dossier personnel compte comme le dossier lui-même.
  const reel = d => { try { return fs.realpathSync(d); } catch { return path.resolve(d); } };
  const rel = path.relative(reel(racine), reel(dossier));
  if (rel === '') return { etat: 'rien-a-faire', ajoutes: 0 };
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error(`${dossier} est dans le dépôt : ses réglages seraient des fichiers du dépôt`);
  if (reel(dossier) === reel(os.homedir())) throw new Error(`${dossier} est le dossier personnel : ses réglages (~/.claude/settings.json) valent pour tous les projets ; ouvre plutôt la session avec le dépôt sélectionné`);
  const fichier = path.join(dossier, '.claude', 'settings.json');
  let reglages = {};
  if (fs.existsSync(fichier)) {
    try { reglages = JSON.parse(fs.readFileSync(fichier, 'utf8')); } catch { throw new Error(`${fichier} n'est pas un JSON valide : rien n'est écrit`); }
  }
  reglages.hooks ??= {};
  let ajoutes = 0;
  for (const [evenement, entrees] of Object.entries(hooksDuDepot(racine))) {
    const present = new Set((reglages.hooks[evenement] ?? []).flatMap(e => (e.hooks ?? []).map(h => h.command)));
    for (const entree of entrees) {
      if (entree.hooks.every(h => present.has(h.command))) continue;
      (reglages.hooks[evenement] ??= []).push(entree);
      ajoutes += entree.hooks.length;
    }
  }
  if (ajoutes === 0) return { etat: 'deja-actif', fichier, ajoutes };
  fs.mkdirSync(path.dirname(fichier), { recursive: true });
  fs.writeFileSync(fichier, JSON.stringify(reglages, null, 2) + '\n');
  return { etat: 'active', fichier, ajoutes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const depart = process.argv[2];
  if (!depart) {
    console.error('Usage : node outils/activer-garde-fous.mjs <dossier de départ de la session>');
    process.exit(1);
  }
  try {
    const r = activer(depart);
    if (r.etat === 'rien-a-faire') console.log('Rien à faire : la session s\'ouvre dans le dépôt, ses réglages (.claude/settings.json) s\'appliquent déjà.');
    else console.log(`${r.etat === 'active' ? `Garde-fous activés (${r.ajoutes} hooks ajoutés)` : 'Garde-fous déjà présents'} : ${r.fichier}`);
    console.log('Contrôle : « node outils/sonde-garde-fous.mjs » doit maintenant être refusé par le garde-fou.');
  } catch (e) {
    console.error(`Garde-fous NON activés : ${e.message}`);
    process.exit(1);
  }
}
