// Gamification : rangs gagnés par modules maîtrisés, XP pondérée par la maîtrise, objectif du jour, série protégée
// par un joker hebdomadaire. Logique pure (aucun DOM, aucun stockage) : tests/unitaires.mjs (U21), npm run types.
//
// Principe : l'XP récompense l'apprentissage, pas la répétition. Une bonne réponse sur une notion découverte ou
// retrouvée en révision vaut plus ; une notion déjà acquise (3 bonnes réponses de suite) vaut moitié. Les rangs ne
// s'achètent pas avec de l'XP : ils se gagnent en maîtrisant des modules.

import { MODULES } from './modules-donnees.js';
import { jourLocal } from './badges.js';

export const RANGS = [
  { id: 'apprenti', nom: 'Apprenti', modules: 0 },
  { id: 'compagnon', nom: 'Compagnon', modules: 2 },
  { id: 'technicien', nom: 'Technicien', modules: 5 },
  { id: 'confirme', nom: 'Technicien confirmé', modules: 9 },
  { id: 'expert', nom: 'Expert', modules: MODULES.length }
];

/** Rang atteint pour un nombre de modules maîtrisés, avec la progression vers le suivant (0 → 1). @param {number} n */
export function rangPour(n) {
  const i = RANGS.findLastIndex(r => n >= r.modules);
  const rang = RANGS[i];
  const suivant = RANGS[i + 1] ?? null;
  return {
    ...rang, index: i, total: RANGS.length, suivant,
    progression: suivant ? (n - rang.modules) / (suivant.modules - rang.modules) : 1,
    reste: suivant ? suivant.modules - n : 0
  };
}

/**
 * Rang et fiabilité : le rang atteint (modules maîtrisés) et le rang confirmé (modules maîtrisés sur du contenu validé).
 * Le rang n'est jamais retiré ; il est « provisoire » tant que le rang confirmé est inférieur.
 * @param {number} maitrises @param {number} confirmes
 */
export function rangFiable(maitrises, confirmes) {
  const rang = rangPour(maitrises);
  const confirme = rangPour(Math.min(confirmes, maitrises));
  return { ...rang, provisoire: confirme.index < rang.index, rangConfirme: confirme };
}

export const FACTEURS = { decouverte: 1.5, revision: 1.5, normal: 1, acquis: 0.5 };

/**
 * Facteur d'XP d'une bonne réponse, d'après l'élément AVANT la réponse.
 * @param {{ essais?: number, boite?: number, recents?: string } | undefined} element
 */
export function facteurXP(element) {
  if (!element?.essais) return { facteur: FACTEURS.decouverte, raison: 'découverte' };
  if (element.boite) return { facteur: FACTEURS.revision, raison: 'erreur corrigée' };
  if (/111$/.test(element.recents ?? '')) return { facteur: FACTEURS.acquis, raison: 'déjà acquis' };
  return { facteur: FACTEURS.normal, raison: '' };
}

export const xpPondere = (base, element) => Math.max(1, Math.round(base * facteurXP(element).facteur));
export const BONUS_MODULE = 100;   // XP pour un module maîtrisé

// ---------- Série protégée ----------

const versDate = j => { const [a, m, d] = j.split('-').map(Number); return new Date(a, m - 1, d); };
const decaler = (j, n) => { const d = versDate(j); d.setDate(d.getDate() + n); return jourLocal(d); };
export const JOKER_JOURS = 7;   // un joker par période de 7 jours

/** Joker disponible : aucun joker utilisé dans les 7 derniers jours. */
export const jokerDisponible = (jokers = [], aujourdhui = jourLocal()) => !jokers.some(j => j > decaler(aujourdhui, -JOKER_JOURS) && j <= aujourdhui);

/**
 * Le jour à couvrir par un joker quand on s'entraîne aujourd'hui : hier manqué, avant-hier actif (la série ne casse
 * que d'un jour), et un joker disponible. Sinon null.
 * @param {string[]} jours @param {string[]} jokers @param {string} [aujourdhui]
 */
export function jokerAAppliquer(jours = [], jokers = [], aujourdhui = jourLocal()) {
  const actifs = new Set([...jours, ...jokers]);
  const hier = decaler(aujourdhui, -1);
  if (actifs.has(hier) || !actifs.has(decaler(aujourdhui, -2))) return null;
  return jokerDisponible(jokers, aujourdhui) ? hier : null;
}

/** Jours qui comptent pour la série : jours d'entraînement et jours couverts par un joker. */
export const joursDeSerie = etat => [...new Set([...(etat.activite?.jours ?? []), ...(etat.jokers ?? [])])].sort();

// ---------- Objectif du jour ----------

/** Séances faites aujourd'hui, objectif, atteint ? */
export function objectifDuJour(etat, aujourdhui = jourLocal()) {
  const cible = etat.objectif?.quotidien ?? 2;
  const fait = etat.quotidien?.jour === aujourdhui ? etat.quotidien.seances : 0;
  return { fait, cible, atteint: fait >= cible, part: Math.min(1, fait / cible) };
}

/** Compte une séance du jour ; renvoie le nouvel état « quotidien » et vrai si l'objectif vient d'être atteint. */
export function compterSeance(etat, aujourdhui = jourLocal()) {
  const avant = objectifDuJour(etat, aujourdhui);
  const quotidien = { jour: aujourdhui, seances: avant.fait + 1 };
  return { quotidien, vientDAtteindre: !avant.atteint && quotidien.seances >= avant.cible };
}
