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
import { brancherRaccourcisChoix, suivreVerdicts } from './util.js';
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
  if (page === 'entrainement' && ['erreurs', 'bilan-test'].includes(id)) return '#/profil';
  if (page === 'entrainement' && id) return '#/entrainement';
  if (page === 'credits') return '#/profil';
  return null;
}

// Un écran qui échoue ou qui n'arrive pas : message clair, « Réessayer », « Retour à l'accueil » (secours.js, chargé avant
// les modules), et l'erreur est notée pour le bilan de test. Rien n'est écrit dans la progression.
const DELAI_ECRAN = 8000;   // ms
function renderErreur(err, vue) {
  definirTitre('Oups');
  globalThis.secours?.noter(err);
  if (globalThis.secours) globalThis.secours.montrer(vue);
  else vue.textContent = 'Cet écran ne s\'est pas chargé. Ta progression est gardée. Ferme l\'app, puis rouvre-la.';   // ancienne page encore en cache
  console.error(err);
}
function montrerEcran(ecran) {
  vue.replaceWith(ecran);
  vue = ecran;
  window.scrollTo(0, 0);
}

// Aller vers une route, même si c'est déjà celle de la barre d'adresse (le hashchange ne partirait pas).
function aller(hash) {
  if (location.hash === hash) router(); else location.hash = hash;
}

async function router() {
  try { await naviguer(); }
  catch (err) { const ecran = vue.cloneNode(false); renderErreur(err, ecran); montrerEcran(ecran); }
}

