// Lot 2 · étape 2.4 : ce que les exercices ont en commun pour « Mes erreurs » : la question de confiance (pratique
// seulement), le retour « Sûr, mais faux », et la fin d'un exercice refait. Règles : docs/decisions.md, D12.

import * as stockage from './storage.js';
import { aCorriger, mesErreurs, lienRefaire } from './journal.js';
import { typo } from './mise-en-page.js';

/** L'exercice a une erreur en attente : le refaire la corrige, sans rapporter d'XP. À lire AVANT noterReponse. */
export const estARefaire = (mode, id) => aCorriger(stockage.lire(), mode, id);
export const SANS_XP = 'Exercice refait : il ne rapporte pas d\'XP.';

// Ce que rapporte une bonne réponse, à côté du verdict : « +10 XP », ou « Erreur corrigée », qui ne rapporte rien (D12).
export const libelleGain = (gain, { raison }) => (gain ? `<span class="gain">+${gain} XP${raison ? ` · ${raison}` : ''}</span>` : raison === 'Erreur corrigée' ? `<span class="gain">${raison}</span>` : '');

// Un seul toucher, juste avant le verdict : « Sûr » ou « Pas sûr » valident tous les deux la réponse déjà choisie.
export function demanderConfiance(ancre, repondre, { question = 'Tu es sûr de toi ?', aide = 'Les deux boutons valident ta réponse.' } = {}) {
  document.querySelector('.confiance')?.remove();
  ancre.insertAdjacentHTML('afterend', `
    <div class="confiance" role="group" aria-labelledby="confiance-question" aria-describedby="confiance-aide" tabindex="-1">
      <p id="confiance-question" class="confiance-question">${typo(question)}</p>
      <p id="confiance-aide" class="confiance-aide">${aide} Ton score ne change pas.</p>
      <div class="confiance-boutons"><button class="btn" type="button" data-sur="1">Sûr</button><button class="btn" type="button" data-sur="0">Pas sûr</button></div>
    </div>`);
  const bloc = ancre.nextElementSibling;
  bloc.querySelectorAll('[data-sur]').forEach(b => b.addEventListener('click', () => { bloc.remove(); repondre(b.dataset.sur === '1'); }));
  bloc.focus({ preventScroll: true });
  bloc.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

export const blocSurFaux = (suite = 'C\'est noté dans ton Carnet.') => `<div class="sur-mais-faux"><p class="bloc-titre">Sûr, mais faux</p>
  <p>${typo(`Sur un chantier, tu aurais agi sans vérifier. Même sûr de toi, vérifie toujours. ${suite}`)}</p></div>`;

// Au bilan d'un exercice refait et réussi : l'erreur est corrigée, et la suivante est à un toucher.
// titre : faux quand le message du bilan garde quelque chose à dire (« raisonnement à revoir », méthode, score).
export function signalerCorrection(vue, mode, id, refait, titre = true) {
  const etat = stockage.lire();
  if (!refait || aCorriger(etat, mode, id)) return;
  const { secu, sur, autres, total } = mesErreurs(etat);
  const suivante = secu[0] ?? sur[0] ?? autres[0];
  if (titre) vue.querySelector('.bilan-message').textContent = 'Exercice réussi cette fois.';
  // &r= : si l'adresse est déjà ouverte (« Nouvelle panne cachée » ne la change pas), le lien agit quand même.
  if (suivante) vue.querySelectorAll('.actions .btn.principal').forEach(b => b.classList.remove('principal'));   // un seul bouton principal
  vue.querySelector('.bilan').insertAdjacentHTML('afterend', `
    <div class="erreur-corrigee" role="status"><p class="bloc-titre">Erreur corrigée</p>
      <p>${typo(`Elle passe dans « Corrigées », dans ton Carnet.${etat.stats[mode].elements[id].boite === 2 && mode !== 'schema' ? ' L\'exercice reviendra en révision demain, pour vérifier que ça tient.' : ''}`)}</p>
      ${suivante ? `<a class="btn principal" href="${lienRefaire(suivante)}&r=${Date.now()}">Erreur suivante (il en reste ${total})</a>` : '<a class="btn" href="#/entrainement/erreurs">Voir mes erreurs</a>'}</div>`);
}
