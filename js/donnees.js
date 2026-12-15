// Service de données (lot 1 · étape 1.4) : chargement des contenus JSON, sans DOM ni stockage.
// Ces fonctions vivaient dans les écrans (quiz.js, panne.js, isolement.js, banc.js) : l'accueil, la carte, la révision,
// le positionnement et l'examen devaient importer ces écrans pour lire les données, d'où un cycle d'imports.
// Déplacées ici telles quelles : même fichier lu, même cache (une promesse par fichier), même reprise après un échec
// (la promesse est oubliée, le prochain appel relit le fichier), même enregistrement dans catalogue.js.
import { definirCatalogue } from './catalogue.js';
import { CIRCUITS } from './banc-profils.js';

let promesseQuestions = null;
/** Questions de reconnaissance (data/reconnaissance.json), enregistrées au catalogue « reco ». */
export function chargerQuestions() {
  promesseQuestions ??= fetch('data/reconnaissance.json')
    .then(rep => {
      if (!rep.ok) throw new Error(`data/reconnaissance.json introuvable (HTTP ${rep.status})`);
      return rep.json();
    })
    .then(questions => { definirCatalogue('reco', questions); return questions; })
    .catch(err => {
      promesseQuestions = null;
      throw err;
    });
  return promesseQuestions;
}

let promessePannes = null;
/** Cas de panne (data/pannes.json), enregistrés au catalogue « panne ». */
export function chargerPannes() {
  promessePannes ??= fetch('data/pannes.json')
    .then(rep => {
      if (!rep.ok) throw new Error(`data/pannes.json introuvable (HTTP ${rep.status})`);
      return rep.json();
    })
    .then(cas => { definirCatalogue('panne', cas); return cas; })
    .catch(err => {
      promessePannes = null;
      throw err;
    });
  return promessePannes;
}

let promesseScenarios = null;
/** Scénarios de mesure d'isolement (data/isolement.json). */
export function chargerScenarios() {
  promesseScenarios ??= fetch('data/isolement.json').then(r => {
    if (!r.ok) throw new Error(`data/isolement.json introuvable (HTTP ${r.status})`);
    return r.json();
  }).catch(err => { promesseScenarios = null; throw err; });
  return promesseScenarios;
}

const promessesBanc = new Map();
/** Données d'un circuit du banc (fichier déclaré dans banc-profils.js), une promesse par circuit. */
export function chargerBanc(id = 'depart-moteur') {
  const c = CIRCUITS.find(x => x.id === id) ?? CIRCUITS[0];
  if (!promessesBanc.has(c.id)) {
    promessesBanc.set(c.id, fetch(c.fichier)
      .then(r => { if (!r.ok) throw new Error(`${c.fichier} introuvable (HTTP ${r.status})`); return r.json(); })
      .catch(err => { promessesBanc.delete(c.id); throw err; }));
  }
  return promessesBanc.get(c.id);
}

let promesseDepannages = null;
/** Scénarios de dépannage en 7 étapes (data/depannage.json, lot 4). */
export function chargerDepannages() {
  promesseDepannages ??= fetch('data/depannage.json').then(r => {
    if (!r.ok) throw new Error(`data/depannage.json introuvable (HTTP ${r.status})`);
    return r.json();
  }).catch(err => { promesseDepannages = null; throw err; });
  return promesseDepannages;
}
