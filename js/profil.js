// Écran Carnet (profil) : plaque de l'opérateur, progression, matière d'affichage, sauvegarde, remise à zéro.

import * as stockage from './storage.js';
import { exporter } from './partage.js';
import { carteNiveau, TAILLE_SESSION } from './entrainement.js';
import { statsMode } from './xp.js';
import { themeActuel, changerTheme, appliquerTheme } from './theme.js';
import { sonActif, changerSon } from './sons.js';
import { LEXIQUE } from './lexique.js';
import { appliquerProfil } from './bienvenue.js';
import { frontispice, titreSection, ligneEtat, deuxChiffres, typo } from './mise-en-page.js';
import { enRevision } from './leitner.js';
import { vitrine } from './insignes.js';
import { decernerBadges } from './recompenses.js';
import { mentionSimulation } from './simulation.js';
import { badge } from './badges.js';
import { esc, plurielS } from './util.js';
import { PROFILS } from './parcours.js';
import { DIMENSIONS, etatDimensions } from './dimensions.js';
import { bilanReussites, ECART_DIFFERE_HEURES } from './reussites.js';
import { SEUILS } from './seuils.js';
import { chargerContenu } from './contenu.js';
import { chargerScenarios, chargerBanc, chargerDepannages } from './donnees.js';
import { CIRCUITS } from './banc-profils.js';
import { sectionDoutes, brancherSectionDoutes } from './doutes-ecran.js';

const JOUR = 24 * 60 * 60 * 1000;

function etatSauvegarde(ts) {
  if (!ts) return { etat: 'attention', texte: 'Aucune sauvegarde exportée.' };
  const jours = Math.floor((Date.now() - ts) / JOUR);
  const texte = jours === 0 ? "Dernière sauvegarde : aujourd'hui." : `Dernière sauvegarde : il y a ${plurielS(jours, 'jour')}.`;
  return { etat: jours >= 7 ? 'attention' : 'ok', texte };
}

function ligneStats(libelle, mode) {
  const s = statsMode(mode);
  const valeur = s.sessions ? `Rec. ${deuxChiffres(s.meilleurScore)}/${TAILLE_SESSION} · ${s.sessions} sess.` : '—';
  return `<li><span>${libelle}</span><span class="mono">${valeur}</span></li>`;
}

// Interventions : éléments différents réussis, et interventions faites. Ce que « réussi » veut dire dépend du mode :
// cas de panne sans faute ; panne du banc réparée sans alerte de sécurité ; mesure d'isolement juste, sans alerte ;
// dépannage réussi (cause prouvée, aucun geste dangereux).
const REUSSITE = { panne: n => `${n} sans faute`, banc: n => `${n} réparée${n > 1 ? 's' : ''}`, isolement: n => `${n} réussie${n > 1 ? 's' : ''}`, depannage: n => `${n} réussi${n > 1 ? 's' : ''}` };
function ligneInterventions(libelle, mode) {
  const s = statsMode(mode);
  const elements = Object.values(s.elements);
  const reussis = elements.filter(e => e.reussites > 0).length;
  const valeur = s.sessions ? `${(REUSSITE[mode] ?? REUSSITE.panne)(reussis)} · ${s.sessions} interv.` : '—';
  return `<li><span>${libelle}</span><span class="mono">${valeur}</span></li>`;
}

// ---------- Quatre dimensions (lot 2 · étape 2.1, dimensions.js) ----------
// Domaines de tout le contenu des modules : questions, calculs, cas (contenu.js), mesures d'isolement, pannes des 4 bancs,
// dépannages.
// Un fichier indisponible (hors connexion, jamais ouvert) : ses éléments restent classés par leur type d'exercice.
async function contenuDimensions() {
  const [base, isolement, bancs, depannage] = await Promise.all([
    chargerContenu().catch(() => ({})),
    chargerScenarios().catch(() => []),
    Promise.all(CIRCUITS.map(c => chargerBanc(c.id).then(b => b.pannes ?? []).catch(() => []))),
    chargerDepannages().catch(() => [])
  ]);
  return { ...base, isolement, banc: bancs.flat(), depannage };
}

