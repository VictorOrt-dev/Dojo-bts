// Point d'entrée : routeur par hash.
//   #/entrainement (accueil)  #/entrainement/reco  #/entrainement/calcul  #/entrainement/panne  #/entrainement/banc  #/entrainement/depannage
//   #/entrainement/positionnement  #/bienvenue (premier lancement)  #/profil (Carnet). Anciens liens redirigés : #/dojo… → #/entrainement… ; #/cours et #/fiche/… (module retiré) → accueil.
// Chaque écran est une fonction render*(ctx) qui remplit l'élément #vue.

import { renderProfil } from './profil.js';
import { renderEntrainement } from './entrainement.js';
import { renderReco } from './quiz.js';
import { renderCalcul } from './calcul.js';
import { renderPanne } from './panne.js';
import { renderBanc } from './banc.js';
import { ouvrirSas, appliquerProfil } from './bienvenue.js';
import { renderPositionnement } from './positionnement.js';
import { renderRevision } from './revision.js';
import { renderIsolement } from './isolement.js';
import { renderDepannage } from './depannage-ecran.js';
import { renderExamen } from './examen.js';
import { renderSocle } from './socle.js';
import { brancherLexique, renderLexique } from './lexique.js';
import { renderMemos } from './memos.js';
import { premierLancement } from './parcours.js';
import { appliquerTheme } from './theme.js';
import * as stockage from './storage.js';
import { esc, brancherRaccourcisChoix, suivreVerdicts } from './util.js';
import { renderCarte, renderModule } from './carte.js';
import { renderSchema } from './schema.js';
import { renderLogique } from './logique-ecran.js';
import { renderCharte } from './charte.js';
import { renderCredits } from './credits.js';
import { chargerStatuts } from './statuts.js';
import { brancherBoutonSon, brancherClics, jouer } from './sons.js';
import { etincelleXP } from './mouvement.js';
import { activerHorsConnexion } from './mise-a-jour.js';
import { brancherAlertesStockage } from './alertes-stockage.js';
import { brancherFelicitations } from './celebration.js';
import { brancherAnnoncesInsignes, vibrer } from './insignes.js';
import { brancherDoutes } from './doutes-ecran.js';
import { renderErreurs } from './journal-ecran.js';

// Les services (storage.js, xp.js, recompenses.js) n'affichent rien : ils émettent des événements (evenements.js).
// L'interface s'y abonne ici, avant le premier écran.
brancherAlertesStockage();
brancherFelicitations();
brancherAnnoncesInsignes();
brancherDoutes();

let vue = document.getElementById('vue');
let navigation = 0;            // numéro de la navigation en cours (voir router)
const titre = document.getElementById('titre');
const boutonRetour = document.getElementById('retour');
let navigationInterne = false; // vrai dès qu'on a navigué dans l'app : "Retour" peut alors utiliser l'historique
let nettoyages = [];           // fonctions à appeler en quittant l'écran courant (ex. retirer un écouteur clavier)

function definirTitre(texte) {
  titre.textContent = texte;
  document.title = `${texte} · Elec learning`;
}

function lireHash() {
  const [chemin, requete = ''] = (location.hash.slice(2) || 'entrainement').split('?');
  const [page, id] = chemin.split('/');
  return { page, id: id && decodeURIComponent(id), params: new URLSearchParams(requete) };
}

// Page vers laquelle revient le bouton "Retour" (null = pas de bouton).
function pageParente({ page, id }) {
  if (page === 'entrainement' && id === 'erreurs') return '#/profil';
  if (page === 'entrainement' && id) return '#/entrainement';
  if (page === 'credits') return '#/profil';
  return null;
}

function renderErreur(err, vue) {
  definirTitre('Oups');
  const fichierLocal = location.protocol === 'file:';
  vue.innerHTML = `
    <header class="frontispice">
      <p class="surtitre">Erreur</p>
      <h2 class="titre-chapitre">Page <em>illisible</em></h2>
    </header>
    <p class="note-marge">${esc(err.message)}</p>
    ${fichierLocal ? '<p class="espace">Le fichier a été ouvert directement. Lance un petit serveur : <code>python3 -m http.server</code>, puis ouvre <code>http://localhost:8000</code>.</p>' : ''}
    <div class="actions"><button id="reessayer" class="btn principal" type="button">Réessayer</button></div>`;
  vue.querySelector('#reessayer').addEventListener('click', () => location.reload());   // pas de onclick : la CSP l'interdit
  console.error(err);
}

