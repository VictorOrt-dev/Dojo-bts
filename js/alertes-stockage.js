// Bandeaux du stockage (interface) : arrêt du démarrage protégé, échec d'écriture. storage.js, service sans DOM,
// expose l'état (etatProtection, echecEcriture) et émet 'stockage:echec' et 'stockage:plus-recente' ; ce module l'affiche. Jamais bloquant,
// un seul bandeau à la fois par cause, fermé par « Compris ».

import * as stockage from './storage.js';
import { ecouter } from './evenements.js';

function bandeau(classes, contenu) {
  const el = document.createElement('div');
  el.className = classes;
  el.setAttribute('role', 'alert');
  el.innerHTML = '<p></p><button type="button" class="btn">Compris</button>';
  el.querySelector('p').append(...contenu);
  el.querySelector('button').addEventListener('click', () => el.remove());
  document.body.append(el);
}

const gras = texte => Object.assign(document.createElement('strong'), { textContent: texte });

// Échec d'écriture : signalé une seule fois par ouverture de l'app (storage.js), même si les échecs se répètent.
function afficherEchec({ plein }) {
  bandeau('alerte-stockage', [gras('Progression non enregistrée.'), ` ${plein
    ? 'Le stockage de ton téléphone est plein pour cette app.'
    : 'Le navigateur refuse l\'enregistrement (navigation privée ?).'} Exporte ta sauvegarde depuis le Carnet pour ne rien perdre.`]);
}

// Une version plus récente de l'app a écrit dans un autre onglet : cet onglet n'enregistre plus rien (storage.js).
function afficherPlusRecente() {
  bandeau('alerte-stockage alerte-protection', [gras('Progression non enregistrée dans cet onglet.'),
    ' Une version plus récente de l\'app est ouverte dans un autre onglet et y a enregistré ta progression. Recharge cette page, ou ferme cet onglet : rien n\'est enregistré ici d\'ici là.']);
}

// À appeler au démarrage, avant le premier écran (app.js).
export function brancherAlertesStockage() {
  const protection = stockage.etatProtection();
  if (protection) bandeau('alerte-stockage alerte-protection', [gras('Progression protégée.'), ' ', protection.message]);
  const deja = stockage.echecEcriture();
  if (deja) afficherEchec(deja);
  // Un autre onglet vient d'écrire : celui-ci se met à jour sans attendre sa prochaine modification.
  const autreOnglet = () => stockage.relire();
  window.addEventListener('storage', autreOnglet);
  const fin = [ecouter('stockage:echec', afficherEchec), ecouter('stockage:plus-recente', afficherPlusRecente), () => window.removeEventListener('storage', autreOnglet)];
  return () => fin.forEach(f => f());
}