function listeDimensions(lignes) {
  return `<ul class="stats dimensions-liste">${lignes.map(l => {
    const part = l.total ? Math.round((100 * l.acquis) / l.total) : 0;
    const detail = [`${l.vus} vu${pl(l.vus)}`, ...(l.enRevision ? [`${l.enRevision} en révision`] : [])].join(' · ');
    return `<li data-dimension="${l.id}"><span>${esc(l.nom)}</span><span class="mono">${l.acquis}/${l.total} acquis</span>
      <span class="dimension-barre" aria-hidden="true"><span style="width: ${part}%"></span></span>
      <span class="dimension-detail">${esc(detail)}</span></li>`;
  }).join('')}</ul>`;
}

// ---------- Qualité des réussites (lot 2 · étape 2.3, reussites.js) ----------
function blocReussites(etat) {
  const b = bilanReussites(etat);
  const lignes = [
    ['autonomes', 'Sans aide', b.autonomes, 'réussies seul, sans indice'],
    ['assistees', 'Avec aide', b.assistees, `indices au banc (et la même panne dans les ${SEUILS.module.aideHeures} h qui suivent), quiz juste après la leçon`],
    ['differees', 'Différées', b.differees, `réussies au moins ${ECART_DIFFERE_HEURES} h après la tentative précédente`],
    ['transferts', 'Transferts', b.transferts, 'situation pratique nouvelle, réussie du premier coup']
  ];
  return `<div class="reussites">
    <h4 class="reussites-titre">Qualité des réussites</h4>
    <ul class="stats reussites-liste">${lignes.map(([id, nom, n, detail]) => `<li data-reussite="${id}"><span>${nom}</span><span class="mono">${n}</span><span class="reussite-detail">${esc(detail)}</span></li>`).join('')}</ul>
    <p class="reussites-note">Pour maîtriser un module, la mise en pratique doit être réussie sans aide. Les réussites d'avant le suivi de l'aide comptent comme réussies sans aide ; les réussites différées et les transferts sont comptés depuis. Règles automatiques, à valider avec ton formateur.</p>
  </div>`;
}

async function remplirDimensions(zone) {
  const contenu = await contenuDimensions();
  if (!zone.isConnected) return;   // écran quitté pendant le chargement
  zone.querySelector('.dimensions-corps').innerHTML = listeDimensions(etatDimensions(stockage.lire(), contenu));
  zone.removeAttribute('aria-busy');
}

// ---------- Copie de sécurité (lot 1 · étape 1.3) ----------
const QUAND = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const quand = t => (Number.isFinite(t) ? QUAND.format(t) : 'date inconnue');
const nomInsigne = id => badge(id)?.nom ?? id;
const pl = n => (n > 1 ? 's' : '');
const contenuCopie = r => [
  `${r.xp} XP`, `${r.reponses} réponse${pl(r.reponses)}`, `${r.aReviser} erreur${pl(r.aReviser)} à réviser`,
  `${r.modules} module${pl(r.modules)} commencé${pl(r.modules)}`,
  r.insignes.length ? `${r.insignes.length} insigne${pl(r.insignes.length)} (${r.insignes.map(nomInsigne).join(', ')})` : 'aucun insigne'
].join(' · ');

