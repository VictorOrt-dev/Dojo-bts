// Page interne « Charte » (#/charte) : tous les composants de la charte « Étincelle » et leurs états, dans les deux
// thèmes (docs/charte-style.md, section 10). Hors de la navigation : une référence et un test visuel, pas un écran
// d'apprentissage. Chaque thème est un bloc « etincelle » avec son propre data-theme (clair = « porcelaine »).

import { bornier } from './atelier.js';

const JETONS = ['--fond', '--surface', '--surface-2', '--bordure', '--texte', '--texte-2', '--texte-3', '--etincelle',
  '--etincelle-texte', '--etincelle-fond', '--succes', '--succes-texte', '--succes-fond', '--danger', '--danger-texte',
  '--danger-fond', '--erreur', '--bouton', '--bouton-texte', '--bouton-ombre'];

const reponse = (lettre, texte, etat = '', { desactive = false, danger = false } = {}) =>
  `<button class="choix-btn${etat ? ` ${etat}` : ''}" type="button"${desactive ? ' disabled' : ''}><span class="choix-touche">${lettre}</span>`
  + `<span>${texte}${danger ? '<span class="etiquette-danger">Danger</span>' : ''}</span></button>`;

function theme(nom, id) {
  return `
    <section class="etincelle charte-theme" data-theme="${id}" aria-label="Thème ${nom}" data-sans-lexique>
      <h2>Thème ${nom}</h2>
      <p class="libelle-charte">Module S03 · niveau I</p>

      <div class="charte-bloc">
        <h3>Couleurs (jetons)</h3>
        <ul class="charte-nuancier">${JETONS.map(j => `<li><i style="--c: var(${j})"></i>${j.slice(2)}</li>`).join('')}</ul>
      </div>

      <div class="charte-bloc">
        <h3>Typographie</h3>
        <p class="titre-ecran">Titre d'écran</p>
        <p class="question">Question : avant de toucher un conducteur, que vérifies-tu ?</p>
        <p>Corps et correction : Inter 15 px, interligne 22 px.</p>
      </div>

      <div class="charte-bloc">
        <h3>Barre de progression « circuit »</h3>
        <div class="session-entete">
          <div class="session-chiffres"><span>Question 04/10</span><span class="session-score">Score 02</span></div>
          ${bornier(3, [true, false, true], 10)}
        </div>
      </div>

      <div class="charte-bloc">
        <h3>Réponse : neutre, choisie, bonne, mauvaise, danger</h3>
        <div class="choix">
          ${reponse('A', 'Neutre : à toucher')}
          ${reponse('B', 'Choisie : touchée, en attente', 'choisie')}
          ${reponse('C', 'Bonne réponse', 'juste', { desactive: true })}
          ${reponse('D', 'Mauvaise réponse, sans danger', 'faux', { desactive: true })}
          ${reponse('E', 'Réponse dangereuse', 'danger', { desactive: true, danger: true })}
          ${reponse('F', 'Non choisie, après la réponse', '', { desactive: true })}
          ${reponse('G', 'Acceptable, pas idéale (cas de panne)', 'moyen', { desactive: true })}
        </div>
      </div>

      <div class="charte-bloc">
        <h3>Deux grands choix (calculs)</h3>
        <div class="choix choix-2">${reponse('A', 'Oui')}${reponse('B', 'Non')}</div>
      </div>

      <div class="charte-bloc">
        <h3>Boutons tactiles</h3>
        <div class="actions">
          <button class="btn principal" type="button">Continuer</button>
          <button class="btn" type="button">Je ne sais pas encore</button>
          <button class="btn" type="button">Quitter</button>
          <button class="btn fait" type="button">Étape faite</button>
          <button class="btn danger" type="button">Tout effacer</button>
        </div>
      </div>

      <div class="charte-bloc">
        <h3>Pastilles</h3>
        <p class="charte-pastilles">
          <span class="pastille-xp">+10 XP</span>
          <span class="pastille-xp">Série de 3 jours</span>
          <span class="pastille-risque">Risque : électrisation</span>
          <span class="norme"><span>Norme</span> NF C 18-510</span>
          <span class="badge-relecture badge-statut statut-a-verifier">À vérifier</span>
        </p>
      </div>

      <div class="charte-bloc">
        <h3>Carte vedette de l'accueil</h3>
        <a class="prochaine" href="#/charte" aria-label="Exemple de carte d'accueil">
          <span class="prochaine-tete"><span class="prochaine-surtitre">Ta prochaine séance</span><span class="prochaine-badge">Nouveau module</span></span>
          <span class="prochaine-module"><span class="pastille-module">S03</span></span>
          <span class="prochaine-titre">La consignation</span>
          <span class="prochaine-desc">Je sais consigner un départ et vérifier l'absence de tension.</span>
          <span class="prochaine-etape"><span class="prochaine-jauge">${bornier(3, ['juste', 'juste', 'juste'], 8)}</span></span>
          <span class="prochaine-manque">Pour maîtriser : 3/8 questions vues · 0/2 séances réussies</span>
          <span class="prochaine-go">Commencer la séance</span>
        </a>
      </div>

      <div class="charte-bloc">
        <h3>Feuille de correction : bonne réponse</h3>
        <section class="explication est-juste">
          <p class="verdict"><span class="tampon">Bien vu.</span><span class="gain">+10 XP</span></p>
          <p>Explication : le pourquoi physique, en 70 mots au plus, comme un tuteur sur le chantier.</p>
          <p class="charte-pastilles"><span class="pastille-risque">Risque : électrisation</span><span class="norme"><span>Norme</span> NF C 18-510</span></p>
          <div class="action-collee"><button class="btn principal" type="button">Continuer</button></div>
        </section>
      </div>

      <div class="charte-bloc">
        <h3>Feuille de correction : mauvaise réponse</h3>
        <section class="explication est-faux">
          <p class="verdict"><span class="tampon">Pas encore.</span></p>
          <p>Il fallait : la bonne réponse, puis pourquoi ce choix ne convient pas.</p>
          <div class="action-collee"><button class="btn principal" type="button">Continuer</button></div>
        </section>
      </div>

      <div class="charte-bloc">
        <h3>Feuille de correction : erreur de sécurité</h3>
        <section class="explication est-danger">
          <p class="verdict"><span class="tampon">Erreur de sécurité</span><span class="gain">Danger</span></p>
          <p>Ce geste expose à un choc électrique : le danger est dit d'abord, avant tout le reste.</p>
          <p class="charte-pastilles"><span class="pastille-risque">Risque : électrisation</span><span class="norme"><span>Norme</span> NF C 18-510</span></p>
          <div class="action-collee"><button class="btn principal" type="button">Refaire</button></div>
        </section>
      </div>
    </section>`;
}

export function renderCharte({ vue, definirTitre }) {
  definirTitre('Charte');
  vue.innerHTML = `
    <p class="discret petit">Page interne : la charte « Étincelle » et ses composants, dans les deux thèmes. Elle n'est pas dans la navigation.</p>
    ${theme('clair', 'porcelaine')}
    ${theme('sombre', 'bakelite')}`;
}
