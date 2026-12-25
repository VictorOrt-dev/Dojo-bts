// SEUL module autorisé à lire ou écrire dans localStorage. Service sans DOM : les bandeaux qui expliquent un arrêt
// protégé ou un échec d'écriture sont dans alertes-stockage.js, l'export (partage, téléchargement) dans partage.js.
// Toutes les données de l'utilisateur tiennent dans un seul objet, sous une seule clé.

import { controler, etatParDefaut, VERSION, TAILLE_MAX } from './sauvegarde.js';
import { acquisAncienneRegle } from './validation.js';
import { creerInstantane, verifierInstantane, resumer, pertes, empreinte } from './instantane.js';
import { emettre } from './evenements.js';
import { normaliserDoutes } from './doutes.js';

const CLE = 'elec-learning:v1';
const ANCIENNE_CLE = 'dojo:v1'; // nom de l'app avant « Elec learning » : migrée au premier lancement
const APP = 'elec-learning';
const ANCIENNES_APPS = ['dojo-bts']; // sauvegardes exportées avant le changement de nom
const CLE_INSTANTANE = 'elec-learning:instantane'; // copie de sécurité d'avant la dernière transformation (instantane.js)

// Point unique pour faire évoluer le format : ajouter ici les conversions v1 → v2, etc., AVANT le contrôle.
// Le contrôle (sauvegarde.js) reconstruit l'état champ par champ : rien de mal typé ne passe.
//
// v1 → v2 (validation durcie) : ce qui était validé avec l'ancienne règle (un 8/10, un cas réussi, une panne réparée,
// le test de positionnement) est gardé dans `acquisAncienneRegle` : aucun niveau acquis ne recule, et l'écran montre
// ce qui manque pour la nouvelle règle. Toutes les réponses déjà enregistrées comptent (questions vues, cas réussis).
export function migrer(donnees) {
  const objet = donnees !== null && typeof donnees === 'object' && !Array.isArray(donnees);
  const version = objet ? donnees.version ?? 1 : VERSION;
  const resultat = controler(donnees);
  if (version < 2) resultat.etat.acquisAncienneRegle = acquisAncienneRegle(resultat.etat);
  // v2 → v3 (modules, option A) : la conversion des acquis demande les niveaux du contenu, chargé plus tard ;
  // elle est appliquée une seule fois, dès que le contenu est là (contenu.js › assurerMigration).
  if (version < 3) resultat.etat.migrationModules = true;
  // v3 → v4 (dépannage en 7 étapes) : rien à convertir, une sauvegarde v3 n'a pas de suivi du dépannage.
  return resultat;
}

// ---------- Démarrage protégé (lot 1 · étape 1.3) ----------
// Une sauvegarde à transformer (version ancienne, ancien nom de l'app, données abîmées à nettoyer, texte illisible)
// suit toujours le même ordre, et rien n'est écrit dans la sauvegarde d'origine avant l'étape 3 :
//   1. instantané : la sauvegarde d'origine, texte brut, est copiée sous CLE_INSTANTANE (statut « en-cours », avec
//      l'empreinte de la sauvegarde convertie attendue), relue et vérifiée. Impossible ? On s'arrête là : la sauvegarde
//      d'origine reste intacte, l'app tourne sans rien enregistrer.
//   2. contrôle : la sauvegarde convertie (migrer, inchangé) doit passer le contrôle strict sans aucune anomalie.
//      Échec ou erreur ? Même arrêt, sauvegarde d'origine intacte. (Calculée avant l'étape 1, en mémoire seulement.)
//   3. écriture de la sauvegarde convertie (une seule écriture : localStorage la fait en entier ou pas du tout), puis
//      relecture. Relue différente ? La sauvegarde d'origine est remise en place, et cette remise est elle-même relue.
//   4. confirmation : l'instantané passe au statut « termine » (relu). Impossible ? Arrêt par précaution.
// Au lancement suivant, un instantané resté « en-cours » est examiné AVANT toute nouvelle transformation :
//   - la sauvegarde présente est la sauvegarde convertie attendue → la transformation avait abouti : on la confirme ;
//   - c'est encore la sauvegarde d'origine → rien n'avait été modifié : on recommence normalement ;
//   - ni l'une ni l'autre → état incertain (écriture puis remise en place ratées) : arrêt « incident ». Rien n'est
//     migré ni écrit, l'instantané n'est jamais remplacé, et le Carnet propose de restaurer la sauvegarde d'origine.
// En cas d'arrêt, `protection` décrit la cause : l'app reste utilisable, mais n'écrit plus rien jusqu'au prochain lancement.