async function naviguer() {
  // Sas d'entrée : sans profil, aucun écran n'est rendu. Le sas recouvre tout jusqu'au choix.
  if (premierLancement(stockage.lire())) {
    ouvrirSas(profil => {
      if (profil === 'debutant') return aller('#/entrainement/socle');
      const h = location.hash;
      aller(!h || h.startsWith('#/bienvenue') ? '#/entrainement' : h);
    });
    return;
  }
  // Statuts des contenus (validé, en relecture, à vérifier), avant tout affichage. S'ils n'arrivent pas : tout est « à vérifier ».
  await Promise.race([chargerStatuts(), new Promise(r => setTimeout(r, 3000))]);
  const aNettoyer = nettoyages;
  nettoyages = [];
  for (const f of aNettoyer) try { f(); } catch (err) { globalThis.secours?.noter(err); }   // un écran mal fermé n'empêche pas d'ouvrir le suivant

  const route = lireHash();
  const { page, id, params } = route;
  const onglet = page === 'entrainement' && id === 'banc' ? 'banc' : page === 'entrainement' && ['carte', 'module'].includes(id) ? 'parcours' : ['erreurs', 'bilan-test'].includes(id) ? 'profil' : page;
  document.querySelectorAll('.tabbar a').forEach(a =>
    a.toggleAttribute('aria-current', a.dataset.onglet === onglet));
  boutonRetour.hidden = !pageParente(route);
  window.scrollTo(0, 0);

  // Chaque navigation dessine dans son propre écran, qui ne remplace l'écran affiché qu'une fois prêt ET seulement
  // s'il est toujours d'actualité : un écran lent à charger (données) ne s'affiche jamais par-dessus le suivant.
  const jeton = ++navigation;
  const ecran = vue.cloneNode(false);
  // Un écran lent (données) qui finit après une navigation plus récente ne réécrit pas le titre de l'écran affiché.
  let nom = '', enRetard = false;
  const ctx = { vue: ecran, definirTitre: texte => { nom = texte; if (jeton === navigation) definirTitre(texte); }, id, params, auNettoyage: f => nettoyages.push(f) };
  const depart = location.href;
  const tropLong = setTimeout(() => {
    if (jeton !== navigation) return;
    enRetard = true;
    const attente = vue.cloneNode(false);
    renderErreur(new Error(`Écran pas prêt en ${DELAI_ECRAN / 1000} s`), attente);
    montrerEcran(attente);   // l'écran qui finit par arriver prend sa place
  }, DELAI_ECRAN);
  try {
    switch (page) {
      case 'bienvenue': location.replace('#/entrainement'); break;   // le choix du profil se fait dans le sas
      case 'entrainement':
        if (!id) await renderEntrainement(ctx);
        else if (id === 'positionnement') await renderPositionnement(ctx);
        else if (id === 'revision') await renderRevision(ctx);
        else if (id === 'erreurs') await renderErreurs(ctx);
        else if (id === 'bilan-test') await (await import('./bilan-ecran.js')).renderBilanTest(ctx);   // chargé à la demande : jamais une raison de plus de ne pas démarrer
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
    if (!ecran.hasChildNodes() && location.href === depart) throw new Error('Écran vide');
    if (enRetard && nom && jeton === navigation) definirTitre(nom);
  } catch (err) {
    if (jeton === navigation) renderErreur(err, ecran); else globalThis.secours?.noter(err);
  }
  clearTimeout(tropLong);
  if (jeton === navigation && !ecran.hasChildNodes()) position--;   // écran qui redirige (location.replace) : l'adresse suivante prend sa place
  else if (jeton === navigation) montrerEcran(ecran);
}

// Séance ou exercice : la barre du bas est cachée (css), « Retour » est la sortie. Commencé ([data-commence]), on demande
// d'abord ; 'reprise' : une série se reprend là où on l'a laissée, le reste est à refaire depuis le début.
function peutQuitter() {
  const commence = vue.querySelector('[data-commence]')?.dataset.commence;
  return commence === undefined || confirm(commence === 'reprise'
    ? 'Quitter la séance ? Tes réponses sont gardées : tu pourras la reprendre depuis l\'accueil.'
    : 'Quitter cet exercice ? Il n\'est pas fini : tu le reprendras au début.');
}
let sortieConfirmee = false, refuse = false;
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
const marquer = () => { if (!history.state) history.replaceState({ n: position }, ''); };
marquer();
// Un rapport affiché : l'exercice est fini, le lien touché prend sa place dans l'historique. « Retour » ne repasse donc pas
// par des exercices finis, montrés comme neufs. Lien vers l'adresse déjà ouverte (« Séance suivante du module ») : on la rejoue.
document.addEventListener('click', ev => {
  const lien = ev.target.closest?.('a[href^="#/"]');
  if (!lien || !vue.querySelector('.bilan') || ev.defaultPrevented || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
  ev.preventDefault();
  if (lien.href === location.href) router();
  else { position--; location.replace(lien.href); }
});
document.addEventListener('click', marquer, true);   // un lien vers l'adresse déjà ouverte peut effacer le numéro, sans hashchange
window.addEventListener('hashchange', () => {
  if (refuse && location.href === adresse) return;   // l'adresse vient d'être remise
  const n = history.state?.n;
  if (n !== undefined && !sortieConfirmee && !peutQuitter()) { refuse = true; history.go(position - n || 1); return; }   // 0 rechargerait la page
  position = n ?? position + 1;
  sortieConfirmee = refuse = false;
  navigationInterne = true;
  adresse = location.href;
  marquer();
  router();
});
// Une adresse remplacée par celle d'avant (lien d'un rapport, écran qui redirige) est deux fois de suite dans l'historique :
// y revenir ne change rien à l'écran, et n'envoie pas de hashchange. « Retour » continue donc d'un cran.
window.addEventListener('popstate', () => {
  const n = history.state?.n;
  if (n === undefined || n >= position || location.href !== adresse) return;
  position = n;
  const parente = pageParente(lireHash());
  if (n) history.back(); else if (parente) location.assign(parente);
});

appliquerTheme();
appliquerProfil();
stockage.demanderPersistance().catch(() => {});   // refusée : l'app marche pareil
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
if (globalThis.secours) globalThis.secours.pret = true;   // tout est assemblé : une erreur ne veut plus dire que rien ne démarrera
