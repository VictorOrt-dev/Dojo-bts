// Révision du jour (P25, porteur, 2026-12-25) : une petite dose au lieu du total. Logique pure (tests/revision-jour.mjs).
// Une erreur de sécurité passe toujours en premier, même quand la dose du jour est faite. Le total reste dans « Mes erreurs ».

import { enRevision, aReviser, derniereReponse } from './leitner.js';
import { jourDe } from './validation.js';

export const DOSE = 5;
const QUESTIONS = ['reco', 'calcul'];
const LIENS = { panne: 'panne?c=', banc: 'banc?panne=', isolement: 'isolement?s=', depannage: 'depannage?s=' };

/** @typedef {{ mode: string, id: string, boite: number, revoir: number, du: boolean }} Element */

/**
 * Ce qu'il reste à revoir aujourd'hui : les erreurs de sécurité, puis les plus anciennes, jusqu'à DOSE par jour, dont un seul
 * exercice pratique (un cas prend plusieurs minutes). Déjà revu aujourd'hui, juste ou faux : compté, et pas redemandé.
 * shortcut: une erreur qui sort de la révision (5e boîte) n'est pas comptée ; à noter dans la sauvegarde si la dose déborde.
 * @param {any} etat @param {number} [maintenant] @returns {Element[]}
 */
export function doseDuJour(etat, maintenant = Date.now()) {
  const element = r => etat.stats[r.mode].elements[r.id];
  const pratique = r => !QUESTIONS.includes(r.mode);
  const tout = enRevision(etat, maintenant);
  const securite = tout.filter(r => r.du && element(r).critique).slice(0, DOSE);
  const revus = tout.filter(r => !securite.includes(r) && jourDe(derniereReponse(r)) === jourDe(maintenant)
    && (r.boite > 1 || (element(r).recents ?? '').slice(0, -1).includes('0')));
  let exercice = [...securite, ...revus].some(pratique);
  const autres = tout.filter(r => r.du && !element(r).critique && !revus.includes(r))
    .filter(r => !pratique(r) || (!exercice && (exercice = true)));
  return [...securite, ...autres.slice(0, Math.max(0, DOSE - securite.length - revus.length))];
}

/** « 5 questions », « 4 questions et 1 exercice pratique ». @param {Element[]} dose */
export function texteDose(dose) {
  const q = dose.filter(r => QUESTIONS.includes(r.mode)).length, x = dose.length - q;
  return [q && `${q} question${q > 1 ? 's' : ''}`, x && `${x} exercice${x > 1 ? 's' : ''} pratique${x > 1 ? 's' : ''}`].filter(Boolean).join(' et ');
}

/** Adresse d'un exercice pratique à refaire ; null pour une question ou un calcul. @param {{ mode: string, id: string }} r */
export const lienExercice = r => LIENS[r.mode] ? `#/entrainement/${LIENS[r.mode]}${encodeURIComponent(r.id)}` : null;

/** Adresse de ce qui commence la dose. `r` : toujours une nouvelle adresse, sinon le bouton du rapport ne ferait rien. @param {Element[]} dose */
export const lienDose = dose => lienExercice(dose[0]) ?? `#/entrainement/${dose[0].mode}?revision=1&jour=1&r=${Date.now()}`;

/** Questions ou calculs à revoir : la dose du jour (?jour=1), ou tout ce qui est dû. @param {any} etat @param {string} mode @param {URLSearchParams | null} params */
export const idsARevoir = (etat, mode, params) =>
  (params?.get('jour') === '1' ? doseDuJour(etat).filter(r => r.mode === mode) : aReviser(etat, mode)).map(r => r.id);

/** Fin d'une séance de révision : ce que proposent les deux boutons du rapport. @param {any} etat @param {URLSearchParams | null} params */
export function suiteRevision(etat, params) {
  if (params?.get('jour') !== '1') return { suite: { href: '#/entrainement/revision', libelle: 'Retour à « À réviser »' } };
  const reste = doseDuJour(etat);
  return {
    suite: reste.length ? { href: lienDose(reste), libelle: `Suite de ta révision : ${texteDose(reste)}` } : { href: '#/entrainement', libelle: 'Révision du jour terminée : accueil' },
    rejouerLibelle: 'Voir tout ce qui est à revoir'
  };
}