const MESSAGES = {
  instantane: 'Impossible de mettre ta sauvegarde à l\'abri avant de la mettre à jour (stockage plein ou indisponible) : la mise à jour est suspendue.',
  'migration-echouee': 'La mise à jour de ta sauvegarde a échoué.',
  'migration-invalide': 'La mise à jour de ta sauvegarde a produit des données incorrectes : elle a été abandonnée.',
  ecriture: 'Impossible d\'écrire ta sauvegarde mise à jour (stockage plein ?).',
  'ecriture-annulee': 'Ta sauvegarde mise à jour s\'est mal écrite : ta sauvegarde d\'origine a été remise en place et vérifiée.',
  'restauration-impossible': 'Ta sauvegarde mise à jour s\'est mal écrite, et la remise en place n\'a pas pu être vérifiée : ta sauvegarde demande une intervention.',
  incident: 'Ta sauvegarde est dans un état incertain après une mise à jour interrompue : elle demande une intervention. Rien n\'a été mis à jour ni écrit.',
  confirmation: 'Ta sauvegarde a été mise à jour et vérifiée, mais sa copie de sécurité n\'a pas pu être marquée comme terminée (stockage plein ?).',
  'version-recente': 'Ta sauvegarde a été écrite par une version plus récente de l\'app (ouverte dans un autre onglet, ou mise à jour entre-temps).'
};
const INTERVENTION = ' La copie de sécurité de ta sauvegarde d\'origine est gardée intacte : ne vide pas les données du navigateur. Dans le Carnet, restaure cette copie (ce qui serait perdu est indiqué), ou exporte d\'abord ta progression actuelle. Rien ne sera enregistré d\'ici là.';
const SUITE = {
  'restauration-impossible': INTERVENTION,
  incident: INTERVENTION,
  confirmation: ' Par précaution, rien ne sera enregistré pendant cette session : relance l\'app.',
  'version-recente': ' Elle n\'a pas été modifiée. Recharge la page pour passer à la nouvelle version : rien ne sera enregistré d\'ici là.',
  autre: ' Ta sauvegarde d\'origine n\'a pas été modifiée. Rien ne sera enregistré pendant cette session : exporte ta progression depuis le Carnet, puis relance l\'app.'
};
// Arrêts où la sauvegarde présente n'est pas sûre : la restauration manuelle de l'instantané reste permise (Carnet).
const RESTAURATION_PERMISE = new Set(['restauration-impossible', 'incident']);

function raisonDe({ source, objet, version, anomalies, erreur }) {
  const r = [];
  if (!objet) r.push('sauvegarde illisible');
  else if (version !== VERSION) r.push(version < VERSION ? `mise à jour v${version} → v${VERSION}` : `sauvegarde d'une version plus récente (v${version})`);
  if (source === ANCIENNE_CLE) r.push('ancien nom de l\'app');
  if (erreur) r.push('conversion en erreur');
  else if (anomalies) r.push('nettoyage de données abîmées');
  return r.join(' · ');
}

// Remet la sauvegarde d'origine et vérifie qu'elle est bien là.
function remettreOrigine(ls, source, brut) {
  try {
    if (source === CLE) ls.setItem(CLE, brut);
    else ls.removeItem(CLE);
    return source === CLE ? ls.getItem(CLE) === brut : ls.getItem(CLE) === null && ls.getItem(ANCIENNE_CLE) === brut;
  } catch {
    return false;
  }
}

// Écrit l'instantané et vérifie, en le relisant, qu'il est arrivé intact. Lève une erreur sinon.
function ecrireInstantane(ls, inst) {
  const texte = JSON.stringify(inst);
  ls.setItem(CLE_INSTANTANE, texte);
  const relu = ls.getItem(CLE_INSTANTANE);
  if (relu !== texte || !verifierInstantane(JSON.parse(relu)).intact) throw new Error('instantané relu différent de l\'instantané écrit');
}

// État montré pendant un arrêt : la sauvegarde présente si elle se lit (nettoyée, en mémoire seulement), sinon vierge.
function lectureSeule(brut, migration = migrer) {
  try {
    const d = JSON.parse(brut);
    if (d && typeof d === 'object' && !Array.isArray(d)) return migration(d).etat;
  } catch { /* illisible */ }
  return etatParDefaut();
}