// Une copie abîmée est signalée, jamais proposée à la restauration.
function blocCopie(c) {
  if (!c) return '';
  if (!c.verification.restaurable) {
    return `<div class="copie-securite abimee" data-copie="abimee">${ligneEtat('attention', esc(`Copie de sécurité${c.cree ? ` du ${quand(c.cree)}` : ''} inutilisable : ${c.verification.probleme}. Elle ne sera jamais restaurée.`))}</div>`;
  }
  const date = quand(c.cree);
  return `<div class="copie-securite" data-copie="intacte">
    <p class="copie-titre">Copie de sécurité</p>
    <p class="copie-quand">Gardée le ${esc(date)}, avant : ${esc(c.raison)}. Empreinte vérifiée : intacte.</p>
    <p class="copie-contenu">Elle contient : ${esc(contenuCopie(c.resume))}.</p>
    ${c.restaurable ? '' : '<p class="discret petit" data-restauration="indisponible">Restauration indisponible pendant cette session : ta sauvegarde d\'origine n\'a pas été modifiée. Relance l\'app.</p>'}
    ${c.restaurable ? `<button id="btn-restaurer" class="btn" type="button" aria-expanded="false" aria-controls="confirmation-restauration">Restaurer cette copie…</button>
    <div id="confirmation-restauration" class="confirmation-restauration" hidden>
      <p><strong>Tu vas remplacer ta progression actuelle par la copie du ${esc(date)}.</strong></p>
      ${c.pertes.length
        ? `<p>Ce que tu as fait depuis sera perdu :</p><ul class="pertes">${c.pertes.map(x => `<li data-perte="${x.quoi}">${esc(x.quoi === 'insignes' ? `${x.ids.length > 1 ? 'les insignes' : 'l\'insigne'} ${x.ids.map(nomInsigne).join(', ')}` : x.detail)}</li>`).join('')}</ul>`
        : '<p>Ta progression actuelle ne contient rien de plus que cette copie : rien ne sera perdu.</p>'}
      ${c.comparaison === 'memoire' ? '<p class="discret petit">Ta sauvegarde présente est illisible : la comparaison porte sur ce que l\'app affiche.</p>' : ''}
      <p class="discret petit">Exporte d'abord ta progression actuelle si tu veux pouvoir y revenir. L'app redémarre après la restauration.</p>
      <div class="actions">
        <button id="btn-confirmer-restauration" class="btn danger" type="button">Oui, restaurer la copie du ${esc(date)}</button>
        <button id="btn-annuler-restauration" class="btn" type="button">Annuler</button>
      </div>
    </div>` : ''}
  </div>`;
}

