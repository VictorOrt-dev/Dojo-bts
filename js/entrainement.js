// Accueil d'Elec learning, simulateur de terrain de l'électricien (écran Entraînement)
// + éléments partagés par les modes d'entraînement.

import { BAREME, lireXP, statsMode, noterSeanceModule } from './xp.js';
import { lienSeance as lienSeanceModule, texteManque as texteManqueModule, prochaineSeance as prochaineModule, carte as carteModules, resumeParcours, comptesMaitrise, ordreDecouverte, parcoursSuivis } from './progression.js';
import { bornier, salutation } from './atelier.js';
import { rangPour, rangFiable, objectifDuJour, jokerDisponible, joursDeSerie, BONUS_MODULE, FACTEURS, RANGS } from './gamification.js';
import { serieEnCours } from './badges.js';
import { SEUILS } from './seuils.js';
import { assurerMigration } from './contenu.js';
import { anneau, STATUTS } from './carte.js';
import { feterModule } from './fete-module.js';
import { jouer } from './sons.js';
import { deuxChiffres, typo } from './mise-en-page.js';
import { SANS_XP } from './refaire.js';
import { DIFFICULTES } from './difficulte.js';
import { esc } from './util.js';
import { DOMAINES, puceDomaine } from './domaines.js';
import * as stockage from './storage.js';
import { ordreModes, conseilBanc, PROFILS } from './parcours.js';
import { aReviser } from './leitner.js';
import { doseDuJour, texteDose, lienDose } from './revision-jour.js';
import { recommandation } from './guidage.js';
import { vibrer } from './insignes.js';
import { decernerBadges } from './recompenses.js';
import { chargerPannes } from './donnees.js';
import { bandeauSauvegarde, brancherBandeau } from './rappel-sauvegarde.js';
import { conseilInstallation, brancherConseil } from './conseil-install.js';
import { cartesReprise, seriesEnCours } from './reprise.js';
import { BLOCS } from './blocs.js';
import { MODULES } from './modules-donnees.js';

export const TAILLE_SESSION = 10;
export const SEANCE_MIN_BONUS = 5; // bonus « sans faute » : seulement pour une séance d'au moins 5 questions
export { deuxChiffres };

// Carte du rang : gagné en maîtrisant des modules (gamification.js), l'XP en complément.
export function carteNiveau(etat = stockage.lire()) {
  const { maitrises: n, confirmes } = comptesMaitrise(etat);
  const r = rangFiable(n, confirmes);
  // Le socle fait compte pour une séance (audit D5 : la série et les séances parlent du même entraînement).
  const sessions = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage', 'examen', 'schema'].reduce((total, mode) => total + statsMode(mode).sessions, 0) + (etat.socle?.fait ? 1 : 0);
  return `
    <section class="carte-rang${r.provisoire ? ' provisoire' : ''}" aria-label="Ton rang">
      ${anneau(r.progression, `<b>${r.index + 1}</b><small>/${r.total}</small>`, 64)}
      <div class="rang-corps">
        <p class="rang-surtitre">Rang ${r.index + 1} sur ${r.total}</p>
        <p class="rang-nom">${esc(r.nom)}${r.provisoire ? ' <span class="qualif qualif-provisoire" data-fiabilite="provisoire">provisoire</span>' : n ? ' <span class="qualif qualif-confirme" data-fiabilite="confirme">confirmé</span>' : ''}</p>
        <p class="rang-detail">${typo(`${r.suivant ? `${r.reste} module${r.reste > 1 ? 's' : ''} à maîtriser pour « ${esc(r.suivant.nom)} »` : 'Tous les modules sont maîtrisés.'}${r.provisoire ? `${r.suivant ? '.' : ''} Rang confirmé : « ${esc(r.rangConfirme.nom)} » (contenu validé par un formateur).` : ''}`)}</p>
      </div>
      <dl class="rang-chiffres"><div><dt>XP</dt><dd class="mono" data-compteur="${lireXP()}">${lireXP()}</dd></div><div><dt>Modules</dt><dd class="mono">${n}</dd></div><div><dt>Séances</dt><dd class="mono">${sessions}</dd></div></dl>
    </section>`;
}

// Nombre de cas de panne réussis sans faute.
function casSansFaute() {
  const reussis = Object.values(statsMode('panne').elements).filter(e => e.reussites > 0).length;
  return reussis ? `${reussis} sans faute` : '';
}