/**
 * Lit la sauvegarde au lancement et, si elle doit être transformée, la protège d'abord (voir plus haut).
 * ls : le stockage (localStorage, ou un faux stockage dans les tests) ; migration : storage.migrer (tests : une
 * conversion volontairement fautive).
 * @param {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} ls
 * @param {{ migration?: (d: any) => { etat: any, anomalies: string[] }, maintenant?: number }} [options]
 * @returns {{ etat: any, protection: null | { cause: string, message: string }, instantane: boolean }}
 */
export function demarrer(ls, { migration = migrer, maintenant = Date.now() } = {}) {
  let brut = null;
  let source = CLE;
  let precedent = null;
  try {
    brut = ls.getItem(CLE);
    if (!brut) { brut = ls.getItem(ANCIENNE_CLE); source = ANCIENNE_CLE; }
    const t = ls.getItem(CLE_INSTANTANE);
    if (t) { try { precedent = JSON.parse(t); } catch { /* instantané illisible : rien à protéger */ } }
  } catch (err) {
    console.warn('Lecture du stockage impossible, état vierge utilisé.', err);
    return { etat: etatParDefaut(), protection: null, instantane: false };
  }
  const message = cause => MESSAGES[cause] + (SUITE[cause] ?? SUITE.autre);

  // 0. Transformation précédente non confirmée : on vérifie où elle s'est arrêtée avant de faire quoi que ce soit.
  const verif = precedent ? verifierInstantane(precedent) : null;
  if (verif?.restaurable && precedent.statut === 'en-cours' && brut !== precedent.brut) {
    if (brut === null || precedent.attendu === null || empreinte(brut) !== precedent.attendu) {
      console.error('Démarrage protégé : incident. La sauvegarde présente n\'est ni l\'origine ni la sauvegarde convertie attendue.');
      return { etat: brut === null ? etatParDefaut() : lectureSeule(brut, migration), protection: { cause: 'incident', message: message('incident') }, instantane: true };
    }
    try { ecrireInstantane(ls, { ...precedent, statut: 'termine' }); } catch (err) {   // elle avait abouti : confirmée
      console.error('Démarrage protégé : confirmation.', err);
      return { etat: lectureSeule(brut, migration), protection: { cause: 'confirmation', message: message('confirmation') }, instantane: true };
    }
  }
  if (!brut) return { etat: etatParDefaut(), protection: null, instantane: false };

  let donnees = null;
  try { donnees = JSON.parse(brut); } catch { /* illisible : protégé tel quel ci-dessous */ }
  const objet = donnees !== null && typeof donnees === 'object' && !Array.isArray(donnees);
  const version = objet ? donnees.version ?? 1 : null;
  // Sauvegarde d'une version plus récente de l'app : jamais convertie vers l'ancien format, jamais écrite.
  if (Number.isSafeInteger(version) && version > VERSION) {
    return { etat: lectureSeule(brut, migration), protection: { cause: 'version-recente', message: message('version-recente') }, instantane: false };
  }
  let resultat = null, erreur = null;
  if (objet) {
    try { resultat = migration(donnees); } catch (err) { erreur = err; }
  }
  const anomalies = resultat?.anomalies?.length ?? 0;
  if (objet && !erreur && source === CLE && version === VERSION && !anomalies) {
    return { etat: resultat.etat, protection: null, instantane: false };   // cas ordinaire : rien à transformer
  }
  if (anomalies) console.warn('Données locales à nettoyer :', resultat.anomalies);
  // État montré si l'on doit s'arrêter : jamais écrit.
  const lecture = !objet ? etatParDefaut() : erreur ? controler(donnees).etat : resultat.etat;
  const arret = (cause, err) => {
    if (err) console.error(`Démarrage protégé : ${cause}.`, err);
    return { etat: lecture, protection: { cause, message: message(cause) }, instantane: cause !== 'instantane' };
  };

  // 2. (en mémoire) Contrôle de la sauvegarde convertie : aucune anomalie, version courante.
  const final = erreur ? null : objet ? resultat.etat : etatParDefaut();
  const controle = final ? controler(JSON.parse(JSON.stringify(final))) : null;
  const valide = final && final.version === VERSION && !controle.anomalies.length;
  const texte = valide ? JSON.stringify(final) : null;

  // 1. Instantané, relu et vérifié, avant toute modification.
  const inst = creerInstantane({ brut, cle: source, version, raison: raisonDe({ source, objet, version, anomalies, erreur }), attendu: texte && empreinte(texte), maintenant });
  try { ecrireInstantane(ls, inst); } catch (err) { return arret('instantane', err); }

  if (erreur) return arret('migration-echouee', erreur);
  if (!valide) {
    console.error('Sauvegarde convertie refusée :', controle.anomalies);
    return { ...arret('migration-invalide'), etat: controle.etat };
  }

  // 3. Une seule écriture, relue ; sinon, remise en place vérifiée de l'origine.
  try { ls.setItem(CLE, texte); } catch (err) { return { ...arret('ecriture', err), etat: final }; }
  let relu = null;
  try { relu = ls.getItem(CLE); } catch { /* traité comme une relecture différente */ }
  if (relu !== texte) return { ...arret(remettreOrigine(ls, source, brut) ? 'ecriture-annulee' : 'restauration-impossible'), etat: final };
  if (source === ANCIENNE_CLE) { try { ls.removeItem(ANCIENNE_CLE); } catch { /* sans conséquence : la nouvelle clé est lue en premier */ } }

  // 4. Confirmation : l'instantané passe à « termine ».
  try { ecrireInstantane(ls, { ...inst, statut: 'termine' }); } catch (err) { return { ...arret('confirmation', err), etat: final }; }
  return { etat: final, protection: null, instantane: true };
}

