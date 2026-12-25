// « Mon bilan de test » (demandé par le porteur le 2026-12-25) : le texte que le testeur copie et envoie lui-même. Logique pure,
// ni DOM ni stockage ; l'écran est bilan-ecran.js. Aucune donnée personnelle : ni nom, ni identifiant, ni modèle de téléphone.
// Tout ce qui est copié est dans ce texte, et ce texte est affiché en entier avant la copie.

import { MODULES } from './modules-donnees.js';
import { carte } from './progression.js';
import { mesErreurs } from './journal.js';

/** Les trois questions à un toucher. */
export const QUESTIONS = [
  { id: 'difficulte', titre: 'C\'était…', bilan: 'Difficulté', reponses: ['Facile', 'Juste bien', 'Dur'] },
  { id: 'arret', titre: 'Tu as eu envie d\'arrêter ?', bilan: 'Envie d\'arrêter', reponses: ['Jamais', 'Une fois', 'Souvent'] },
  { id: 'demain', titre: 'Tu continuerais demain ?', bilan: 'Je continuerais demain', reponses: ['Oui', 'Peut-être', 'Non'] }
];
export const TEXTE_MAX = 1000;   // caractères du texte libre

const PROFILS = { debutant: 'grand débutant', formation: 'en formation', confirme: 'confirmé' };
const PARCOURS = { habitat: 'parcours Bâtiment', industrie: 'parcours Industrie', 'les-deux': 'les deux parcours' };
const MODES = [
  ['reco', 'Questions', 'juste'], ['calcul', 'Calculs', 'juste'], ['panne', 'Cas de panne', 'réussi'], ['banc', 'Banc de mesure', 'réussi'],
  ['isolement', 'Mesures d\'isolement', 'réussie'], ['depannage', 'Dépannages', 'réussi'], ['schema', 'Schémas et logique câblée', 'réussi']
];
const pl = n => (n > 1 ? 's' : '');
const JOUR = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'long', timeZone: 'UTC' });
const jour = j => JOUR.format(new Date(`${j}T00:00:00Z`));
const HEURE = new Intl.DateTimeFormat('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

/**
 * Type d'appareil, système et navigateur, lus dans ce que le navigateur annonce ; jamais le modèle exact.
 * @param {string} ua @param {{ doigts?: number }} [options]  doigts : navigator.maxTouchPoints (un iPad se présente comme un Mac)
 */
export function decrireAppareil(ua, { doigts = 0 } = {}) {
  const ios = ua.match(/ OS (\d+)[._](\d+)/), safari = ua.match(/Version\/(\d+\.\d+)/)?.[1];
  // Les navigateurs figent parfois ces numéros : « Android 10; K » pour tous, « OS 18_6 » ou « 18_7 » pour un iPhone plus récent. Safari
  // donne le vrai dans « Version/ », sauf dans l'app installée.
  const android = /Android 10; K\b/.test(ua) ? null : ua.match(/Android (\d+)/);
  const version = safari ?? (ios ? `${ios[1]}.${ios[2]}${ios[1] === '18' && Number(ios[2]) >= 6 ? ' ou plus récent' : ''}` : '');
  const appareil = /iPhone/.test(ua) ? `iPhone${version && `, iOS ${version}`}`
    : /iPad/.test(ua) || (/Macintosh/.test(ua) && doigts > 1) ? `iPad${version && `, iPadOS ${version}`}`
      : /Android/.test(ua) ? `${/Mobile/.test(ua) ? 'téléphone' : 'tablette'} Android${android ? ` ${android[1]}` : ''}`
        : /Windows/.test(ua) ? 'ordinateur Windows' : /Macintosh/.test(ua) ? 'ordinateur Mac' : 'ordinateur';
  const navigateur = [[/SamsungBrowser/, 'Samsung Internet'], [/Edg/, 'Edge'], [/OPR|OPiOS/, 'Opera'], [/Firefox|FxiOS/, 'Firefox'], [/CriOS|Chrome/, 'Chrome'], [/Safari|iPhone|iPad/, 'Safari']]
    .find(([motif]) => /** @type {RegExp} */ (motif).test(ua))?.[1] ?? 'navigateur inconnu';
  return `${appareil} · ${navigateur}`;
}

function ligneModule(e, etat) {
  if (e.maitrise) return `maîtrisé${e.aRevoir ? ', à revoir' : ''}`;
  const derniere = etat.modules?.[e.module.id]?.seances?.at(-1);
  return ['en cours', `${e.vus}/${e.total} questions vues`, ...(derniere ? [`dernière séance ${derniere.score}/${derniere.total}`] : []),
    ...(e.pratiqueRequise && !e.pratiqueReussie ? ['pratique à faire'] : [])].join(', ');
}

/**
 * Le bilan, mot pour mot.
 * @param {{ version: string, appareil: string, installee: boolean, etat: any, doutes?: { cle: string, titre: string }[],
 *   erreurs?: { t: number, quoi: string, ecran?: string, n?: number }[], ressenti?: Record<string, string> }} donnees
 */
export function texteBilan({ version, appareil, installee, etat, doutes = [], erreurs = [], ressenti = {} }) {
  const jours = [...(etat.activite?.jours ?? [])].sort();
  const commences = carte(etat).filter(e => ['en-cours', 'maitrise', 'a-revoir'].includes(e.statut));
  const modes = MODES.map(([mode, nom, mot]) => {
    const l = Object.values(etat.stats?.[mode]?.elements ?? {});
    const essais = l.reduce((n, x) => n + (x.essais ?? 0), 0), justes = l.reduce((n, x) => n + (x.reussites ?? 0), 0);
    return essais ? `${nom} : ${justes} ${mot}${pl(justes)} sur ${essais}` : '';
  }).filter(Boolean);
  const tri = mesErreurs(etat), corrigees = tri.corrigees.filter(e => e.secu).length, secu = tri.secu.length + corrigees;
  const libre = (ressenti.texte ?? '').trim().slice(0, TEXTE_MAX);
  const bloc = (titre, lignes, vide) => ['', titre, ...(lignes.length ? lignes : [vide])];
  return [
    'BILAN DE TEST · Elec learning',
    `Version ${version} · ${PROFILS[etat.profil] ?? 'profil pas choisi'} · ${PARCOURS[etat.parcoursChoisi] ?? 'parcours pas choisi'}`,
    `${appareil} · ${installee ? 'app installée' : 'dans le navigateur'}`,
    jours.length > 1 ? `Utilisée ${jours.length} jours, du ${jour(jours[0])} au ${jour(jours.at(-1))}` : jours.length ? `Utilisée 1 jour, le ${jour(jours[0])}` : 'Aucun exercice fini',
    ...bloc(`MODULES (${commences.length} commencé${pl(commences.length)} sur ${MODULES.length})`, commences.map(e => `${e.module.id} ${e.module.titre} : ${ligneModule(e, etat)}`), 'Aucun'),
    ...bloc('RÉUSSITES', modes, 'Aucun exercice fait'),
    `Erreurs de sécurité : ${secu}${corrigees ? `, dont ${corrigees} corrigée${pl(corrigees)}` : ''}`,
    ...bloc(`DOUTES SIGNALÉS (${doutes.length})`, doutes.map(d => `- ${d.titre || d.cle} (${d.cle})`), 'Aucun'),
    ...bloc(`ERREURS TECHNIQUES (${erreurs.length})`, erreurs.map(e => `- ${HEURE.format(e.t)} · ${e.ecran || 'écran inconnu'} · ${e.quoi}${(e.n ?? 1) > 1 ? ` (${e.n} fois)` : ''}`), 'Aucune'),
    ...bloc('MON RESSENTI', QUESTIONS.map(q => `${q.bilan} : ${ressenti[q.id]?.toLowerCase() ?? 'pas répondu'}`), ''),
    ...(libre ? [`« ${libre} »`] : [])
  ].join('\n');
}