// Nombre de pannes différentes réparées au banc sans alerte de sécurité (indices compris).
function bancsReussis() {
  const n = Object.values(statsMode('banc').elements).filter(e => e.reussites > 0).length;
  return n ? `${n} réparée${n > 1 ? 's' : ''}` : '';
}

function mesuresReussies() {
  const n = Object.values(statsMode('isolement').elements).filter(e => e.reussites > 0).length;
  return n ? `${n} réussie${n > 1 ? 's' : ''}` : '';
}

function depannagesReussis() {
  const n = Object.values(statsMode('depannage').elements).filter(e => e.reussites > 0).length;
  return n ? `${n} réussi${n > 1 ? 's' : ''}` : '';
}

// Exercices de logique câblée réussis du premier coup (statistiques du mode « schema », comme l'écran les note).
function logiquesReussies() {
  const els = statsMode('schema').elements;
  const n = MODULES.flatMap(m => m.logique ?? []).filter(id => els[id]?.reussites > 0).length;
  return n ? `${n} réussi${n > 1 ? 's' : ''}` : '';
}

function recordExamen() {
  const s = statsMode('examen');
  return s.sessions ? `${deuxChiffres(s.meilleurScore)}/15` : '';
}

function record(mode) {
  const s = statsMode(mode);
  return s.sessions ? `${deuxChiffres(s.meilleurScore)}/${TAILLE_SESSION}` : '';
}

// Quiz « Schéma électrique ». Avant l'étape 2.4, un exercice de logique câblée (noté sur 2) écrivait dans ce record : un
// record de 2 au plus, quand de la logique a été faite, ne vient pas du quiz.
function recordSchema() {
  const { meilleurScore, elements } = statsMode('schema');
  return meilleurScore <= 2 && Object.keys(elements).length ? '' : record('schema');
}

// Les 9 modes de l'accueil ; leur ordre dépend du profil (voir parcours.ordreModes).
const MODES = {
  banc: { titre: 'Banc de mesure', desc: 'Panne cachée sur 3 circuits : départ moteur direct, étoile-triangle, éclairage · multimètre, pince, consignation · guide pas à pas', record: () => bancsReussis() },
  panne: { titre: 'Cas de panne', desc: 'Interventions pas à pas, de la vérification d\'absence de tension (VAT) au poste haute tension · par domaine', record: () => casSansFaute() },
  calcul: { titre: 'Calculs flash', desc: 'La valeur à lire avant de mesurer · par domaine et par niveau', record: () => record('calcul') },
  reco: { titre: 'Reconnaissance', desc: 'Symboles normalisés, matériel, repérages · par domaine et par niveau', record: () => record('reco') },
  isolement: { titre: 'Mesure d\'isolement', desc: 'Mégohmmètre 250 / 500 / 1 000 V DC · lecture à 1 min, indice de polarisation', record: () => mesuresReussies() },
  depannage: { titre: 'Dépannage en 7 étapes', desc: 'Symptôme, risques, hypothèses, contrôles, résultats, cause prouvée · la démarche du dépanneur', record: () => depannagesReussis() },
  schema: { titre: 'Schéma électrique', desc: 'Symbole, appareil réel, fonction : 24 appareils, un quiz et un catalogue', record: () => recordSchema() },
  logique: { titre: 'Logique câblée', desc: 'Prédire, voir le courant passer, compléter le câblage · éclairage, minuterie, démarrage moteur, étoile-triangle', record: () => logiquesReussies() },
  examen: { titre: 'Bilan · Examen d\'entraînement', desc: '15 questions et calculs tirés au sort, 15 minutes, sans aide ni correction avant la fin · bilan par compétence', record: () => recordExamen() }
};

// Pastille de la carte « Ta prochaine séance » (charte Étincelle) : ce qui la distingue d'une séance ordinaire.
const TYPES = {
  decouverte: 'Nouveau module',
  'en-cours': '',
  'a-revoir': 'À revoir',
  revision: 'Révision',
  positionnement: 'Point de départ',
  libre: 'Entraînement libre'
};

const ECLAIR = '<svg class="eclair" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>';
const LECTURE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.5v15l12-7.5z"/></svg>';

// Le module en circuit : un nœud par question, les questions vues en ambre, la suivante plus grosse.
const circuitQuestions = e => bornier(Math.min(e.vus, e.total - 1), Array(e.vus).fill('juste'), e.total);