const depart = (() => {
  try { return demarrer(localStorage); } catch (err) {
    console.warn('Stockage indisponible, état vierge utilisé.', err);
    return { etat: etatParDefaut(), protection: null, instantane: false };
  }
})();
let etat = depart.etat;
const protection = depart.protection;   // non nul : rien n'est écrit pendant cette session (sauvegarde d'origine protégée)
let restaurationEnCours = false;      // entre une restauration et le rechargement : plus aucune écriture
let plusRecente = false;              // un autre onglet, d'une version plus récente de l'app, a écrit : plus aucune écriture

/** Arrêt du démarrage protégé (cause et message), ou null. */
export const etatProtection = () => protection;

// ---------- Verrou des écritures ----------
// Après le démarrage, TOUTE écriture dans localStorage passe par ecrire() ou retirer() (tests/sauvegarde-migration.mjs
// le vérifie dans le code source et dans le navigateur). Pendant un arrêt protégé, ou entre une restauration et le
// rechargement, elles sont refusées ; seule la restauration manuelle de l'instantané passe, et seulement quand la
// sauvegarde présente n'est pas sûre (RESTAURATION_PERMISE).
const verrouille = ({ restauration = false } = {}) => restaurationEnCours || plusRecente || (!!protection && !(restauration && RESTAURATION_PERMISE.has(protection.cause)));
/** true si les écritures sont refusées pendant cette session. */
export const ecrituresVerrouillees = () => verrouille();
function ecrire(cle, valeur, options) {
  if (verrouille(options)) return false;
  localStorage.setItem(cle, valeur);   // peut lever une erreur (quota plein) : à l'appelant de la traiter
  return true;
}
function retirer(cle, options) {
  if (verrouille(options)) return false;
  localStorage.removeItem(cle);
  return true;
}

// Échec d'écriture (quota plein, navigation privée) : signalé une fois par ouverture de l'app (événement
// 'stockage:echec' et echecEcriture() pour un abonné branché après coup ; bandeau dans alertes-stockage.js).
let echec = null;
/** Premier échec d'écriture de cette ouverture ({ plein }), ou null. */
export const echecEcriture = () => echec;
function signalerEchecEcriture(err) {
  if (echec) return;
  echec = { plein: err?.name === 'QuotaExceededError' || err?.code === 22 };
  emettre('stockage:echec', echec);
}

