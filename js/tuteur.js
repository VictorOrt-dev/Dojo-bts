// Blocs « tuteur de terrain » communs à tous les modes, et la règle de la correction en deux temps :
// l'essentiel tout de suite (la réponse, une phrase de pourquoi, le risque), le reste sous « En savoir plus ».

import { esc } from './util.js';
import { typo } from './mise-en-page.js';
import { annoterNorme, notesNorme } from './normes.js';

export const MOTS_POURQUOI = 22;   // au-delà, le pourquoi s'arrête à la fin d'une phrase

const compterMots = texte => String(texte ?? '').trim().split(/\s+/).filter(Boolean).length;

// Les premières phrases entières d'un texte, sans dépasser `max` mots.
// Une fin de phrase = . ! ? suivi d'une espace et d'une majuscule (ou d'une parenthèse) : « § 411.3.3 » ou « 2,4 kΩ » ne coupent rien.
// La première phrase est toujours entière : coupée, elle perdait sa conclusion (la conséquence, la formule). D14.
export function resume(texte, max) {
  const t = String(texte ?? '').trim();
  const phrases = t.split(/(?<=[.!?])\s+(?=[A-ZÀ-ÖØ-Þ«(])/);
  let court = phrases[0];
  for (const phrase of phrases.slice(1)) {
    if (compterMots(court) + compterMots(phrase) > max) break;
    court = `${court} ${phrase}`;
  }
  return { court, complet: court.length >= t.length };
}

// Nombre de mots de l'essentiel d'une correction (utilisé par les tests pour tenir la promesse des ~60 mots).
export const motsEssentiel = (...textes) => textes.reduce((n, t) => n + compterMots(t), 0);

// Le risque, toujours en entier (D14) : sa fin est presque toujours la conséquence pour l'humain.
export function blocRisque(risque) {
  return risque ? `<div class="risque"><p class="lecon-titre">Le risque, en vrai</p><p>${esc(typo(risque))}</p></div>` : '';
}

// Plus rien à compléter. shortcut: export gardé pour js/variateur-ecran.js, et pour un téléphone qui a encore les anciens
// écrans en cache (10 min après un déploiement) ; à retirer avec son dernier appel, au déploiement suivant.
export const risqueComplet = () => '';

// Référence normative, avec l'édition de chaque norme citée (js/normes.js).
export function ligneNorme(norme) {
  if (!norme) return '';
  return `<p class="norme"><span>Réf.</span> ${esc(typo(annoterNorme(norme)))}</p>`
    + notesNorme(norme).map(n => `<p class="note-marge">${esc(typo(n))}</p>`).join('');
}

// Accordéon « En savoir plus » : tout ce qui n'est pas indispensable sur le moment.
export function enSavoirPlus(contenu, libelle = 'En savoir plus') {
  return contenu.trim() ? `<details class="approfondir en-savoir-plus"><summary>${esc(libelle)}</summary>${contenu}</details>` : '';
}