// Encart « Ta prochaine séance » : calculé par progression.js (modules, prérequis, révision espacée). Carte vedette de
// la charte Étincelle, pour tous les profils : un seul compteur (ce qui manque pour maîtriser, audit D5) sous le module en
// circuit, ni étoiles ni seconde ligne qui répète les mêmes nombres, et le bouton « Commencer la séance ».
function carteProchaine(p, lacune) {
  const e = p.etat;
  const badge = TYPES[p.type];
  return `
    <a class="prochaine prochaine-${p.type}" href="${p.href}" data-type="${p.type}">
      <span class="prochaine-tete"><span class="prochaine-surtitre">Ta prochaine séance</span>${badge ? `<span class="prochaine-badge">${esc(badge)}</span>` : ''}</span>
      ${p.module ? `<span class="prochaine-module"><span class="pastille-module">${esc(p.module.id)}</span></span>` : ''}
      <span class="prochaine-titre">${esc(p.titre)}</span>
      <span class="prochaine-desc">${esc(p.desc)}</span>
      ${e && e.total ? `<span class="prochaine-etape"><span class="prochaine-jauge">${circuitQuestions(e)}</span></span>` : ''}
      ${p.manque ? `<span class="prochaine-manque">${e?.maitrise ? '' : 'Pour maîtriser : '}${esc(p.manque)}</span>` : ''}
      <span class="prochaine-go" aria-hidden="true">${LECTURE}${p.type === 'positionnement' ? 'Commencer le test' : p.href.includes('/module?') ? 'Ouvrir le module' : p.href.endsWith('/carte') ? 'Voir les modules' : 'Commencer la séance'}</span>
    </a>
    ${carteLacune(lacune)}`;
}

// Encart « Point faible repéré » (guidage.js) ; chaîne vide sans lacune.
function carteLacune(lacune) {
  return lacune ? `<a class="lacune" href="${lacune.href}" data-type="lacune">
      <span class="lacune-titre">Point faible repéré</span><span class="lacune-texte">${esc(lacune.titre)}</span><span class="discret petit">${esc(lacune.desc)}</span>
      <span class="prochaine-diagnostic" aria-label="Réussite par domaine">${DOMAINES.filter(d => lacune.bilan[d.id].essais).map(d => { const b = lacune.bilan[d.id]; return `<span class="diag-domaine${d.id === lacune.domaine ? ' faible' : ''}">${esc(d.code)} ${Math.round(100 * b.reussites / b.essais)} %</span>`; }).join('')}</span>
      <span class="lien-fort">${esc(lacune.action)} →</span></a>` : '';
}

// Tableau du jour : objectif, série (avec joker), XP.
function tableauDuJour(etat) {
  const o = objectifDuJour(etat);
  const serie = serieEnCours(joursDeSerie(etat));
  const joker = jokerDisponible(etat.jokers ?? []);
  return `
    <section class="tableau-jour" aria-label="Ta journée">
      <div class="tuile tuile-objectif${o.atteint ? ' atteint' : ''}">
        ${anneau(o.part, `<b>${o.fait}</b><small>/${o.cible}</small>`, 52)}
        <span><span class="tuile-titre">Objectif du jour</span><span class="tuile-detail">${o.atteint ? 'Atteint, bravo' : `${o.cible - o.fait} séance${o.cible - o.fait > 1 ? 's' : ''} à faire`}</span></span>
      </div>
      <div class="tuile tuile-serie${serie ? ' active' : ''}">
        <span class="tuile-flamme" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.4 1.3-3.6 2.3-4.6.3 1.4 1.1 2.3 2.2 2.6C10.6 8.6 11 5.5 12 3z"/></svg></span>
        <span><span class="tuile-titre">Série : ${serie} jour${serie > 1 ? 's' : ''}</span>${serie ? `<span class="serie-marques" aria-hidden="true">${'<span></span>'.repeat(Math.min(serie, 7))}</span>` : ''}<span class="tuile-detail">${joker ? 'Joker de la semaine disponible' : 'Joker utilisé cette semaine'}</span></span>
      </div>
    </section>`;
}