// Aller vers une route, même si c'est déjà celle de la barre d'adresse (le hashchange ne partirait pas).
function aller(hash) {
  if (location.hash === hash) router(); else location.hash = hash;
}

async function router() {
  // Sas d'entrée : sans profil, aucun écran n'est rendu. Le sas recouvre tout jusqu'au choix.
  if (premierLancement(stockage.lire())) {
    ouvrirSas(profil => {
      if (profil === 'debutant') return aller('#/entrainement/socle');
      const h = location.hash;
      aller(!h || h.startsWith('#/bienvenue') ? '#/entrainement' : h);
    });
    return;
  }
  await chargerStatuts();   // statuts des contenus (validé, en relecture, à vérifier), avant tout affichage
  nettoyages.forEach(f => f());
  nettoyages = [];

  const route = lireHash();
  const { page, id, params } = route;
  const onglet = page === 'entrainement' && id === 'banc' ? 'banc' : page === 'entrainement' && ['carte', 'module'].includes(id) ? 'parcours' : id === 'erreurs' ? 'profil' : page;
  document.querySelectorAll('.tabbar a').forEach(a =>
    a.toggleAttribute('aria-current', a.dataset.onglet === onglet));
  boutonRetour.hidden = !pageParente(route);
  window.scrollTo(0, 0);

  // Chaque navigation dessine dans son propre écran, qui ne remplace l'écran affiché qu'une fois prêt ET seulement
  // s'il est toujours d'actualité : un écran lent à charger (données) ne s'affiche jamais par-dessus le suivant.
  const jeton = ++navigation;
  const ecran = vue.cloneNode(false);
  // Un écran lent (données) qui finit après une navigation plus récente ne réécrit pas le titre de l'écran affiché.
  const ctx = { vue: ecran, definirTitre: texte => { if (jeton === navigation) definirTitre(texte); }, id, params, auNettoyage: f => nettoyages.push(f) };
  try {
    switch (page) {
      case 'bienvenue': location.replace('#/entrainement'); break;   // le choix du profil se fait dans le sas
      case 'entrainement':
        if (!id) await renderEntrainement(ctx);
        else if (id === 'positionnement') await renderPositionnement(ctx);
        else if (id === 'revision') await renderRevision(ctx);
        else if (id === 'erreurs') await renderErreurs(ctx);
        else if (id === 'isolement') await renderIsolement(ctx);
        else if (id === 'depannage') await renderDepannage(ctx);
        else if (id === 'examen') await renderExamen(ctx);
        else if (id === 'lexique') renderLexique(ctx);
        else if (id === 'socle') renderSocle(ctx);
        else if (id === 'memos') await renderMemos(ctx);
        else if (id === 'reco') await renderReco(ctx);
        else if (id === 'calcul') renderCalcul(ctx);
        else if (id === 'panne') await renderPanne(ctx);
        else if (id === 'banc') await renderBanc(ctx);
        else if (id === 'carte') await renderCarte(ctx);
        else if (id === 'schema') await renderSchema(ctx);
        else if (id === 'logique') await renderLogique(ctx);
        else if (id === 'module') await renderModule(ctx);
        else location.replace('#/entrainement');
        break;
      case 'dojo': // ancien nom de l'app : on redirige les anciens liens
        location.replace(location.hash.replace('#/dojo', '#/entrainement'));
        break;
      case 'profil': await renderProfil(ctx); break;
      case 'charte': renderCharte(ctx); break;   // page interne de la charte Étincelle, hors navigation
      case 'credits': renderCredits(ctx); break;   // crédits des photos, depuis le Carnet
      default: location.replace('#/entrainement');
    }
  } catch (err) {
    renderErreur(err, ecran);
  }
  if (jeton === navigation && !ecran.hasChildNodes()) { position--; remplace = location.href; }   // écran qui redirige (location.replace) : l'adresse suivante prend sa place
  else if (jeton === navigation) {
    vue.replaceWith(ecran);
    vue = ecran;
    window.scrollTo(0, 0);
  }
}