// ---------- Plusieurs onglets ----------
// Chaque onglet garde la progression en mémoire et l'écrit en entier. Avant chaque modification, et quand un autre
// onglet écrit (événement « storage », branché par l'interface : alertes-stockage.js), il relit donc la sauvegarde : si un autre onglet l'a changée depuis, il repart de celle-ci (rien de ce que l'autre a enregistré n'est
// effacé). Une sauvegarde d'une version plus récente de l'app n'est jamais réécrite en ancien format : écritures
// verrouillées jusqu'au rechargement, 'stockage:plus-recente' émis une fois (bandeau dans alertes-stockage.js).
let vu = (() => { try { return localStorage.getItem(CLE); } catch { return null; } })();   // dernier texte lu ou écrit ici
/** Relit la sauvegarde et adopte celle qu'un autre onglet a écrite depuis (sans effet si rien n'a changé). */
export function relire() {
  if (verrouille()) return;
  let brut = null;
  try { brut = localStorage.getItem(CLE); } catch { return; }
  if (brut === null || brut === vu) return;
  let d = null;
  try { d = JSON.parse(brut); } catch { return; }   // illisible : remplacée par la nôtre, comme avant
  if (Number.isSafeInteger(d?.version) && d.version > VERSION) {
    plusRecente = true;
    emettre('stockage:plus-recente', {});
    return;
  }
  if (d?.version !== VERSION) return;   // ancien format (onglet resté sur une version antérieure) : la nôtre le remplace
  const { etat: autre, anomalies } = migrer(d);
  if (anomalies.length) return;         // jamais adoptée sans contrôle : la nôtre la remplace
  etat = autre;
  vu = brut;
}

function enregistrer() {
  try {
    const texte = JSON.stringify(etat);
    const ok = ecrire(CLE, texte);   // false pendant un arrêt protégé : rien n'est écrit
    if (ok) vu = texte;
    return ok;
  } catch (err) {
    console.error('Écriture du stockage impossible (navigation privée ou quota plein ?).', err);
    signalerEchecEcriture(err);
    return false;
  }
}

// Lecture seule : ne pas modifier l'objet retourné, passer par modifier().
export function lire() {
  return etat;
}

// Exemple : modifier(e => { e.xp += 10; });
export function modifier(fonction) {
  relire();
  fonction(etat);
  return enregistrer();
}

// Écriture d'essai ; null pendant un arrêt protégé (aucun essai : le bandeau de protection explique déjà la situation).
export function disponible() {
  if (verrouille()) return null;
  try {
    ecrire('elec-learning:test', '1');
    retirer('elec-learning:test');
    return true;
  } catch {
    return false;
  }
}