// « Ton parcours » : 5 modules en nœuds sur un circuit, dans l'ordre de découverte, à partir du module en cours (charte
// Étincelle). Le code seul sous le nœud ; le titre et l'état complets pour le lecteur d'écran.
const NOMS_PARCOURS = { socle: 'Socle commun', habitat: 'Bâtiment', industrie: 'Industrie' };   // « Socle commun » : pas le socle des 4 piliers
const COURT = { verrouille: 'À venir', ouvert: 'À venir', 'en-cours': 'En cours', maitrise: 'Maîtrisé', 'a-revoir': 'À revoir' };
function tonParcours(etat, courant) {
  const etats = new Map(carteModules(etat).map(e => [e.module.id, e]));
  const ordre = ordreDecouverte(parcoursSuivis(etat)).map(id => etats.get(id));
  const debut = Math.max(0, Math.min(ordre.findIndex(e => e.module.id === courant) - 1, ordre.length - 5));   // le précédent, le courant, les suivants
  const vus = ordre.slice(debut, debut + 5);
  return `
    <section class="progression-accueil" aria-label="Ton parcours">
      <div class="progression-tete"><h3 class="section-courte">Ton parcours</h3><a class="tout-voir-lien" href="#/entrainement/carte" aria-label="Tout voir : la carte des modules">Tout voir</a></div>
      <ol class="parcours-circuit">${vus.map(e => `
        <li><a class="parcours-noeud statut-${e.statut}${e.module.id === courant ? ' courant' : ''}" href="#/entrainement/module?m=${e.module.id}" aria-label="${esc(`${e.module.id}, ${e.module.titre} : ${STATUTS[e.statut].libelle.toLowerCase()}`)}"><span class="noeud-code" aria-hidden="true">${e.module.id}</span><span class="noeud-etat" aria-hidden="true">${e.module.id === courant && e.statut !== 'a-revoir' && !e.maitrise ? 'En cours' : COURT[e.statut]}</span></a></li>`).join('')}
      </ol>
      <p class="parcours-resume">${resumeParcours(etat).map(r => `${NOMS_PARCOURS[r.parcours]} ${r.maitrises}/${r.total}`).join(' · ')} modules maîtrisés</p>
    </section>`;
}

// Carte du banc de mesure : la pratique, à portée de l'accueil.
function carteBanc(conseil) {
  return `
    <a class="carte-banc" href="#/entrainement/banc">
      <span class="carte-banc-icone" aria-hidden="true">${ICONES_MODES.banc}</span>
      <span class="carte-banc-corps"><span class="carte-banc-titre">${MODES.banc.titre}</span><span class="carte-banc-desc">${esc(conseil || 'Une panne t\'attend : trouve-la.')}</span></span>
      <span class="carte-banc-fleche" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></span>
    </a>`;
}

