// Instantané de sécurité de la progression (lot 1 · étape 1.3). Module pur : aucun accès au stockage ni au DOM
// (storage.js écrit et relit ; tests/sauvegarde-migration.mjs le vérifie avec Node).
//
// Avant toute modification d'une sauvegarde (migration de version, ancien nom de l'app, nettoyage de données abîmées),
// storage.js garde ici la sauvegarde d'origine, TEXTE BRUT octet pour octet, avec sa taille et une empreinte.
// L'empreinte (cyrb53, 53 bits) détecte une corruption accidentelle (troncature, octet modifié, écriture partielle) ;
// elle ne protège pas d'une modification volontaire (quiconque accède au stockage peut la recalculer).
//
// statut « en-cours » : la transformation n'est pas encore confirmée ; attendu : empreinte de la sauvegarde convertie
// qui doit être écrite. Au lancement suivant, storage.js compare la sauvegarde présente à `brut` et à `attendu` :
// ni l'une ni l'autre = état incertain, on ne touche à rien (voir storage.demarrer). « termine » : confirmée.

export const FORMAT = 1;

/** Empreinte d'un texte : « c53-<hexa>-<longueur> ». @param {string} texte */
export function empreinte(texte) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < texte.length; i++) {
    const c = texte.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return `c53-${n.toString(16).padStart(14, '0')}-${texte.length}`;
}

/**
 * @param {{ brut: string, cle: string, version: number | null, raison: string, attendu?: string | null, maintenant?: number }} p
 */
export function creerInstantane({ brut, cle, version, raison, attendu = null, maintenant = Date.now() }) {
  return { format: FORMAT, cree: maintenant, cle, version, raison, statut: 'en-cours', attendu, taille: brut.length, empreinte: empreinte(brut), brut };
}

/**
 * Contrôle d'un instantané lu dans le stockage (objet déjà analysé, ou null).
 * intact : l'empreinte et la taille correspondent au texte gardé. restaurable : intact ET le texte est un objet JSON.
 * @returns {{ intact: boolean, restaurable: boolean, probleme: string | null }}
 */
export function verifierInstantane(inst) {
  const refus = probleme => ({ intact: false, restaurable: false, probleme });
  if (!inst || typeof inst !== 'object' || Array.isArray(inst)) return refus('instantané illisible');
  if (inst.format !== FORMAT) return refus('format d\'instantané inconnu');
  if (typeof inst.brut !== 'string') return refus('contenu de l\'instantané absent');
  if (inst.taille !== inst.brut.length) return refus(`taille différente (${inst.brut.length} au lieu de ${inst.taille}) : contenu tronqué ou modifié`);
  if (inst.empreinte !== empreinte(inst.brut)) return refus('empreinte différente : contenu modifié ou abîmé');
  let objet = null;
  try { objet = JSON.parse(inst.brut); } catch { /* texte intact mais illisible : gardé, jamais restauré */ }
  if (!objet || typeof objet !== 'object' || Array.isArray(objet)) return { intact: true, restaurable: false, probleme: 'la sauvegarde gardée était déjà illisible : elle est conservée, mais ne peut pas être restaurée' };
  return { intact: true, restaurable: true, probleme: null };
}

// Lecture défensive : un champ absent ou mal typé compte pour rien (jamais d'erreur).
const objet = x => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const nombre = x => (Number.isFinite(x) && x > 0 ? x : 0);
const liste = x => (Array.isArray(x) ? x : []);

import { MODES_REVISION } from './leitner.js';

/** Résumé lisible d'un état (normalement contrôlé par sauvegarde.js) : ce que contient une sauvegarde. */
export function resumer(etat) {
  const e = objet(etat);
  const el = Object.entries(objet(e.stats)).flatMap(([mode, m]) => Object.entries(objet(objet(m).elements)).map(([id, x]) => [`${mode}:${id}`, objet(x)]));
  const modules = Object.entries(objet(e.modules)).map(([id, m]) => [id, objet(m)]);
  // Seulement ce que la révision propose (une erreur en logique câblée, notée en mode Schéma, n'y entre pas).
  const aReviserIds = el.filter(([k, x]) => x.boite && MODES_REVISION.includes(k.slice(0, k.indexOf(':')))).map(([k]) => k).sort();
  return {
    xp: nombre(e.xp),
    reponses: el.reduce((t, [, x]) => t + nombre(x.essais), 0),
    aReviser: aReviserIds.length,
    aReviserIds,
    insignes: Object.keys(objet(e.badges)),
    modules: modules.filter(([, m]) => liste(m.seances).length || m.acquis).length,
    modulesAcquis: modules.filter(([, m]) => m.acquis).map(([id]) => id).sort(),
    seances: modules.reduce((t, [, m]) => t + liste(m.seances).length, 0),
    jours: liste(objet(e.activite).jours).length
  };
}

/**
 * Ce qui serait perdu en remplaçant l'état actuel par l'instantané (résumés de resumer()).
 * Liste de { quoi, detail } ; vide si l'instantané contient au moins autant que l'état actuel.
 */
export function pertes(instantane, actuel) {
  const p = [];
  const plus = (quoi, n, un, plusieurs) => { if (n > 0) p.push({ quoi, detail: `${n} ${n > 1 ? plusieurs : un}` }); };
  plus('xp', actuel.xp - instantane.xp, 'XP gagné', 'XP gagnés');
  plus('reponses', actuel.reponses - instantane.reponses, 'réponse enregistrée', 'réponses enregistrées');
  plus('seances', actuel.seances - instantane.seances, 'séance de module', 'séances de module');
  plus('jours', actuel.jours - instantane.jours, 'jour d\'entraînement', 'jours d\'entraînement');
  const insignes = actuel.insignes.filter(i => !instantane.insignes.includes(i));
  if (insignes.length) p.push({ quoi: 'insignes', detail: insignes.join(', '), ids: insignes });
  const modules = actuel.modulesAcquis.filter(m => !instantane.modulesAcquis.includes(m));
  if (modules.length) p.push({ quoi: 'modules', detail: `module${modules.length > 1 ? 's' : ''} maîtrisé${modules.length > 1 ? 's' : ''} : ${modules.join(', ')}`, ids: modules });
  // Erreurs à réviser : comparées élément par élément (même nombre mais pas les mêmes = la liste change quand même).
  const ajoutees = actuel.aReviserIds.filter(k => !instantane.aReviserIds.includes(k)).length;
  const revenues = instantane.aReviserIds.filter(k => !actuel.aReviserIds.includes(k)).length;
  if (ajoutees || revenues) {
    const d = [ajoutees && `${ajoutees} ajoutée${ajoutees > 1 ? 's' : ''} depuis disparaîtrai${ajoutees > 1 ? 'ent' : 't'}`, revenues && `${revenues} déjà revue${revenues > 1 ? 's' : ''} reviendrai${revenues > 1 ? 'ent' : 't'}`].filter(Boolean).join(', ');
    p.push({ quoi: 'aReviser', detail: `ta liste d'erreurs à réviser repasse de ${actuel.aReviser} à ${instantane.aReviser} (${d})` });
  }
  return p;
}
