// Écran « Mes erreurs » (#/entrainement/erreurs, depuis le Carnet) et sa carte dans le Carnet : les erreurs à corriger,
// celles de sécurité d'abord, chacune avec « Refaire ». Le tri et les règles sont dans journal.js (logique pure).
// Un titre ne donne jamais la réponse : au banc, le symptôme ; pour une question, son énoncé et son image.

import * as stockage from './storage.js';
import { mesErreurs, lienRefaire } from './journal.js';
import { chargerQuestions, chargerPannes, chargerScenarios, chargerBanc, chargerDepannages } from './donnees.js';
import { chargerLogique } from './logique-donnees.js';
import { GENERATEURS } from './calcul.js';
import { CIRCUITS } from './banc-profils.js';
import { enRevision } from './leitner.js';
import { sourceVisuel } from './photos.js';
import { frontispice, ligneEtat, typo } from './mise-en-page.js';
import { jourLocal } from './badges.js';
import { esc } from './util.js';

const NOMS = { reco: 'Question', calcul: 'Calcul', panne: 'Cas de panne', banc: 'Banc de mesure', isolement: 'Mesure d\'isolement', depannage: 'Dépannage', schema: 'Logique câblée' };
const FEMININS = ['reco', 'isolement', 'schema'];
const DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long' });

function quand(t) {
  const hier = new Date();
  hier.setDate(hier.getDate() - 1);
  const jour = jourLocal(new Date(t));
  return jour === jourLocal() ? 'aujourd\'hui' : jour === jourLocal(hier) ? 'hier' : `le ${DATE.format(t)}`;
}
// « Mettre un fusible… » devient « mettre un fusible… » après les deux points ; « VAT… » reste tel quel.
const enMinuscule = t => (/^\p{Lu}\p{Ll}/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t).replace(/\.$/, '');

const ligne = (n, un, plusieurs, classe = '') => (n ? `<li class="${classe}"><b>${n}</b>${typo(n > 1 ? plusieurs : un)}</li>` : '');

/** Carte « Mes erreurs » du Carnet. */
export function carteErreurs(etat) {
  const { secu, sur, autres, corrigees, total } = mesErreurs(etat);
  const autre = secu.length || sur.length ? 'autre ' : '', autresMot = autre ? 'autres ' : '';
  return `<section class="bloc-erreurs">
    <h3>Mes erreurs</h3>
    ${total ? '' : '<p>Aucune erreur à corriger pour l\'instant.</p>'}
    ${total || corrigees.length ? `<ul>
      ${ligne(secu.length, 'erreur de sécurité à corriger', 'erreurs de sécurité à corriger', 'secu')}
      ${ligne(sur.length, 'Sûr, mais faux', 'Sûr, mais faux', 'sur')}
      ${ligne(autres.length, `${autre}erreur`, `${autresMot}erreurs`)}
      ${ligne(corrigees.length, 'corrigée', 'corrigées', 'ok')}</ul>` : ''}
    <a class="btn${total ? ' principal' : ''}" href="#/entrainement/erreurs">${total ? 'Corriger mes erreurs' : 'Voir mes erreurs'}</a>
  </section>`;
}

function blocRevision(etat) {
  const tout = enRevision(etat);
  const dus = tout.filter(r => r.du).length;
  const texte = !tout.length ? 'À réviser : aucune erreur enregistrée.'
    : dus ? `À réviser : ${dus} élément${dus > 1 ? 's' : ''} à revoir maintenant (${tout.length} en révision).`
      : `À réviser : rien pour aujourd'hui (${tout.length} en révision, à revoir plus tard).`;
  return `<div class="revision-carnet">${ligneEtat(dus ? 'attention' : 'neutre', esc(texte))}
    ${tout.length ? '<div class="actions"><a class="btn" href="#/entrainement/revision">Voir ma révision</a></div>' : ''}</div>`;
}