export async function renderEntrainement({ vue, definirTitre }) {
  definirTitre('Entraînement');
  const { mot, jour } = salutation();
  // Contenu chargé AVANT la prochaine séance : migration des acquis (une fois) et diagnostic par domaine.
  const contenu = await assurerMigration();
  const cas = await chargerPannes().catch(() => []);
  const etat = stockage.lire();
  decernerBadges();   // un état importé ou ancien peut déjà mériter des insignes
  // P25 : une petite dose par jour, jamais le total (il reste dans « Mes erreurs »). Une erreur de sécurité passe en premier.
  const dose = doseDuJour(etat);
  const securite = dose.filter(r => etat.stats[r.mode].elements[r.id].critique).length;
  const revisionDue = dose.length ? aReviser(etat).length : 0;
  const revision = dose.length ? { titre: `Révision du jour : ${texteDose(dose)}`, href: lienDose(dose),
    desc: securite ? `${securite > 1 ? `${securite} erreurs` : 'Une erreur'} de sécurité à corriger en premier.` : 'Des erreurs passées, pour ne plus les refaire.' } : null;
  const calculee = prochaineModule(etat, { revisionDue });
  // La prochaine séance annonce déjà l'erreur de sécurité de son module, et mène à la fiche qui la montre.
  const dejaDite = calculee.etat?.bloqueSecurite || (calculee.type === 'a-revoir' && calculee.etat.critiques.length > 0);
  const prochaine = etat.profil === 'confirme' && !etat.positionnement
    ? { type: 'positionnement', titre: 'Test de positionnement', desc: '12 questions (reconnaissance, calculs, cas de panne), environ 6 minutes : il place ton point de départ et ouvre les modules que tu maîtrises déjà.', href: '#/entrainement/positionnement', module: null, etat: null, manque: null }
    : revision && (calculee.type === 'revision' || (securite && !dejaDite)) ? { type: 'revision', module: null, etat: null, manque: null, ...revision } : calculee;
  const guide = recommandation(etat, contenu, { code: '', href: prochaine.href, titre: prochaine.titre, desc: prochaine.desc }, cas);
  const lacune = guide.type === 'lacune' ? guide : null;
  const rang = rangPour(carteModules(etat).filter(e => e.maitrise).length);
  const conseilDuBanc = conseilBanc(etat, cas);
  const debutant = etat.profil === 'debutant';
  const pastille = (p => p ? `<a class="pastille-profil" href="#/profil" aria-label="Ton profil : ${esc(p.nom)} (modifiable dans le Carnet)"><span class="pastille-profil-point" aria-hidden="true"></span>${esc(p.nom)}</a>` : '')(PROFILS.find(x => x.id === etat.profil));
  const carteSocle = debutant && !etat.socle?.fait ? `<a class="carte-socle" href="#/entrainement/socle">
      <span class="carte-socle-surtitre">Avant tout</span>
      <span class="carte-socle-titre">Le socle : 4 piliers en 3 minutes</span>
      <span class="carte-socle-desc">Tension, courant, résistance, phase / neutre / terre, puis 3 questions sans piège.</span>
      <span class="carte-socle-go" aria-hidden="true">${LECTURE}Commencer le socle</span>
    </a>` : '';
  const rappel = revision && prochaine.type !== 'revision' ? `<a class="rappel-revision" href="${revision.href}"><strong>${esc(revision.titre)}</strong>${securite ? ` · ${esc(revision.desc)}` : ''} →</a>` : '';
  // Grand débutant (audit D5) : en tête, une seule carte, son bouton visible sans défiler (décisions du porteur, 10 et
  // 16 décembre) : le socle tant qu'il n'est pas fait (l'ordre du parcours d'abord, même après une séance faite hors
  // parcours), sinon une erreur de sécurité à revoir (P25), sinon une série quittée en route (la plus récente), sinon la révision du jour, sinon la prochaine séance.
  // Une notion ratée au socle attend sous « Tout voir » (le bilan du socle annonce sa révision « à quelques jours
  // d'écart »). Tout le reste sous « Tout voir », replié à chaque visite, et annoncé dans son résumé.
  const commence = ['reco', 'calcul', 'panne', 'banc', 'isolement', 'depannage', 'examen', 'schema'].some(m => statsMode(m).sessions > 0);
  const reprises = debutant ? seriesEnCours().sort((a, b) => b.date - a.date) : [];
  const seance = prochaine.type === 'revision' ? prochaineModule(etat) : prochaine;   // la révision a sa carte
  const ensuite = seance.module ? `<p class="ensuite">Ensuite : <strong>${esc(`${seance.module.id} · ${typo(seance.module.titre)}`)}</strong></p>` : '';
  const carteSeance = debutant ? carteProchaine(seance, null) : '';
  // Carte à part (pas « .prochaine ») : l'accueil ne montre qu'un chemin « Ta prochaine séance ».
  const carteRevision = debutant && revision ? `
    <a class="carte-revision" href="${revision.href}" data-type="revision">
      <span class="prochaine-surtitre">À réviser</span>
      <span class="prochaine-titre">${esc(revision.titre)}</span>
      <span class="prochaine-desc">${esc(revision.desc)}</span>
      <span class="prochaine-go" aria-hidden="true">${LECTURE}Commencer la révision</span>
    </a>` : '';
  const enTete = carteSocle ? 'socle' : securite ? 'revision' : reprises.length ? 'reprise' : revision && commence ? 'revision' : 'seance';
  const carteEnTete = { reprise: cartesReprise(reprises.slice(0, 1)), revision: carteRevision + ensuite, socle: carteSocle, seance: carteSeance }[enTete];
  const autres = enTete === 'reprise' ? reprises.slice(1) : reprises;   // socle en tête : toutes les séries restent sous « Tout voir »
  const replie = [
    [cartesReprise(autres), !autres.length ? '' : enTete === 'reprise' ? (autres.length > 1 ? 'tes autres séries à reprendre' : 'ton autre série à reprendre') : autres.length > 1 ? 'tes séries à reprendre' : 'ta série à reprendre'],
    [enTete !== 'revision' ? carteRevision : '', 'ta révision du jour'],
    [enTete !== 'seance' ? carteSeance : '', 'ta prochaine séance'],
    [enTete !== 'socle' ? carteSocle : '', 'le socle'],
    [carteLacune(lacune), 'ton point faible repéré']
  ].filter(([html, libelle]) => html && libelle);
  const resume = [...replie.map(([, libelle]) => libelle), 'ta journée', 'ta progression', 'le parcours en 3 blocs', 'l\'entraînement libre'].join(', ');
  const serie = serieEnCours(joursDeSerie(etat));
  const courant = seance.module?.id;
  const tete = debutant ? `
    <header class="salut salut-simple">
      <p class="salut-date">${esc(jour)}</p>
      <h2 class="salut-titre">${mot}, <em>${esc(rang.nom.toLowerCase())}.</em></h2>
      <p class="salut-pastilles">${pastille}</p>
    </header>

    ${bandeauSauvegarde(etat)}
    ${carteEnTete}
    ${conseilInstallation(etat)}
    <details class="tout-voir">
      <summary><span class="tout-voir-titre">Tout voir</span><span class="tout-voir-detail">${esc(resume[0].toUpperCase() + resume.slice(1))}</span></summary>
      ${replie.map(([html]) => html).join('')}
      ${tableauDuJour(etat)}
      ${tonParcours(etat, courant)}
      ${carteBanc(conseilDuBanc)}
      ${carteNiveau(etat)}` : `
    <header class="salut">
      <p class="salut-date">${esc(jour)}</p>
      <h2 class="salut-titre">${mot}, <em>${esc(rang.nom.toLowerCase())}.</em></h2>
      <p class="salut-pastilles">${pastille}${serie ? `<span class="pastille-serie">${ECLAIR}Série ${serie} jour${serie > 1 ? 's' : ''}</span>` : ''}<span class="pastille-total-xp">${ECLAIR}${lireXP()} XP</span></p>
    </header>

    ${bandeauSauvegarde(etat)}
    ${carteSocle}
    <div class="accueil-grille">
      <div class="accueil-principal">
        ${carteProchaine(prochaine, lacune)}
        ${prochaine.type === 'revision' ? ensuite : ''}
        ${conseilInstallation(etat)}
        ${cartesReprise()}
        ${rappel}
        ${tonParcours(etat, courant)}
        ${carteBanc(conseilDuBanc)}
      </div>
      <div class="accueil-cote">
        ${tableauDuJour(etat)}
        ${carteNiveau(etat)}
      </div>
    </div>`;
  vue.innerHTML = `${tete}

    ${debutant ? `<section class="blocs-parcours" aria-label="Le parcours en 3 blocs">
      <h3 class="blocs-titre">Le parcours en 3 blocs</h3>
      ${BLOCS.map((b, i) => `
        <nav class="bloc" aria-label="${esc(b.titre)}" data-bloc="${b.id}">
          <p class="bloc-entete"><span class="bloc-num">${i + 1}</span><span><strong>${esc(b.titre)}</strong><span class="bloc-desc">${esc(b.desc)}</span></span></p>
          <div class="bloc-liens">${b.liens.map(l => `<a href="${l.href}">${esc(l.libelle)}</a>`).join('')}</div>
        </nav>`).join('')}
    </section>` : ''}

    <h3 class="section-courte espace">Entraînement libre</h3>
    <nav class="modes pousse-bas" aria-label="Modes d'entraînement">
      ${ordreModes(etat.profil).map(id => `
      <a class="mode mode-${id}" href="#/entrainement/${id}">
        <span class="mode-icone" aria-hidden="true">${ICONES_MODES[id] ?? ''}</span>
        <span><span class="mode-titre">${MODES[id].titre}</span><span class="mode-desc">${MODES[id].desc}</span>${id === 'banc' && conseilDuBanc ? `<span class="conseil">${esc(conseilDuBanc)}</span>` : ''}</span>
        <span class="mode-record">${MODES[id].record()}</span>
      </a>`).join('')}
    </nav>

    <details class="notice">
      <summary>Notice · domaines techniques</summary>
      <table class="tableau">
        ${DOMAINES.map(d => `<tr><td>${puceDomaine(d.id)}<br><span class="discret petit">${esc(d.desc)}</span></td><td>${esc(d.nom)}</td></tr>`).join('')}
      </table>
      <p class="discret petit">Repères couleur : bleu foncé = commande en courant continu (NF EN 60204-1) ; brun et bleu clair = phase et neutre ; brun, noir, gris = L1, L2, L3 ; vert-jaune = PE ; rouge = danger HTA.</p>
    </details>

    <details class="notice">
      <summary>Notice · XP et rangs</summary>
      <table class="tableau">
        ${DIFFICULTES.map(d => `<tr><td>Bonne réponse · niveau ${d.romain} (${esc(d.nom.toLowerCase())})</td><td>+${d.xp} XP</td></tr>`).join('')}
        <tr><td>Notion découverte</td><td>× ${String(FACTEURS.decouverte).replace('.', ',')}</td></tr>
        <tr><td>Exercice refait pour corriger une erreur</td><td>sans XP</td></tr>
        <tr><td>Bonne réponse après « Je ne sais pas encore »</td><td>tarif normal, une fois par exercice</td></tr>
        <tr><td>Notion déjà acquise (3 bonnes réponses de suite)</td><td>× ${String(FACTEURS.acquis).replace('.', ',')}</td></tr>
        <tr><td>Séance sans faute (5 questions ou plus)</td><td>+${BAREME.sessionParfaite} XP</td></tr>
        <tr><td>Module maîtrisé</td><td>+${BONUS_MODULE} XP</td></tr>
        <tr><td>Rapidité</td><td>sans effet</td></tr>
        ${RANGS.map(r => `<tr><td>${typo(`Rang « ${esc(r.nom)} »`)}</td><td>${r.modules} module${r.modules > 1 ? 's' : ''} maîtrisé${r.modules > 1 ? 's' : ''}</td></tr>`).join('')}
      </table>
    </details>${debutant ? `
    </details>` : ''}`;
  brancherBandeau(vue);
  brancherConseil(vue);
}

