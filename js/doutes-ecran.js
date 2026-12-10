// Doutes signalés, côté écran (audit du 6 décembre 2026, D4 ; décisions du porteur, 10 décembre).
// - Sous chaque correction pas encore validée, statuts.noteCorrection() met une ligne courte et « Signaler un doute ».
//   Un toucher garde le contenu dans la liste des doutes (sur le téléphone, storage.js) et le confirme sur place.
// - La notice complète (ce que veut dire « à vérifier », à quoi sert le bouton) n'est montrée qu'une fois : sur la
//   première correction non validée affichée, puis plus jamais.
// - Le Carnet liste les doutes ; « Copier la liste » les met dans le presse-papiers, pour les envoyer à un formateur.

import * as stockage from './storage.js';
import { retirerDoute, ajouterDoute, texteDoutes } from './doutes.js';
import { jourLocal } from './badges.js';
import { esc } from './util.js';

export const NOTICE = 'À lire une fois : une correction « à vérifier » ou « en relecture » n\'a pas encore été relue par un formateur, et peut contenir une erreur. Sur une vraie installation, seuls la norme et un professionnel qualifié font foi. Un doute ? Touche « Signaler un doute » : la correction est gardée dans ton Carnet, d\'où tu peux copier la liste pour l\'envoyer à un formateur.';

// La notice, sur la première mention de correction qui apparaît, si elle n'a jamais été montrée. true : plus rien à guetter.
function afficherNotice() {
  if (stockage.lireDoutes().notice) return true;
  const note = document.querySelector('.note-statut');
  if (!note) return false;
  note.insertAdjacentHTML('afterbegin', `<p class="notice-statut">${esc(NOTICE)}</p>`);
  stockage.modifierDoutes(d => ({ ...d, notice: true }));
  return true;
}

function signaler(bouton) {
  const cle = bouton.dataset.cle ?? '';
  const ok = stockage.modifierDoutes(d => ajouterDoute(d, { cle, titre: bouton.dataset.titre ?? '', le: jourLocal() }))
    && stockage.lireDoutes().liste.some(x => x.cle === cle);
  const message = ok ? 'Doute noté : il t\'attend dans le Carnet.' : 'Impossible de noter ce doute pour l\'instant.';
  const note = bouton.parentElement?.querySelector('.doute-note');
  if (note) note.textContent = message;
  else bouton.insertAdjacentHTML('afterend', `<p class="doute-note" role="status">${message}</p>`);
  if (ok) bouton.remove();   // en cas d'échec, le bouton reste : on peut réessayer
}

/** Au démarrage de l'app : boutons « Signaler un doute » de tous les écrans, notice montrée une fois. */
export function brancherDoutes() {
  document.addEventListener('click', ev => {
    const bouton = ev.target instanceof Element ? ev.target.closest('.signaler-doute') : null;
    if (bouton) signaler(bouton);
  });
  if (afficherNotice()) return;
  // Le stockage n'est relu qu'une fois une mention affichée (le banc change le DOM à chaque geste).
  const guet = new MutationObserver(() => { if (document.querySelector('.note-statut') && afficherNotice()) guet.disconnect(); });
  guet.observe(document.body, { childList: true, subtree: true });
}

/** Bloc « Doutes signalés » du Carnet (section Progression, sous « À réviser »). */
export function sectionDoutes() {
  const { liste } = stockage.lireDoutes();
  return `<div class="doutes-carnet" role="group" aria-labelledby="doutes-titre">
      <h3 id="doutes-titre" class="doutes-titre">Doutes signalés</h3>
      ${liste.length ? `<p class="discret petit">${liste.length} correction${liste.length > 1 ? 's' : ''} gardée${liste.length > 1 ? 's' : ''} de côté. Copie la liste pour l'envoyer à un formateur.</p>
      <ul class="liste-doutes">${liste.map(x => `
        <li><span class="doute-titre">${esc(x.titre || x.cle)}</span><span class="discret petit">Signalé le ${esc(x.le.split('-').reverse().join('/'))}</span>
          <button type="button" class="retirer-doute" data-cle="${esc(x.cle)}" aria-label="Retirer le doute : ${esc(x.titre || x.cle)}">Retirer</button></li>`).join('')}
      </ul>
      <button type="button" class="btn" id="copier-doutes">Copier la liste</button>
      <p class="discret petit" id="doutes-etat" role="status"></p>` : '<p class="discret">Aucun doute signalé. Sous chaque correction pas encore validée par un formateur, « Signaler un doute » la garde ici.</p>'}
    </div>`;
}

/** Boutons de la section : copier la liste, retirer un doute (la section est redessinée). */
export function brancherSectionDoutes(vue) {
  const section = vue.querySelector('.doutes-carnet');
  if (!section) return;
  section.querySelector('#copier-doutes')?.addEventListener('click', async () => {
    const texte = texteDoutes(stockage.lireDoutes().liste);
    const etat = section.querySelector('#doutes-etat');
    try {
      await navigator.clipboard.writeText(texte);
      etat.textContent = 'Liste copiée : colle-la dans un message à ton formateur.';
    } catch {
      // Presse-papiers refusé : le texte s'affiche, sélectionné, pour une copie à la main.
      etat.innerHTML = `Copie impossible ici : sélectionne le texte ci-dessous et copie-le.<textarea class="doutes-texte" readonly rows="6">${esc(texte)}</textarea>`;
      etat.querySelector('textarea')?.select();
    }
  });
  section.querySelectorAll('.retirer-doute').forEach(b => b.addEventListener('click', () => {
    const ok = stockage.modifierDoutes(d => retirerDoute(d, b.dataset.cle));
    section.outerHTML = sectionDoutes();
    brancherSectionDoutes(vue);
    const etat = vue.querySelector('#doutes-etat');
    if (!ok && etat) etat.textContent = 'Impossible de retirer ce doute pour l\'instant.';
  }));
}
