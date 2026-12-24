// iPhone, app ouverte dans Safari : au bout de 7 jours sans visite, Safari peut effacer la progression. Conseil affiché sur
// l'accueil, sous la première carte, jusqu'à « Compris ». navigator.standalone n'existe que sur iOS (true : app installée).

import * as stockage from './storage.js';

export function conseilInstallation(etat) {
  if (navigator.standalone !== false || etat.preferences?.conseilInstall) return '';
  return `
    <aside class="rappel-sauvegarde" id="conseil-install" aria-label="Installer l'app">
      <p class="rappel-sauvegarde-titre">Installe l'app sur ton iPhone</p>
      <p>Dans Safari : Partager, puis « Sur l'écran d'accueil ». Sinon, Safari peut effacer ta progression après 7 jours sans visite.${etat.xp ? ' L\'app installée peut repartir de zéro : exporte d\'abord ta sauvegarde (Carnet), puis importe-la dedans.' : ''}</p>
      <div class="rappel-sauvegarde-actions"><button type="button" class="btn" id="conseil-compris">Compris</button></div>
    </aside>`;
}

export function brancherConseil(vue) {
  vue.querySelector('#conseil-compris')?.addEventListener('click', () => {
    stockage.modifier(e => { e.preferences = { ...e.preferences, conseilInstall: true }; });
    vue.querySelector('#conseil-install').remove();
  });
}
