// Lot 2 · étape 2.4 : journal des erreurs (« Mes erreurs », dans le Carnet). Logique pure : ni DOM, ni stockage ;
// vérifiée par tests/journal.mjs. Règles : docs/decisions.md, D12.
//
// Une entrée par exercice raté : { mode, id, t (date de l'erreur), secu? (erreur de sécurité), sur? (« Sûr », mais faux),
// geste? (ce que l'apprenant a choisi, jamais la bonne réponse), corrige? (date de la réussite qui l'a corrigée) }.
// Le journal ne fait que préciser : les erreurs en attente se lisent d'abord dans les statistiques (boîte 1 de révision,
// erreur critique), donc celles d'avant cette étape, ou d'un journal perdu, y sont aussi.

import { SEUILS } from './seuils.js';

export const MODES_JOURNAL = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage', 'schema'];
export const GESTE_MAX = 160;   // caractères

/** @typedef {{ mode: string, id: string, t: number, secu?: boolean, sur?: boolean, geste?: string, corrige?: number }} Erreur */

const cle = e => `${e.mode}:${e.id}`;
/** Erreur en attente dans les statistiques : ratée la dernière fois (boîte 1), ou erreur de sécurité pas encore effacée. */
const enAttente = element => element?.boite === 1 || element?.critique !== undefined;

/** Ce qu'on oublie d'abord : une erreur corrigée, puis une erreur ordinaire, une erreur de sécurité en dernier. */
const poids = e => (e.corrige ? 0 : e.secu ? 2 : 1);
/** Le journal, borné : au plus `max` entrées. @param {Erreur[]} journal @returns {Erreur[]} */
export function elaguer(journal, max = SEUILS.journal.erreursMax) {
  if (journal.length <= max) return journal;
  const garde = new Set([...journal].sort((a, b) => poids(b) - poids(a) || (b.corrige ?? b.t) - (a.corrige ?? a.t)).slice(0, max));
  return journal.filter(e => garde.has(e));
}

/**
 * Le journal après un exercice. Raté, ou « Sûr » et faux même si l'intervention finit bien : l'erreur est notée. Réussi :
 * l'erreur en attente est corrigée.
 * @param {Erreur[]} journal
 * @param {{ mode: string, id: string, reussi: boolean, critique?: boolean, surFaux?: boolean, geste?: string, maintenant: number }} issue
 * @param {any} [element]  statistiques de l'exercice AVANT cette réponse (une erreur d'avant le journal y est encore)
 * @returns {Erreur[]}
 */
export function noterAuJournal(journal, { mode, id, reussi, critique = false, surFaux = false, geste = '', maintenant }, element) {
  if (!MODES_JOURNAL.includes(mode)) return journal;
  const avant = journal.find(e => e.mode === mode && e.id === id);
  const ouverte = avant && !avant.corrige ? avant : null;
  const autres = journal.filter(e => e !== avant);
  if (reussi && !surFaux) {
    if (ouverte) return elaguer([...autres, { ...ouverte, corrige: maintenant }]);
    if (!enAttente(element)) return journal;
    const { critique: date, revoir } = element;
    return elaguer([...autres, { mode, id, t: date ?? revoir ?? maintenant, ...(date ? { secu: true } : {}), corrige: maintenant }]);
  }
  // Une erreur de sécurité, ou un « Sûr, mais faux », reste marquée tant que l'exercice n'est pas réussi.
  const texte = (critique ? geste.trim().slice(0, GESTE_MAX) : '') || ouverte?.geste;
  return elaguer([...autres, {
    mode, id, t: maintenant,
    ...(critique || ouverte?.secu || element?.critique !== undefined ? { secu: true } : {}),
    ...(surFaux || ouverte?.sur ? { sur: true } : {}),
    ...(texte ? { geste: texte } : {})
  }]);
}

/** L'exercice a-t-il une erreur à corriger ? @param {any} etat */
export function aCorriger(etat, mode, id) {
  return enAttente(etat.stats?.[mode]?.elements?.[id]) || (etat.journal ?? []).some(e => e.mode === mode && e.id === id && !e.corrige);
}

/**
 * Les erreurs, rangées : de sécurité d'abord, puis « Sûr, mais faux », puis les autres (les plus récentes d'abord), et les
 * corrigées. Une erreur n'est que dans un seul groupe.
 * @param {any} etat @returns {{ secu: Erreur[], sur: Erreur[], autres: Erreur[], corrigees: Erreur[], total: number }}
 */
export function mesErreurs(etat) {
  const attente = new Map((etat.journal ?? []).filter(e => !e.corrige).map(e => [cle(e), e]));
  for (const mode of MODES_JOURNAL) {
    for (const [id, x] of Object.entries(etat.stats?.[mode]?.elements ?? {})) {
      if (!enAttente(x)) continue;
      const e = attente.get(`${mode}:${id}`) ?? { mode, id, t: x.critique ?? x.revoir ?? 0 };
      attente.set(cle(e), x.critique !== undefined ? { ...e, secu: true } : e);
    }
  }
  const liste = [...attente.values()].sort((a, b) => b.t - a.t);
  return {
    secu: liste.filter(e => e.secu), sur: liste.filter(e => !e.secu && e.sur), autres: liste.filter(e => !e.secu && !e.sur),
    corrigees: (etat.journal ?? []).filter(e => e.corrige && !attente.has(cle(e))).sort((a, b) => b.corrige - a.corrige),
    total: liste.length
  };
}

const LIENS = { reco: 'reco?refaire=', calcul: 'calcul?refaire=', panne: 'panne?c=', banc: 'banc?panne=', isolement: 'isolement?s=', depannage: 'depannage?s=', schema: 'logique?e=' };
/** Le lien « Refaire » d'une erreur. @param {{ mode: string, id: string }} e */
export const lienRefaire = e => `#/entrainement/${LIENS[e.mode]}${encodeURIComponent(e.id)}`;
