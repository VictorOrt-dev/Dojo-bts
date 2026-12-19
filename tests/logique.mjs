// Sans navigateur. V1 présentable · 1 : moteur de la logique câblée (js/logique.js).
// G1 : schémas du bâtiment (lot 5) : tables de vérité, chemin et sens du courant, tension sans courant.
// G2 : mémoire et temps : télérupteur (front montant), auto-maintien et arrêt prioritaire, temporisation à la chute.
// G3 : dangers et anomalies : commande sur le neutre, court-circuit, PE parcouru ou relié au neutre, battement.
// G4 : branchement : logique pure typée, hors ligne.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

export default async function ({ t }) {
  const { simuler, avancerTemps, dangers, commandes, reseau } = await import('../js/logique.js');
  const schemas = JSON.parse(lire('data/schemas-batiment.json')).schemas;
  const S = id => schemas.find(s => s.id === id);
  const troncon = (r, a, b) => r.troncons.find(x => JSON.stringify(x.points) === JSON.stringify([a, b]));

  t.section('G1. Schémas du bâtiment : courant et tension');
  const sa = S('simple-allumage');
  t.ok(JSON.stringify(commandes(sa)) === '["S1"]' && JSON.stringify(commandes(S('telerupteur'))) === '["S1","S2","S3"]',
    'commandes : les appareils manœuvrés à la main (S1 ; S1, S2, S3 du télérupteur, pas KL1 piloté par sa bobine)');
  const repos = simuler(sa);
  t.ok(!repos.recepteurs.E1.allume && !repos.recepteurs.E1.sousTension && troncon(repos, [30, 50], [120, 50]).etat === 'tension' &&
    troncon(repos, [120, 110], [120, 120]).etat === null && repos.troncons.every(x => x.etat !== 'courant'),
    'simple allumage, S1 ouvert : lampe éteinte ; amont de S1 sous tension sans courant ; aval de S1 sans tension');
  const allume = simuler(sa, { actionnes: ['S1'] });
  const l = troncon(allume, [30, 50], [120, 50]), n = troncon(allume, [120, 170], [30, 170]);
  t.ok(allume.recepteurs.E1.allume && l.etat === 'courant' && l.sens === 1 && n.etat === 'courant' && n.sens === 1 &&
    troncon(allume, [30, 185], [160, 185]).etat === null,
    'simple allumage, S1 fermé : lampe allumée, courant de L vers la lampe puis de la lampe vers N ; PE sans courant ni tension');
  t.ok(allume.organes.find(o => o.repere === 'S1').ferme && !repos.organes.find(o => o.repere === 'S1').ferme &&
    repos.organes.find(o => o.repere === 'S1').etat === 'tension', 'organes : S1 fermé seulement actionné ; ouvert, sa borne amont est sous tension');

  const vv = S('va-et-vient');
  const table = [[], ['S1'], ['S2'], ['S1', 'S2']].map(a => simuler(vv, { actionnes: a }).recepteurs.E1.allume);
  t.ok(JSON.stringify(table) === '[true,false,false,true]', `va-et-vient : la lampe change d'état à chaque manœuvre de S1 ou de S2 (${table.join(', ')})`);
  const vvEteint = simuler(vv, { actionnes: ['S1'] });
  t.ok(troncon(vvEteint, [110, 110], [110, 125]).etat === 'tension' && !vvEteint.recepteurs.E1.sousTension,
    'va-et-vient éteint : une navette reste sous tension sans courant, la lampe ne l\'est pas');

  const sansDefaut = ['simple-allumage', 'va-et-vient', 'telerupteur', 'minuterie'].flatMap(id => {
    const c = commandes(S(id));
    return [...Array(1 << c.length).keys()].flatMap(m => {
      const r = simuler(S(id), { actionnes: c.filter((_, i) => (m >> i) & 1) });
      const eteintSousTension = Object.values(r.recepteurs).some(x => !x.allume && x.sousTension);
      return [...r.anomalies, ...(eteintSousTension ? ['récepteur éteint sous tension'] : [])].map(a => `${id} ${m} : ${a}`);
    });
  });
  t.ok(sansDefaut.length === 0 && ['simple-allumage', 'va-et-vient', 'telerupteur', 'minuterie'].every(id => dangers(S(id)).length === 0),
    `schémas du lot 5 : aucune anomalie ni danger, dans toutes les positions ; lampe éteinte jamais sous tension : ${sansDefaut.join(' ; ') || 'aucun'}`);
  const r = reseau(S('telerupteur'));
  t.ok(r.fils.length === 22 && r.sources.length === 3 && r.sources.filter(s => s.phase).length === 1,
    'réseau du télérupteur : 22 tronçons (conducteurs coupés aux jonctions en T), une phase et deux références (N, PE)');

  t.section('G2. Mémoire et temps');
  const tl = S('telerupteur');
  const suite = [['S1'], ['S1'], [], ['S2'], [], ['S3'], []].reduce((acc, a) => {
    const res = simuler(tl, { actionnes: a, avant: acc.etat });
    return { etat: res.etat, vu: [...acc.vu, res.recepteurs.E1.allume] };
  }, { etat: {}, vu: [] }).vu;
  t.ok(JSON.stringify(suite) === '[true,true,true,false,false,true,true]',
    `télérupteur : bascule à chaque appui (front montant), pas en restant appuyé, garde l'état au relâchement (${suite.join(', ')})`);

  const am = {
    id: 'auto-maintien', titre: 'essai', largeur: 200, hauteur: 260,
    appareils: [{ repere: 'S1', symbole: 'bp-arret', x: 110, y: 50 }, { repere: 'S2', symbole: 'bp-marche', x: 110, y: 110 },
      { repere: 'KM1', symbole: 'contact-no', x: 170, y: 110 }, { repere: 'KM1', symbole: 'bobine', x: 110, y: 180 }],
    potentiels: [{ nom: 'L', x: 30, y: 40 }, { nom: 'N', x: 30, y: 240 }],
    conducteurs: [[[30, 40], [110, 40], [110, 50]], [[110, 90], [110, 100]], [[110, 100], [110, 110]], [[110, 100], [170, 100], [170, 110]],
      [[110, 150], [110, 165]], [[170, 150], [170, 165], [110, 165]], [[110, 165], [110, 180]], [[110, 220], [110, 240], [30, 240]]]
  };
  const jouer = (def, actions) => actions.reduce((acc, a) => {
    const res = a === 'temps' ? { ...acc.dernier, etat: avancerTemps(acc.etat) } : simuler(def, { actionnes: a, avant: acc.etat });
    return { etat: res.etat, dernier: res, vu: [...acc.vu, res] };
  }, { etat: {}, dernier: null, vu: [] }).vu;
  const [, marche, maintenu, arret, rien, ensemble] = jouer(am, [[], ['S2'], [], ['S1'], [], ['S1', 'S2']]);
  t.ok(marche.bobines.KM1 && maintenu.bobines.KM1 && !arret.bobines.KM1 && !rien.bobines.KM1 && !ensemble.bobines.KM1,
    'auto-maintien : S2 enclenche KM1, KM1 reste au relâchement, S1 le coupe ; S1 et S2 ensemble : l\'arrêt est prioritaire');
  t.ok(troncon(maintenu, [110, 100], [110, 110]).etat === 'tension' && troncon(maintenu, [110, 100], [170, 100]).etat === 'courant',
    'auto-maintien : S2 relâché, sa branche reste sous tension sans courant ; le courant passe par le contact KM1');

  const minuterie = {
    ...am, id: 'tempo', appareils: [{ repere: 'S1', symbole: 'bp-marche', x: 110, y: 50 }, { repere: 'KT1', symbole: 'bobine-repos', x: 110, y: 110 },
      { repere: 'KT1', symbole: 'no-temporise-repos', x: 170, y: 110 }, { repere: 'E1', symbole: 'lampe', x: 170, y: 170 }],
    conducteurs: [[[30, 40], [170, 40], [170, 110]], [[110, 40], [110, 50]], [[110, 90], [110, 110]], [[110, 150], [110, 240]], [[170, 150], [170, 170]], [[170, 210], [170, 240]], [[30, 240], [170, 240]]]
  };
  const [appui, relache, , encore] = jouer(minuterie, [['S1'], [], 'temps', []]);
  t.ok(appui.recepteurs.E1.allume && relache.recepteurs.E1.allume && relache.tempos.KT1 && !relache.bobines.KT1 && !encore.recepteurs.E1.allume && !encore.tempos.KT1,
    'temporisation à la chute : la lampe s\'allume à l\'appui, reste allumée au relâchement, s\'éteint quand le temps est écoulé');

  const [mAppui, mRelache, , mFin, mRappui] = jouer(S('minuterie'), [['S2'], [], 'temps', [], ['S3']]);
  t.ok(mAppui.recepteurs.E1.allume && mRelache.recepteurs.E1.allume && !mRelache.bobines.KA1 && !mFin.recepteurs.E1.allume && !mFin.recepteurs.E1.sousTension &&
    mRappui.recepteurs.E1.allume && JSON.stringify(commandes(S('minuterie'))) === '["S1","S2","S3"]',
    'minuterie du bâtiment : un appui allume, la lampe reste allumée au relâchement puis s\'éteint après la durée, sans tension prévue sur la lampe ; un autre poussoir la rallume');

  t.section('G3. Dangers et anomalies');
  const neutre = {
    ...sa, appareils: [{ repere: 'S1', symbole: 'contact-no', x: 120, y: 130 }, { repere: 'E1', symbole: 'lampe', x: 120, y: 70 }, sa.appareils[2]],
    conducteurs: [[[30, 50], [120, 50], [120, 70]], [[120, 110], [120, 130]], [[120, 170], [120, 180], [30, 180]], [[30, 195], [160, 195], [160, 140]]],
    potentiels: [{ nom: 'L', x: 30, y: 50 }, { nom: 'N', x: 30, y: 180 }, { nom: 'PE', x: 30, y: 195 }]
  };
  const coupe = simuler(neutre);
  t.ok(JSON.stringify(dangers(neutre)) === '["coupure-neutre"]' && simuler(neutre, { actionnes: ['S1'] }).recepteurs.E1.allume &&
    !coupe.recepteurs.E1.allume && coupe.recepteurs.E1.sousTension && troncon(coupe, [120, 110], [120, 130]).etat === 'tension',
    'interrupteur sur le neutre : la lampe fonctionne, mais éteinte elle reste sous tension (et le fil vers S1 aussi) : danger');
  const cc = simuler({ ...sa, conducteurs: [...sa.conducteurs, [[120, 50], [120, 30], [200, 30], [200, 170], [120, 170]]] });
  t.ok(cc.anomalies.includes('court-circuit'), 'L relié à N sans récepteur : court-circuit');
  const surPE = { ...sa, conducteurs: [[[30, 50], [120, 50], [120, 70]], [[120, 110], [120, 120]], [[120, 160], [120, 170], [30, 170]], [[30, 185], [160, 185], [160, 140]], [[120, 170], [120, 185]]] };
  t.ok(simuler(surPE).anomalies.includes('neutre-pe') && dangers(surPE).includes('pe-actif'), 'neutre relié au PE : anomalie, et PE raccordé ailleurs qu\'à la borne de terre');
  const retourPE = { ...sa, conducteurs: [[[30, 50], [120, 50], [120, 70]], [[120, 110], [120, 120]], [[120, 160], [120, 185]], [[30, 170], [40, 170]], [[30, 185], [160, 185], [160, 140]]] };
  const viaPE = simuler(retourPE, { actionnes: ['S1'] });
  t.ok(viaPE.recepteurs.E1.allume && viaPE.anomalies.includes('courant-pe') && dangers(retourPE).includes('pe-actif'),
    'retour de la lampe par le PE : elle s\'allume, mais le PE est parcouru par le courant : anomalie et danger');
  const oscille = { ...am, appareils: [{ repere: 'KA1', symbole: 'contact-nf', x: 110, y: 50 }, { repere: 'KA1', symbole: 'bobine', x: 110, y: 110 }],
    conducteurs: [[[30, 40], [110, 40], [110, 50]], [[110, 90], [110, 110]], [[110, 150], [110, 240], [30, 240]]] };
  t.ok(simuler(oscille).anomalies.includes('battement'), 'bobine coupée par son propre contact NF : battement signalé, sans boucle sans fin');

  t.section('G4. Branchement');
  const jsconfig = JSON.parse(lire('jsconfig.json').replace(/^\s*\/\/.*$/gm, ''));
  t.ok(jsconfig.files.includes('js/logique.js') && lire('sw.js').includes('\'js/logique.js\''), 'module typé (jsconfig.json) et hors ligne (sw.js)');
  t.ok(!/document|window|localStorage|circuit\.js/.test(lire('js/logique.js').replace(/^\s*\/\/.*$/gm, '')),
    'logique pure : ni DOM ni stockage, et le solveur du banc (js/circuit.js, figé) n\'est pas utilisé');
}