// Séance ou exercice : la barre du bas est cachée (css), « Retour » est la sortie. Commencé ([data-commence]), on demande
// d'abord ; 'reprise' : une série se reprend là où on l'a laissée, le reste est à refaire depuis le début.
function peutQuitter() {
  const commence = vue.querySelector('[data-commence]')?.dataset.commence;
  return commence === undefined || confirm(commence === 'reprise'
    ? 'Quitter la séance ? Tes réponses sont gardées : tu pourras la reprendre depuis l\'accueil.'
    : 'Quitter cet exercice ? Il n\'est pas fini : tu le reprendras au début.');
}
let sortieConfirmee = false, refuse = false, remplace = '';   // remplace : l'adresse qui prend la place de celle-ci
boutonRetour.addEventListener('click', () => {
  if (!peutQuitter()) return;
  if (navigationInterne && position) { sortieConfirmee = true; history.back(); }
  else location.assign(pageParente(lireHash()) ?? '#/entrainement');
});

// Le geste « retour » du téléphone (ou le bouton du navigateur) ne s'empêche pas : quand on l'apprend, l'adresse a déjà
// changé. L'écran, lui, n'a pas bougé : même question, et si c'est non, on revient à l'adresse sans rien redessiner (sans en
// ajouter une : Chromium saute celles ajoutées sans toucher la page, et le geste suivant quitterait l'app sans demander).
// history.state.n numérote les adresses déjà ouvertes : un lien touché en arrive une neuve, sans numéro, et n'est pas concerné.
let adresse = location.href;
let position = history.state?.n ?? 0;
const adresses = { [position]: adresse, [position - 1]: history.state?.avant };   // par numéro
// `avant` : l'adresse d'où l'on vient, gardée avec le numéro, car un rechargement vide `adresses`.
const marquer = () => { if (!history.state) history.replaceState({ n: position, avant: adresses[position - 1] }, ''); };
marquer();
// Un rapport affiché : l'exercice est fini, le lien touché prend sa place dans l'historique. « Retour » ne repasse donc pas
// par des exercices finis, montrés comme neufs. Lien vers l'adresse déjà ouverte (« Séance suivante du module ») : on la rejoue.
document.addEventListener('click', ev => {
  const lien = ev.target.closest?.('a[href^="#/"]');
  if (!lien || !vue.querySelector('.bilan') || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  ev.preventDefault();
  if (lien.href === location.href) router();
  else { position--; remplace = lien.href; location.replace(lien.href); }
});
document.addEventListener('click', marquer, true);   // un lien vers l'adresse déjà ouverte peut effacer le numéro, sans hashchange
window.addEventListener('hashchange', () => {
  if (refuse && location.href === adresse) return;   // l'adresse vient d'être remise
  const n = history.state?.n;
  if (n !== undefined && !sortieConfirmee && !peutQuitter()) { refuse = true; history.go(position - n || 1); return; }   // 0 rechargerait la page
  position = n ?? position + 1;
  sortieConfirmee = refuse = false;
  navigationInterne = true;
  adresse = adresses[position] = location.href;
  adresses[position - 1] ??= history.state?.avant;
  marquer();
  // Une adresse remplacée par celle d'avant (lien d'un rapport, écran qui redirige) : la même deux fois de suite, et « Retour »
  // ne ferait rien. On recule d'une ; l'adresse ne change pas, donc sans hashchange.
  if (adresse === remplace && adresse === adresses[position - 1]) { position--; history.back(); }
  remplace = '';
  router();
});

appliquerTheme();
appliquerProfil();
stockage.demanderPersistance();
brancherLexique();
brancherRaccourcisChoix();
suivreVerdicts(section => {
  if (section.matches('.est-danger')) { jouer('danger'); vibrer([30, 50, 30]); return; }   // erreur de sécurité : on doit la sentir, sans étincelle
  jouer(section.matches('.est-juste, .est-bon') ? 'juste' : section.matches('.est-faux, .est-mauvais') ? 'faux' : 'clic');
  etincelleXP(section);
});
brancherClics();
brancherBoutonSon(document.getElementById('bouton-son'));
router();

// Mode hors ligne et mises à jour (voir sw.js et mise-a-jour.js).
activerHorsConnexion();