const ICONES_MODES = {
  reco: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15l3-4 3 3 2-2 3 3"/></svg>',
  calcul: '<svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M12 12h2M16 12h0M8 16h2M12 16h2"/></svg>',
  panne: '<svg viewBox="0 0 24 24"><path d="M13 3L5 14h6l-1 7 8-11h-6z"/></svg>',
  banc: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2"/><rect x="8" y="5" width="8" height="4" rx="1"/><circle cx="12" cy="14" r="3"/></svg>',
  isolement: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 15a5 5 0 0 1 10 0"/><path d="M12 15l3-4"/></svg>',
  depannage: '<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6"/><path d="M14.5 14.5L21 21M10 7v3l2 2"/></svg>',
  logique: '<svg viewBox="0 0 24 24"><path d="M3 7h5l6-3M15 7h6M3 17h6M15 17h6"/><rect x="9" y="13" width="6" height="8" rx="1"/></svg>',
  examen: '<svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/></svg>',
  schema: '<svg viewBox="0 0 24 24"><path d="M4 6h6v4H4zM14 14h6v4h-6zM7 10v6h7M17 14V8h-3"/></svg>'
};

// En-tête d'une séance : numéro, score, et le bornier (une borne par question).
// commence : séance commencée, « Retour » demande d'abord (app.js) ; 'reprise' : elle se reprend depuis l'accueil ;
// null : une question seule, rien à perdre.
// total : nombre de questions de la séance (moins de 10 quand un domaine en compte peu).
export function enteteSession(numero, score, resultats = [], total = TAILLE_SESSION, commence = '') {
  return `
    <div class="session-entete"${resultats.length && commence !== null ? ` data-commence="${commence}"` : ''}>
      <div class="session-chiffres"><span aria-hidden="true">Question ${deuxChiffres(numero)}/${deuxChiffres(total)}</span><span class="session-score">Score ${deuxChiffres(score)}</span><span class="visuellement-cache">Question ${numero} sur ${total}</span></div>
      ${bornier(numero - 1, resultats, total)}
    </div>`;
}