function estInstallee() {
  return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// « Positionnement : 9/12 · reconnaissance II, calculs I, cas de panne I. » (ancien test : reconnaissance seule, sur 10).
function resumePositionnement(p) {
  const R = ['', 'I', 'II', 'III'];
  if (!p.niveaux) return `Positionnement : ${p.score}/10 (ancien test, reconnaissance seule)${p.niveau ? `, départ en reconnaissance au-delà du niveau ${R[p.niveau]}` : ''}. Refais-le pour placer aussi calculs et cas.`;
  const modes = [['reco', 'reconnaissance'], ['calcul', 'calculs'], ['panne', 'cas de panne']].map(([m, nom]) => `${nom} ${p.niveaux[m] ? R[p.niveaux[m]] : '—'}`);
  return `Positionnement : ${p.score}/12 · ${modes.join(', ')}.`;
}

// « À réviser » : erreurs enregistrées, revues à intervalles croissants (leitner.js).
function blocRevision(etat) {
  const tout = enRevision(etat);
  const dus = tout.filter(r => r.du).length;
  const texte = !tout.length ? 'À réviser : aucune erreur enregistrée.'
    : dus ? `À réviser : ${dus} élément${dus > 1 ? 's' : ''} à revoir maintenant (${tout.length} en révision).`
      : `À réviser : rien pour aujourd'hui (${tout.length} en révision, à revoir plus tard).`;
  return `<div class="revision-carnet">${ligneEtat(dus ? 'attention' : 'neutre', esc(texte))}
    ${tout.length ? `<div class="actions"><a class="btn${dus ? ' principal' : ''}" href="#/entrainement/revision">${dus ? 'Réviser mes erreurs' : 'Voir les éléments en révision'}</a></div>` : ''}</div>`;
}

export async function renderProfil({ vue, definirTitre }) {
  definirTitre('Carnet');
  decernerBadges();   // insignes mérités par un état importé ou ancien
  const etat = stockage.lire();
  const persistant = await stockage.estPersistant();
  const sauvegarde = etatSauvegarde(etat.derniereSauvegarde);
  const theme = themeActuel();
  const copie = stockage.lireInstantane();   // calculée une fois : la confirmation affichée et la restauration portent sur les mêmes données

  vue.innerHTML = `
    ${frontispice({ surtitre: 'Registre personnel', titre: 'Le carnet', italique: "de l'opérateur" })}
    ${stockage.disponible() !== false ? '' : `<p class="note-marge">Le stockage du navigateur est bloqué (navigation privée ?). Rien ne sera enregistré.</p>`}

    ${carteNiveau()}

    <section>
      ${titreSection('01', 'Progression')}
      <div class="corps">
        <ul class="stats">
          ${ligneStats('Reconnaissance', 'reco')}
          ${ligneStats('Calculs flash', 'calcul')}
          ${ligneInterventions('Cas de panne', 'panne')}
          ${ligneInterventions('Banc de mesure', 'banc')}
          ${ligneInterventions('Mesure d\'isolement', 'isolement')}
          ${ligneInterventions('Dépannage', 'depannage')}
        </ul>
        <div class="dimensions" aria-busy="true">
          <h4 class="dimensions-titre">Par dimension</h4>
          <div class="dimensions-corps"><p class="dimensions-note">${DIMENSIONS.length} dimensions : calcul en cours…</p></div>
          <p class="dimensions-note">Acquis : réussi au moins une fois, sans erreur à réviser. Classement automatique, à valider avec ton formateur : selon le type d'exercice, et « Sécurité et méthode » en plus pour les contenus du domaine sécurité. Ce suivi ne change pas la validation des modules.</p>
        </div>
        ${blocReussites(etat)}
        ${blocRevision(etat)}
        ${sectionDoutes()}
      </div>
    </section>

    <section class="qualifications">
      ${titreSection('02', 'Qualifications & insignes')}
      <div class="corps">${vitrine(etat)}</div>
    </section>

    <section>
      ${titreSection('03', 'Fiches mémo')}
      <div class="corps">
        <p class="discret">La formule, le schéma ou la règle à avoir en tête, en 30 secondes. Elles s'ouvrent aussi sous une correction quand tu te trompes.</p>
        <div class="actions"><a class="btn" href="#/entrainement/memos">Ouvrir les fiches mémo</a></div>
      </div>
    </section>

    <section class="section-lexique">
      ${titreSection('04', 'Lexique')}
      <div class="corps">
        <p class="discret">${LEXIQUE.length} mots du métier expliqués en une phrase : LoZ, VAT, consignation, contacteur, HTA… Partout dans l'app, un mot souligné en pointillé se touche pour voir sa définition.</p>
        <div class="actions"><a class="btn" href="#/entrainement/lexique">Ouvrir le lexique</a><a class="btn" href="#/entrainement/socle">Le socle : 4 piliers</a></div>
      </div>
    </section>

    <section>
      ${titreSection('05', 'Ton profil')}
      <div class="corps">
        <div class="selecteur selecteur-profil" role="group" aria-label="Profil">
          ${PROFILS.map(p => `<button type="button" data-profil="${p.id}" aria-pressed="${etat.profil === p.id}">${esc(p.court)}</button>`).join('')}
        </div>
        <p class="discret petit espace">Le profil règle l'ordre de ton parcours et de l'accueil. Rien n'est jamais verrouillé.</p>
        ${etat.positionnement
          ? ligneEtat('ok', resumePositionnement(etat.positionnement))
          : ligneEtat('neutre', 'Test de positionnement pas encore passé.')}
        <div class="actions"><a class="btn" href="#/entrainement/positionnement">${etat.positionnement ? 'Refaire le test de positionnement' : 'Passer le test de positionnement'}</a></div>
      </div>
    </section>

    <section>
      ${titreSection('06', 'Affichage')}
      <div class="corps">
        <div class="selecteur selecteur-theme" role="group" aria-label="Thème d'affichage">
          <button type="button" data-theme="auto" aria-pressed="${theme === 'auto'}">Auto</button>
          <button type="button" data-theme="bakelite" aria-pressed="${theme === 'bakelite'}">Sombre</button>
          <button type="button" data-theme="porcelaine" aria-pressed="${theme === 'porcelaine'}">Clair</button>
        </div>
        <p class="discret petit espace">${typo('Auto : suit le réglage clair / sombre du téléphone. Sombre : noir profond, économe sur écran OLED. Clair : lisible en plein soleil.')}</p>
        <p class="reglage-titre" id="titre-son">Sons et vibrations</p>
        <div class="selecteur selecteur-son" role="group" aria-labelledby="titre-son">
          <button type="button" data-son="oui" aria-pressed="${sonActif()}">Activés</button>
          <button type="button" data-son="non" aria-pressed="${!sonActif()}">Coupés</button>
        </div>
        <p class="discret petit espace">${typo('Un clic discret au toucher, un son à chaque réponse, deux notes graves pour une erreur de sécurité. Aussi d\'un geste : le haut-parleur en haut de l\'écran.')}</p>
      </div>
    </section>

    <section class="sauvegarde">
      ${titreSection('07', 'Sauvegarde')}
      <div class="corps">
        <p class="donnees-locales"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg><span>Tes données de progression restent <strong>100 % locales</strong> sur ton appareil. Zéro compte requis, zéro serveur externe.</span></p>
        ${ligneEtat(sauvegarde.etat, sauvegarde.texte)}
        <p class="discret petit">Tes données restent sur ce téléphone. Exporte un fichier régulièrement (Fichiers, iCloud, Drive ou mail).</p>
        <div class="actions">
          <button id="btn-export" class="btn principal" type="button">Exporter la sauvegarde</button>
          <label class="btn">Importer une sauvegarde
            <input id="fichier-import" type="file" accept="application/json,.json" hidden>
          </label>
        </div>
        <div id="message" class="message espace" role="status"></div>
        ${stockage.etatProtection() ? ligneEtat('attention', esc(`Progression protégée : ${stockage.etatProtection().message}`)) : ''}
        ${blocCopie(copie)}
      </div>
    </section>

    <section>
      ${titreSection('08', 'Appareil')}
      <div class="corps">
        ${estInstallee()
          ? ligneEtat('ok', 'App installée sur l’écran d’accueil.')
          : ligneEtat('attention', 'App non installée : sur iPhone, Partager › « Sur l’écran d’accueil ». Sinon Safari peut effacer tes données après 7 jours sans visite.')}
        ${navigator.serviceWorker?.controller
          ? ligneEtat('ok', 'Disponible hors connexion : l’app s’ouvre même sans réseau.')
          : ligneEtat('neutre', 'Mode hors connexion en préparation : il sera actif au prochain lancement.')}
        ${persistant
          ? ligneEtat('ok', 'Stockage protégé par le navigateur.')
          : ligneEtat('neutre', 'Stockage non garanti par le navigateur : l’export reste ta vraie sauvegarde.')}
      </div>
    </section>

    <section>
      ${titreSection('09', 'Remise à zéro')}
      <div class="corps">
        <button id="btn-effacer" class="btn danger" type="button">Tout effacer</button>
      </div>
    </section>

    <section class="a-propos">
      <p class="a-propos-titre">Elec learning — Simulateur de terrain de l'électricien</p>
      <p>De zéro jusqu'au niveau expert : l'électricité du bâtiment et de l'industrie, comme sur le terrain.</p>
      ${mentionSimulation({ detail: true })}
      <p class="discret petit">Contenu en cours de relecture par un formateur. Une erreur, un doute ? Signale-le : la sécurité ne tolère pas l'à-peu-près.</p>
      <p class="discret petit">Chaque mise à jour passe un audit d'intégrité automatique : normes citées avec leur édition, calculs recalculés, seuils de mesure, blocs « Le risque, en vrai » et « Le piège en armoire ».</p>
      <p class="petit"><a href="#/credits">Crédits des photos</a></p>
    </section>`;

  const afficher = (texte, etatMessage) => {
    vue.querySelector('#message').innerHTML = ligneEtat(etatMessage, esc(texte));
  };

  brancherSectionDoutes(vue);
  vue.querySelectorAll('[data-profil]').forEach(b => b.addEventListener('click', () => {
    stockage.modifier(e => { e.profil = b.dataset.profil; });
    appliquerProfil(b.dataset.profil);
    renderProfil({ vue, definirTitre });
  }));

  vue.querySelectorAll('.selecteur button[data-son]').forEach(b => b.addEventListener('click', () => {
    changerSon(b.dataset.son === 'oui');
    vue.querySelectorAll('.selecteur button[data-son]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));
  vue.querySelectorAll('.selecteur button[data-theme]').forEach(b => b.addEventListener('click', () => {
    changerTheme(b.dataset.theme);
    vue.querySelectorAll('.selecteur button[data-theme]').forEach(x => x.setAttribute('aria-pressed', x === b));
  }));

  remplirDimensions(vue.querySelector('.dimensions'));

  vue.querySelector('#btn-export').addEventListener('click', async () => {
    try {
      if (await exporter()) renderProfil({ vue, definirTitre });
    } catch (err) {
      afficher(`Export impossible : ${err.message}`, 'attention');
    }
  });

  vue.querySelector('#fichier-import').addEventListener('change', async (ev) => {
    const fichier = ev.target.files[0];
    ev.target.value = ''; // permet de réimporter le même fichier
    if (!fichier) return;
    if (!confirm('Remplacer toutes tes données actuelles par celles de ce fichier ?')) return;
    try {
      await stockage.importer(fichier);
      appliquerTheme();
      await renderProfil({ vue, definirTitre });
      afficher('Sauvegarde importée.', 'ok');
    } catch (err) {
      afficher(err.message, 'attention');
    }
  });

  const confirmation = vue.querySelector('#confirmation-restauration');
  vue.querySelector('#btn-restaurer')?.addEventListener('click', ev => {
    confirmation.hidden = false;
    ev.currentTarget.setAttribute('aria-expanded', 'true');
    vue.querySelector('#btn-annuler-restauration').focus();   // le choix sûr d'abord
  });
  vue.querySelector('#btn-annuler-restauration')?.addEventListener('click', () => {
    confirmation.hidden = true;
    vue.querySelector('#btn-restaurer').setAttribute('aria-expanded', 'false');
    vue.querySelector('#btn-restaurer').focus();
  });
  vue.querySelector('#btn-confirmer-restauration')?.addEventListener('click', () => {
    try {
      stockage.restaurerInstantane(copie.jeton);   // refusée si la copie ou la progression ont changé depuis l'affichage
      afficher('Copie restaurée et vérifiée. L\'app redémarre…', 'ok');
      setTimeout(() => location.reload(), 600);
    } catch (err) {
      afficher(err.message, 'attention');
    }
  });

  vue.querySelector('#btn-effacer').addEventListener('click', () => {
    if (!confirm('Effacer définitivement ta progression ? Pense à exporter avant.')) return;
    if (stockage.ecrituresVerrouillees()) {   // arrêt protégé : rien n'est effacé
      afficher('Rien n\'a été effacé : ta sauvegarde est protégée pendant cette session (voir le bandeau).', 'attention');
      return;
    }
    stockage.toutEffacer();
    appliquerTheme();
    // Plus de profil : le sas d'entrée revient aussitôt (et à chaque rechargement tant qu'il n'y a pas de choix).
    location.hash = '#/entrainement';
  });
}
