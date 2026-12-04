// Service des insignes, sans DOM : décerner (et garder) ceux qui sont mérités, enregistrer les jalons qui y mènent.
// Les conditions sont dans badges.js ; l'annonce à l'écran est dans insignes.js, abonné à l'événement 'insignes'.

import * as stockage from './storage.js';
import { nouveauxBadges } from './badges.js';
import { emettre } from './evenements.js';

// Décerne les insignes mérités et pas encore enregistrés, puis émet 'insignes'. Renvoie les ids décernés.
export function decernerBadges() {
  const nouveaux = nouveauxBadges(stockage.lire());
  if (!nouveaux.length) return [];
  const maintenant = Date.now();
  stockage.modifier(e => { e.badges = { ...(e.badges ?? {}), ...Object.fromEntries(nouveaux.map(id => [id, maintenant])) }; });
  emettre('insignes', { ids: nouveaux });
  return nouveaux;
}

// Une fiche mémo ouverte sous une correction ratée.
export function noterMemoOuvert() {
  stockage.modifier(e => { e.jalons = { ...e.jalons, memosApresErreur: (e.jalons?.memosApresErreur ?? 0) + 1 }; });
  decernerBadges();
}

// Une mesure d'isolement réussie sans endommager de matériel.
export function noterIsolementPropre(id) {
  stockage.modifier(e => {
    const liste = e.jalons?.isolementPropre ?? [];
    e.jalons = { ...e.jalons, isolementPropre: liste.includes(id) ? liste : [...liste, id] };
  });
  decernerBadges();
}