// Rapport de fin de séance.
// suite (facultatif) : { href, libelle } pour proposer le niveau supérieur après une bonne séance.
// valide : cette séance vient de faire valider le niveau (validation.js) → tampon « Niveau validé ».
// refait : exercice refait pour corriger une erreur, sans XP (refaire.js).
// progression (facultatif) : ce qui manque encore pour valider le niveau (« 18/26 questions vues · 1 séance réussie sur 2 »).
export function afficherBilan(vue, { score, total = TAILLE_SESSION, xpGagne, onRejouer, suite = null, valide = false, rappels = null, progression = null, tampon = 'Niveau validé', progressionLibelle = 'Pour valider le niveau', rejouerLibelle = 'Une autre séance de ce niveau', refait = false }) {
  const parfait = score === total;
  const taux = score / total;
  const message = parfait ? 'Sans faute.' : taux >= 0.7 ? 'Belle séance.' : taux >= 0.4 ? 'Ça vient, continue.' : 'Reprends les explications, puis recommence.';
  vue.innerHTML = `
    <section class="bilan">
      <p class="surtitre">Rapport de séance</p>
      <p class="bilan-score">${deuxChiffres(score)}<small>/${deuxChiffres(total)}</small></p>
      ${valide ? '<p class="tampon-valide" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>' + esc(tampon) + '</p>' : ''}
      <p class="bilan-message">${message}</p>
      ${progression && !valide ? `<p class="bilan-progression">${esc(progressionLibelle)} : ${esc(progression)}</p>` : ''}
      <p class="bilan-xp">${refait ? SANS_XP : xpGagne ? `+${xpGagne} XP${parfait && total >= SEANCE_MIN_BONUS ? ' · bonus sans faute' : ''}` : 'Pas d\'XP cette fois'}</p>
      ${rappels ? `<p class="bilan-rappels">Dont ${rappels.total} rappel${rappels.total > 1 ? 's' : ''} d'erreurs passées : ${rappels.reussis} retrouvé${rappels.reussis > 1 ? 's' : ''}${rappels.reussis === rappels.total ? ', bien ancré' + (rappels.total > 1 ? 's' : '') : ''}.</p>` : ''}
    </section>
    ${carteNiveau()}
    <div class="actions pousse-bas">
      ${suite ? `<a class="btn principal" href="${suite.href}">${esc(suite.libelle)}</a>` : ''}
      <button id="rejouer" class="btn${suite ? '' : ' principal'}" type="button">${esc(rejouerLibelle)}</button>
      <a class="btn" href="#/entrainement">Retour aux exercices</a>
    </div>`;
  vue.querySelector('#rejouer').addEventListener('click', onRejouer);
  if (valide) vibrer(30);
  if (valide || taux >= SEUILS.niveau.taux) jouer('validation');   // fin de séance réussie : trois notes montantes (charte, section 8)
  window.scrollTo(0, 0);
}

// Rapport d'une séance de module (reconnaissance ou calculs restreints au module) : journal du module, ce qui manque
// pour le maîtriser, et le tampon « Module maîtrisé » quand cette séance le fait basculer.
export function bilanModule({ vue, mod, mode, score, total, xp, rappels, rejouer }) {
  const r = noterSeanceModule(mod.id, mode, score, total);
  const nouveau = !!r && !r.avant.maitrise && r.apres.maitrise;
  const suite = r?.apres.maitrise ? { href: '#/entrainement/carte', libelle: 'Voir la carte des modules' }
    : { href: lienSeanceModule(stockage.lire(), mod), libelle: 'Séance suivante du module' };
  afficherBilan(vue, { score, total, xpGagne: xp, onRejouer: rejouer, suite, valide: nouveau, rappels, tampon: 'Module maîtrisé',
    progression: r && !r.apres.maitrise ? texteManqueModule(r.apres) : null, progressionLibelle: `Pour maîtriser ${mod.id}`, rejouerLibelle: 'Refaire une séance de ce module' });
  vue.querySelector('.bilan')?.insertAdjacentHTML('afterbegin', `<p class="bilan-module"><span class="pastille-module">Module ${esc(mod.id)}</span> <span>${esc(mod.titre)}</span></p>`);
  if (score / total < 0.7) vue.querySelector('.bilan-message').insertAdjacentHTML('afterend', `<a class="lien-fort" href="#/entrainement/memos?module=${mod.id}">Lire les fiches du module →</a>`);
  if (nouveau) vue.querySelector('.tampon-valide')?.insertAdjacentHTML('afterend', r.apres.confirme
    ? '<p class="qualif-maitrise confirme" data-maitrise="confirme">Confirmé : tout le contenu du module est validé.</p>'
    : `<p class="qualif-maitrise provisoire" data-maitrise="provisoire">Provisoire : ${r.apres.aValider} contenu${r.apres.aValider > 1 ? 's' : ''} du module à valider par un formateur.</p>`);
  if (nouveau) feterModule(mod, r.apres);
  return r;
}

// Message bref, comme une étiquette qu'on vient de poser (ex. nouveau rang).
export function afficherToast(texte) {
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.setAttribute('role', 'status');
  toast.innerHTML = `<span class="marque-etat" aria-hidden="true"></span><span>${esc(texte)}</span>`;
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3200);
}