export async function renderErreurs({ vue, definirTitre }) {
  definirTitre('Mes erreurs');
  const [questions, cas, bancs, iso, dep, logique] = await Promise.all([
    chargerQuestions(), chargerPannes(), Promise.all(CIRCUITS.map(c => chargerBanc(c.id))), chargerScenarios(), chargerDepannages().catch(() => []), chargerLogique()
  ]);
  const contenu = {
    reco: questions, calcul: GENERATEURS, panne: cas, banc: bancs.flatMap(b => b.pannes), isolement: iso, depannage: dep, schema: logique.exercices
  };
  const fiche = e => contenu[e.mode].find(x => x.id === e.id);
  const etat = stockage.lire();
  const tri = mesErreurs(etat);
  const [secu, sur, autres, corrigees] = [tri.secu, tri.sur, tri.autres, tri.corrigees].map(l => l.filter(fiche));   // contenu inconnu : ignoré
  // « Je ne sais pas encore », sans vraie erreur depuis (xp.js › promesse) : à part, ce n'est pas une erreur.
  const inconnue = e => etat.stats?.[e.mode]?.elements?.[e.id]?.nsp === 'du';
  const [aDecouvrir, vraies] = [autres.filter(inconnue), autres.filter(e => !inconnue(e))];
  let premier = true;

  const carte = e => {
    const x = fiche(e);
    const date = e.corrige ? ` · corrigé${FEMININS.includes(e.mode) ? 'e' : ''} ${quand(e.corrige)}` : e.t ? ` · ${quand(e.t)}` : '';
    const titre = esc(typo(e.mode === 'banc' ? x.symptome : x.question ?? x.titre));
    const bouton = `<a class="btn${premier && !e.corrige ? ' principal' : ''}" href="${lienRefaire(e)}">Refaire<span class="visuellement-cache"> : ${titre}</span></a>`;
    if (!e.corrige) premier = false;
    return `<li class="erreur-carte${x.image && e.mode === 'reco' ? ' avec-visuel' : ''}" data-erreur="${esc(`${e.mode}:${e.id}`)}">
      ${x.image && e.mode === 'reco' ? `<img class="erreur-visuel" src="${esc(sourceVisuel(x.image))}" alt="">` : ''}
      <div><p class="erreur-meta">${NOMS[e.mode]}${date}</p><p class="erreur-titre">${titre}</p>
        ${e.geste && !e.corrige ? `<p class="erreur-geste">${typo(`${['reco', 'schema'].includes(e.mode) ? 'Ta réponse' : 'Ton geste'} : ${esc(enMinuscule(e.geste))}`)}</p>` : ''}
        ${e.sur && !e.corrige && e.secu ? '<span class="badge-sur">Sûr, mais faux</span>' : ''}</div>
      ${e.corrige ? '<span class="corrigee-ok">✓ Corrigée</span>' : bouton}</li>`;
  };
  const groupe = (classe, titre, liste, pourquoi = '') => (liste.length ? `<section class="journal-groupe ${classe}">
    <h3>${titre} <span class="nb">${liste.length}</span></h3>${pourquoi ? `<p class="pourquoi">${typo(pourquoi)}</p>` : ''}
    <ul class="journal-liste">${liste.map(carte).join('')}</ul></section>` : '');
  const reste = secu.length + sur.length + autres.length;

  vue.innerHTML = `
    ${frontispice({ surtitre: 'Carnet', titre: 'Mes', italique: 'erreurs', chapo: reste
      ? typo('Refais l\'exercice. Réussi, l\'erreur passe dans « Corrigées ».')
      : 'Quand tu te trompes, l\'erreur vient ici (sauf dans les séances « Schéma électrique »). Tu refais l\'exercice quand tu veux.' })}
    ${reste ? '' : '<p class="vide-revision">Aucune erreur à corriger pour l\'instant.</p>'}
    ${groupe('secu', 'Erreurs de sécurité', secu, 'Dans ces exercices, tu as choisi un geste ou une réponse qui peut blesser ou tuer. Commence par là.')}
    ${groupe('sur', 'Sûr, mais faux', sur, 'Tu étais sûr de toi, et c\'était faux. Même sûr, vérifie toujours.')}
    ${groupe('autres', secu.length || sur.length ? 'Autres erreurs' : 'Erreurs', vraies)}
    ${groupe('a-decouvrir', 'À découvrir', aDecouvrir, 'Tu ne savais pas encore, et tu l\'as dit : ce ne sont pas des erreurs. Refais-les quand tu te sens prêt.')}
    ${corrigees.length ? `<details class="approfondir journal-corrigees"><summary>Corrigées (${corrigees.length})</summary><ul class="journal-liste">${corrigees.map(carte).join('')}</ul></details>` : ''}
    ${blocRevision(etat)}
    <div class="actions pousse-bas">${reste ? '' : '<a class="btn principal" href="#/entrainement">Faire une séance</a>'}<a class="btn" href="#/profil">Retour au Carnet</a></div>`;
}