// Demande au navigateur de ne pas effacer nos données (Chrome/Android surtout).
export async function demanderPersistance() {
  if (!navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}

export async function estPersistant() {
  return (await navigator.storage?.persisted?.()) ?? false;
}

// Contenu du fichier d'export (JSON lisible) ; le partage ou le téléchargement est dans partage.js.
export function donneesExport(maintenant = new Date()) {
  return JSON.stringify({ app: APP, exporteLe: maintenant.toISOString(), ...etat }, null, 2);
}

// Export mené à bout : date de la dernière sauvegarde (rappel de l'accueil, Carnet).
export function noterExport() {
  return modifier(e => { e.derniereSauvegarde = Date.now(); });
}

// Remplace toutes les données par celles d'un fichier exporté. Lève une Error lisible si le fichier est invalide.
// Contrôle strict : à la moindre anomalie (xp en texte, compteur négatif, clé suspecte…), la sauvegarde est
// refusée en entier et les données actuelles restent intactes.
export async function importer(fichier) {
  relire();   // une version plus récente a pu écrire dans un autre onglet : l'import est alors refusé
  if (verrouille()) {
    throw new Error('Import impossible pendant cette session : ta sauvegarde est protégée et rien ne peut être écrit. Tes données actuelles n\'ont pas été modifiées.');
  }
  if (fichier.size > TAILLE_MAX) {
    throw new Error("Fichier trop volumineux pour être une sauvegarde Elec learning.");
  }
  let donnees;
  try {
    donnees = JSON.parse(await fichier.text());
  } catch {
    throw new Error("Fichier illisible : ce n'est pas un fichier JSON.");
  }
  if (![APP, ...ANCIENNES_APPS].includes(donnees?.app) || !Number.isSafeInteger(donnees.version)) {
    throw new Error("Ce fichier n'est pas une sauvegarde Elec learning.");
  }
  if (donnees.version > VERSION) {
    throw new Error("Cette sauvegarde vient d'une version plus récente de l'app.");
  }
  const { app: _app, exporteLe: _exporteLe, ...contenu } = donnees;
  const { etat: propre, anomalies } = migrer(contenu);
  if (anomalies.length) {
    const autres = anomalies.length > 1 ? ` (et ${anomalies.length - 1} autre${anomalies.length > 2 ? 's' : ''} anomalie${anomalies.length > 2 ? 's' : ''})` : '';
    throw new Error(`Sauvegarde refusée, elle semble abîmée : ${anomalies[0]}${autres}. Tes données actuelles n'ont pas été modifiées.`);
  }
  const avant = etat;
  etat = propre;
  if (!enregistrer()) {
    etat = avant;
    throw new Error("Import lu, mais impossible d'écrire dans le stockage du navigateur.");
  }
}

export function toutEffacer() {
  relire();   // idem : une sauvegarde d'une version plus récente n'est jamais effacée d'ici
  if (verrouille()) return false;   // arrêt protégé : rien n'est effacé, ni en mémoire ni dans le stockage
  etat = etatParDefaut();
  effacerSeriesEnCours();
  try { retirer(CLE_INSTANTANE); } catch { /* rien à effacer */ }   // « Tout effacer » : la copie aussi
  const ok = enregistrer();
  // Les doutes signalés aussi, mais seulement une fois l'effacement enregistré : jamais la progression sans ses doutes.
  if (ok) try { retirer(CLE_DOUTES); retirer('elec-learning:erreurs'); } catch { /* rien à effacer */ }   // et les erreurs techniques (secours.js)
  return ok;
}

// ---------- Copie de sécurité : consultation et restauration manuelle (Carnet) ----------

function lireCopie() {
  let texte = null;
  try { texte = localStorage.getItem(CLE_INSTANTANE); } catch { return { absente: false, inst: null }; }
  if (!texte) return { absente: true, inst: null };
  try { return { absente: false, inst: JSON.parse(texte) }; } catch { return { absente: false, inst: null }; }
}

// La sauvegarde réellement présente dans le stockage (texte brut), pour comparer et pour vérifier qu'elle n'a pas
// changé entre la confirmation et la restauration. Absente : celle de l'ancien nom, sinon texte vide.
function lireActuelle() {
  try { return localStorage.getItem(CLE) ?? localStorage.getItem(ANCIENNE_CLE) ?? ''; } catch { return null; }
}
// Son contenu, nettoyé comme au démarrage. Illisible ou absente : l'état en mémoire (ce que montre l'app).
function contenuActuel(brut) {
  try {
    const d = JSON.parse(brut);
    if (d && typeof d === 'object' && !Array.isArray(d)) return { etat: migrer(d).etat, source: 'stockage' };
  } catch { /* illisible */ }
  return { etat, source: 'memoire' };
}

/**
 * La copie de sécurité, pour le Carnet : quand, pourquoi, ce qu'elle contient, et ce qui serait perdu en la
 * restaurant, en comparant son contenu réel (texte gardé, nettoyé) à la sauvegarde PRÉSENTE dans le stockage.
 * null s'il n'y en a pas. Une copie abîmée est signalée (verification.restaurable = false), jamais résumée.
 * jeton : empreintes de la copie et de la sauvegarde présente au moment du calcul, à rendre à restaurerInstantane().
 */
export function lireInstantane() {
  const { absente, inst } = lireCopie();
  if (absente) return null;
  const verification = verifierInstantane(inst);
  const base = { verification, cree: Number.isFinite(inst?.cree) ? inst.cree : null, raison: typeof inst?.raison === 'string' ? inst.raison : '', version: inst?.version ?? null };
  if (!verification.restaurable) return base;
  const brutActuel = lireActuelle();
  const actuelle = contenuActuel(brutActuel ?? '');
  const contenu = resumer(migrer(JSON.parse(inst.brut)).etat);
  const actuel = resumer(actuelle.etat);
  return {
    ...base, resume: contenu, actuel, comparaison: actuelle.source, pertes: pertes(contenu, actuel),
    restaurable: !verrouille({ restauration: true }),
    jeton: { copie: inst.empreinte, actuelle: brutActuel === null ? null : empreinte(brutActuel) }
  };
}

/**
 * Restaure la copie de sécurité, après la confirmation du Carnet, puis vérifie la restauration. L'appelant recharge
 * l'app : la copie repasse alors par le démarrage protégé. jeton : celui de lireInstantane() qui a servi à afficher
 * la confirmation. Lève une Error lisible sans rien changer si la copie est abîmée, si la copie ou la progression
 * présente ont changé depuis la confirmation (les pertes affichées ne seraient plus justes), si l'écriture échoue,
 * ou si la restauration relue ne correspond pas (la progression présente est alors remise).
 */
export function restaurerInstantane(jeton) {
  if (verrouille({ restauration: true })) throw new Error('Restauration impossible pendant cette session : ta sauvegarde d\'origine est déjà intacte. Relance l\'app.');
  const { inst } = lireCopie();
  const verification = verifierInstantane(inst);
  if (!verification.restaurable) throw new Error(`Copie de sécurité refusée : ${verification.probleme}. Ta progression actuelle n'a pas été modifiée.`);
  const avant = lireActuelle();
  if (!jeton || jeton.copie !== inst.empreinte || avant === null || jeton.actuelle !== empreinte(avant)) {
    throw new Error('Ta progression ou la copie a changé depuis l\'affichage de la confirmation : rien n\'a été restauré. Rouvre le Carnet pour voir ce qui serait perdu.');
  }
  const opt = { restauration: true };
  let avantCle = null;   // ce qui est sous la clé courante, pour la remise en place
  try { avantCle = localStorage.getItem(CLE); } catch { /* l'écriture ci-dessous échouera aussi */ }
  try {
    ecrire(CLE, inst.brut, opt);
  } catch {
    throw new Error('Restauration impossible : le navigateur refuse l\'écriture. Ta progression actuelle n\'a pas été modifiée.');
  }
  let relu = null;
  try { relu = localStorage.getItem(CLE); } catch { /* traité comme une relecture différente */ }
  if (relu !== inst.brut) {
    let remise = false;
    try { if (avantCle === null) retirer(CLE, opt); else ecrire(CLE, avantCle, opt); remise = localStorage.getItem(CLE) === avantCle; } catch { /* signalé ci-dessous */ }
    throw new Error(remise ? 'Restauration non vérifiée : ta progression actuelle a été remise en place.' : 'Restauration non vérifiée, et la remise en place a échoué : exporte ta progression et ne ferme pas l\'app.');
  }
  restaurationEnCours = true;   // plus aucune écriture avant le rechargement
  return true;
}

// ---------- Séries en cours (reprise après une sortie) ----------
// Une clé à part : ce n'est pas de la progression (ni exportée, ni importée, ni contrôlée par sauvegarde.js), juste de
// quoi reprendre une série là où on l'a laissée. Illisible ou abîmée : on l'ignore.
const CLE_EN_COURS = 'elec-learning:en-cours';
const lireTout = () => {
  try { const t = JSON.parse(localStorage.getItem(CLE_EN_COURS) || '{}'); return t && typeof t === 'object' && !Array.isArray(t) ? t : {}; }
  catch { return {}; }
};
export const lireSeriesEnCours = () => lireTout();
export function ecrireSerieEnCours(mode, donnees) {
  try { const t = lireTout(); t[mode] = donnees; ecrire(CLE_EN_COURS, JSON.stringify(t)); } catch { /* stockage plein ou bloqué : pas de reprise */ }
}
export function effacerSerieEnCours(mode) {
  try { const t = lireTout(); delete t[mode]; ecrire(CLE_EN_COURS, JSON.stringify(t)); } catch { /* rien à faire */ }
}
export function effacerSeriesEnCours() {
  try { retirer(CLE_EN_COURS); } catch { /* rien à faire */ }
}

// ---------- Doutes signalés (audit D4) ----------
// Une clé à part, comme les séries en cours : ce n'est pas de la progression (ni exportée, ni importée, ni contrôlée par
// sauvegarde.js). « Tout effacer » la vide aussi. Illisible : aucune liste, notice à montrer. doutes.js la nettoie.
const CLE_DOUTES = 'elec-learning:doutes';
/** Doutes signalés : { notice, liste [{ cle, titre, le }] }. */
export function lireDoutes() {
  try { return normaliserDoutes(JSON.parse(localStorage.getItem(CLE_DOUTES) || '{}')); } catch { return normaliserDoutes(null); }
}
/** Applique f aux doutes et l'enregistre ; false si l'écriture est refusée ou impossible. */
export function modifierDoutes(f) {
  try { return ecrire(CLE_DOUTES, JSON.stringify(normaliserDoutes(f(lireDoutes())))); }
  catch (err) { signalerEchecEcriture(err); return false; }
}
