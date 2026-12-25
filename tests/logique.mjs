// Sans navigateur. V1 présentable · 1 : moteur de la logique câblée (js/logique.js).
// G1 : schémas du bâtiment (lot 5) : tables de vérité, chemin et sens du courant, tension sans courant.
// G2 : mémoire et temps : télérupteur (front montant), auto-maintien et arrêt prioritaire, temporisation à la chute.
// G3 : dangers et anomalies : commande sur le neutre, court-circuit, PE parcouru ou relié au neutre, battement.
// G4 : branchement : logique pure typée, hors ligne.
// G5 : exercices (data/logique-batiment.json) : une seule prédiction juste, calculée ; « compléter » : un seul câblage
//      juste, au moins un dangereux, chaque variante dessinée sans défaut ; en relecture, jamais validé.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

export default async function ({ t }) {
  const { simuler, avancerTemps, dangers, commandes, reseau, evaluer, variante, tracer, derouler, dessinerLogique } = await import('../js/logique.js');
  const { anomalies } = await import('../js/schemas.js');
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
  t.ok(JSON.stringify(simuler(tl, { actionnes: [], avant: simuler(tl, { actionnes: ['S1'] }).etat }).tempos) === '{}',
    'télérupteur : aucune temporisation (seuls les contacts temporisés en ont une)');
  // Bobine raccordée à la borne 2 : le contact fermé met ses deux bornes à la phase. Un télérupteur est bistable :
  // il bascule une fois et garde sa position, sans battement ; plus aucun appui ne l'actionne.
  const bistable = { ...tl, conducteurs: [...tl.conducteurs.filter(c => !(c[0][0] === 200 && c[0][1] === 180)), [[200, 180], [200, 185], [230, 185]]] };
  const coince = [['S2'], [], ['S3'], []].reduce((acc, a) => {
    const res = simuler(bistable, { actionnes: a, avant: acc.etat });
    return { etat: res.etat, vu: [...acc.vu, `${res.recepteurs.E1.allume}/${res.etat.memoires?.KL1}/${res.anomalies.length}`] };
  }, { etat: {}, vu: [] }).vu;
  t.ok(bistable.conducteurs.length === tl.conducteurs.length && JSON.stringify(coince) === '["true/true/0","true/true/0","true/true/0","true/true/0"]',
    `télérupteur dont la bobine retombe pendant l'appui (bobine sur la borne 2) : il bascule une fois et reste basculé, sans battement (${coince.join(', ')})`);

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
  // Bobine de la minuterie sur la borne 2 : elle retombe pendant l'appui ; la temporisation part quand même, sans battement.
  const mn = S('minuterie');
  const chute = { ...mn, conducteurs: [...mn.conducteurs.filter(c => !(c[0][0] === 220 && c[0][1] === 180)), [[220, 180], [220, 185], [250, 185]]] };
  const vuChute = jouer(chute, [['S1'], [], 'temps', []]).filter((_, i) => i !== 2).map(r => `${r.recepteurs.E1.allume}/${!!r.tempos.KA1}/${r.anomalies.length}`);
  t.ok(chute.conducteurs.length === mn.conducteurs.length && JSON.stringify(vuChute) === '["true/true/0","true/true/0","false/false/0"]',
    `temporisation à la chute dont la bobine retombe pendant l'appui : elle part aussitôt, sans battement (${vuChute.join(', ')})`);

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

  t.section('G5. Exercices du bâtiment');
  const { exercices } = JSON.parse(lire('data/logique-batiment.json'));
  t.ok(JSON.stringify(exercices.map(e => e.schema)) === '["simple-allumage","va-et-vient","telerupteur","minuterie"]' && exercices.every(e => S(e.schema) && e.module === 'H02'),
    'quatre exercices, un par schéma du bâtiment (simple allumage, va-et-vient, télérupteur, minuterie), rattachés à H02');
  const { MODULES } = await import('../js/modules-donnees.js');
  const declares = MODULES.flatMap(m => (m.logique ?? []).map(id => `${m.id}:${id}`)).sort();
  const tousExercices = [...exercices, ...['industrie', 'automate'].flatMap(f => JSON.parse(lire(`data/logique-${f}.json`)).exercices)];
  t.ok(JSON.stringify(declares) === JSON.stringify(tousExercices.map(e => `${e.module}:${e.id}`).sort()) && !MODULES.some(m => (m.logique ?? []).length && !m.reco),
    `exercices déclarés dans leur module (js/modules-donnees.js, champ logique) : la progression lit leurs erreurs de sécurité (${declares.join(', ')})`);
  t.ok(exercices.every(e => e.relecture === true && !('statut' in e) && /non validé par un formateur/.test(JSON.parse(lire('data/logique-batiment.json'))._note)),
    'exercices en relecture, jamais validés par un script');
  const predictions = exercices.map(e => {
    const trace = JSON.stringify(tracer(S(e.schema), e.predire.manoeuvres, e.predire.cible));
    return { id: e.id, justes: e.predire.options.filter(o => JSON.stringify(o.trace) === trace).length, n: e.predire.options.length };
  });
  t.ok(predictions.every(p => p.justes === 1 && p.n === 3), `prédire : 3 propositions, une seule conforme au calcul du moteur : ${predictions.map(p => `${p.id} ${p.justes}/${p.n}`).join(', ')}`);
  t.ok(exercices.every(e => commandes(S(e.schema)).includes(e.predire.halo) && e.predire.manoeuvres.flat().every(m => m === 'temps' || commandes(S(e.schema)).includes(m))),
    'prédire : l\'appareil mis en évidence et les manœuvres sont des commandes du schéma');
  const verdicts = exercices.map(e => {
    const base = variante(S(e.schema), e.completer.base);
    const v = e.completer.choix.map(c => variante(base, c.variante));
    const defauts = v.flatMap(d => anomalies(d).filter(a => !/non raccordée$/.test(a)));
    return { id: e.id, verdicts: v.map(d => evaluer(S(e.schema), d).verdict), defauts };
  });
  t.ok(verdicts.every(x => x.verdicts.filter(v => v === 'juste').length === 1 && x.verdicts.includes('danger') && x.defauts.length === 0),
    `compléter : un seul câblage juste, au moins un dangereux, aucun défaut de dessin : ${verdicts.map(x => `${x.id} ${x.verdicts.join('/')}${x.defauts.length ? ` (${x.defauts.join(', ')})` : ''}`).join(' ; ')}`);
  t.ok(JSON.stringify(verdicts.map(x => x.verdicts)) === JSON.stringify([['juste', 'danger', 'danger'], ['juste', 'faux', 'danger'], ['juste', 'danger', 'faux'], ['juste', 'danger', 'faux']]),
    'compléter : verdicts attendus dans l\'ordre des données (neutre et court-circuit : danger ; navette sur la lampe : faux ; PE : danger ; bobine sur le contact du télérupteur ou sur la phase : faux)');
  const mal = exercices.slice(2).map(e => variante(variante(S(e.schema), e.completer.base), e.completer.choix[2].variante));
  t.ok(mal.every((d, i) => JSON.stringify(evaluer(S(exercices[2 + i].schema), d).raisons) === '[]') &&
    JSON.stringify(tracer(mal[0], [['S2'], [], ['S3'], []], 'E1')) === '["allume","allume","allume","allume"]' &&
    JSON.stringify(tracer(mal[1], [['S1'], [], 'temps'], 'E1')) === '["eteinte","eteinte","eteinte"]',
    'compléter : bobine sur la borne 2, le télérupteur ne s\'éteint plus ; bobine sur la phase, la minuterie ne démarre jamais (faux, sans danger relevé)');
  const stable = { ...oscille, appareils: [{ ...oscille.appareils[0], symbole: 'contact-no' }, oscille.appareils[1]] };
  const bat = evaluer(stable, oscille);
  t.ok(bat.verdict === 'faux' && JSON.stringify(bat.raisons) === '["battement"]', 'compléter : une bobine qui se coupe elle-même (battement) est fausse, pas dangereuse');
  t.ok(JSON.stringify(tracer(S('minuterie'), [['S1'], [], 'temps'], 'E1')) === '["allume","allume","eteinte"]' &&
    JSON.stringify(tracer(S('telerupteur'), [['S2'], [], ['S3'], []], 'E1')) === '["allume","allume","eteinte","eteinte"]' &&
    JSON.stringify(tracer({ ...sa, conducteurs: [...sa.conducteurs, [[120, 50], [120, 30], [200, 30], [200, 170], [120, 170]]] }, [[]], 'E1')) === '["court-circuit"]',
    'tracer : minuterie (allumée, allumée, éteinte une fois le temps passé), télérupteur (bascule à chaque appui), court-circuit signalé');
  const neutreChoisi = exercices[0].completer.choix[1];
  const avis = evaluer(sa, variante(variante(sa, exercices[0].completer.base), neutreChoisi.variante));
  t.ok(avis.verdict === 'danger' && avis.raisons.includes('coupure-neutre') && avis.raisons.includes('eteint-sous-tension') && !avis.exemple.recepteurs.E1.allume && avis.exemple.recepteurs.E1.sousTension,
    'compléter : l\'interrupteur sur le neutre fonctionne mais compte comme un danger ; l\'état montré est la lampe éteinte, encore sous tension');
  const vue = dessinerLogique(sa, simuler(sa, { actionnes: ['S1'] }), { halo: 'S1', points: [{ t: 'A', x: 10, y: 10 }] });
  const vueRepos = dessinerLogique(sa, simuler(sa), {});
  t.ok(/class="courant"[^>]*marker-mid="url\(#sens-courant\)"/.test(vue) && /class="sym actif" data-symbole="lampe"/.test(vue) && /class="halo"/.test(vue) &&
    vue.includes('>A</text>') && !vue.includes('class="folio"') && !vueRepos.includes('class="courant"') && /class="tension"[^>]*stroke-dasharray="3 3"/.test(vueRepos),
    'dessin : courant en trait plein avec chevrons, lampe allumée en évidence, appareil à manœuvrer encadré, repères numérotés, sans folio ; au repos, tension en tirets');
  t.ok(vue.includes('<line x1="0" y1="26" x2="-5" y2="14"/>') && !vueRepos.includes('x2="-5" y2="14"'), 'dessin : S1 fermé dessiné lame posée, au repos lame ouverte');
  const { COULEUR_TENSION, COULEUR_INTERACTION } = await import('../js/symboles.js');
  const lum = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const contraste = 1.05 / (lum(COULEUR_TENSION) + 0.05);
  const tensions = vueRepos.match(/<polyline class="tension"[^>]*>/g) ?? [];
  t.ok(COULEUR_TENSION === '#C2410C' && contraste >= 4.5 && tensions.length > 0 && tensions.every(p => p.includes(`stroke="${COULEUR_TENSION}"`) && p.includes('stroke-dasharray="3 3"')) &&
    !/class="courant"[^>]*stroke="#C2410C"/.test(vue) && COULEUR_TENSION !== COULEUR_INTERACTION,
    `dessin : tension sans courant en orange foncé ${COULEUR_TENSION}, en tirets (contraste ${contraste.toFixed(2)}:1 sur le blanc) ; le courant reste bleu`);
  // Tout organe traversé par le courant est en bleu, contacts compris (jeu du 2026-12-25) : la légende dit « non marqué :
  // pas de tension prévue », un contact noir en charge serait donc un mensonge dangereux.
  const oublis = [];
  let nEtats = 0;
  for (const f of ['schemas-batiment.json', 'schemas-industrie.json']) for (const d of JSON.parse(lire(`data/${f}`)).schemas) {
    for (const actionnes of [[], ...commandes(d).map(c => [c])]) {
      const r = simuler(d, { actionnes });
      const attendu = new Set(r.organes.filter(o => o.etat === 'courant').map(o => o.rang)).size;
      const dessine = (dessinerLogique(d, r).match(/class="sym actif"/g) ?? []).length;
      if (attendu) nEtats++;
      if (attendu !== dessine) oublis.push(`${d.id} ${actionnes.join('+') || 'repos'} : ${dessine}/${attendu}`);
    }
  }
  t.ok(nEtats > 10 && !oublis.length, `dessin : ${nEtats} états, chaque organe traversé par le courant est en bleu` + (oublis.length ? ' — ' + oublis.slice(0, 6).join(' ; ') : ''));
  const piege = dessinerLogique(sa, simuler(sa), { points: [{ t: 'A<B"', x: '10', y: '10' }] });
  t.ok(piege.includes('>A&lt;B&quot;</text>') && !piege.includes('A<B') && piege.includes('y="12.3"') &&
    /^<svg role="img" aria-label="Schéma : Simple allumage" /.test(vueRepos),
    'dessin : repère de pastille échappé, coordonnées en nombres ; schéma nommé pour le lecteur d\'écran (ses repères ne sont pas lus un à un)');
  const etapes = derouler(S('telerupteur'), [['S2'], [], ['S3'], []]);
  t.ok(etapes.length === 4 && JSON.stringify(etapes.map(r => (r.recepteurs.E1.allume ? 'allume' : 'eteinte'))) === JSON.stringify(tracer(S('telerupteur'), [['S2'], [], ['S3'], []], 'E1')) &&
    etapes[1].etat.memoires.KL1 === true && etapes[3].etat.memoires.KL1 === false,
    'derouler : un résultat par manœuvre, le même enchaînement d\'états que tracer (mémoire du télérupteur comprise)');

  t.section('G6. Schémas de l\'industrie : commande et puissance');
  const indus = JSON.parse(lire('data/schemas-industrie.json')).schemas;
  const si = id => indus.find(x => x.id === id);
  const etats = (def, man) => derouler(def, man).map(r => ({ bobines: Object.keys(r.bobines).filter(k => r.bobines[k]).sort().join('+'), m: r.moteurs.M1, r: r.recepteurs, anomalies: r.anomalies }));
  const direct = etats(si('demarrage-direct'), [[], ['S2'], [], ['S1'], [], ['S2'], [], ['F1'], []]);
  t.ok(direct.map(e => `${e.bobines || '-'}:${e.m.tourne ? e.m.sens : 'arret'}`).join(' ') === '-:arret KM1:direct KM1:direct -:arret -:arret KM1:direct KM1:direct -:arret -:arret' &&
    !direct[0].r.M1.sousTension && Object.keys(direct[1].r).join() === 'M1' && direct.every(e => !e.anomalies.length) && commandes(si('demarrage-direct')).join() === 'F1,S1,S2' && !dangers(si('demarrage-direct')).length,
    'démarrage direct : S2 démarre, l\'auto-maintien garde KM1 au relâchement, S1 arrête ; le thermique (F1) arrête aussi ; moteur hors tension à l\'arrêt ; PE du moteur : pas un danger');
  const inv = etats(si('inversion-sens'), [['S2'], [], ['S3'], [], ['S1'], [], ['S3'], [], ['S2'], []]);
  t.ok(inv.map(e => `${e.bobines || '-'}:${e.m.tourne ? e.m.sens : 'arret'}`).join(' ') === 'KM1:direct KM1:direct KM1:direct KM1:direct -:arret -:arret KM2:inverse KM2:inverse KM2:inverse KM2:inverse',
    'inversion : KM1 sens direct, KM2 sens inverse (deux phases croisées) ; verrouillage : S3 sans effet tant que KM1 tient, S2 sans effet tant que KM2 tient');
  const et = etats(si('etoile-triangle'), [['S2'], [], 'temps', [], ['S1']]);
  t.ok(et.map(e => `${e.bobines}:${e.m.couplage ?? 'arret'}`).join(' ') === 'KA1+KM1+KM2:etoile KA1+KM1+KM2:etoile KA1+KM1+KM3:triangle KA1+KM1+KM3:triangle :arret' && et.every(e => !e.anomalies.length),
    'étoile-triangle : démarrage en étoile (KM1, KM2), la temporisation au travail de KA1 passe en triangle (KM2 retombe, KM3 colle), sans court-circuit ; S1 arrête tout');
  const tp = etats(si('temporisations'), [['S1'], 'temps', [], ['S1'], 'temps', [], 'temps']);
  t.ok(tp.map(e => `${+e.r.H1.allume}${+e.r.H2.allume}`).join(' ') === '01 11 01 01 11 01 00',
    'temporisations : au travail, H1 s\'allume une fois le temps écoulé (bobine alimentée), et la temporisation repart de zéro à chaque nouvelle mise sous tension ; au repos, H2 s\'allume aussitôt et reste allumée le temps écoulé après l\'ouverture de S1');
  t.ok(['demarrage-direct', 'inversion-sens', 'etoile-triangle', 'temporisations'].every(id => evaluer(si(id), si(id)).verdict === 'juste'),
    'chaque schéma de l\'industrie, comparé à lui-même : juste (le battement de deux marches opposées appuyées ensemble, présent dans le schéma juste, n\'est pas une faute)');
  const dd = si('demarrage-direct'), sansC = (def, ...cs) => def.conducteurs.filter(x => !cs.some(c => JSON.stringify(c) === JSON.stringify(x)));
  // Commande décalée de 50 vers le bas depuis la précoupure de Q1 (#51).
  const am1 = [[290, 220], [330, 220], [330, 230]], am2 = [[330, 270], [330, 280], [290, 280]];
  const vDirect = {
    sansMaintien: evaluer(dd, variante(dd, { conducteurs: sansC(dd, am1, am2) })),
    arretShunte: evaluer(dd, variante(dd, { conducteurs: sansC(dd, am1), ajouter: [[[290, 165], [330, 165], [330, 230]]] })),
    deuxPhases: evaluer(dd, variante(dd, { conducteurs: sansC(dd, [[100, 140], [100, 170]]) }))
  };
  t.ok(vDirect.sansMaintien.verdict === 'faux' && vDirect.arretShunte.verdict === 'danger' && vDirect.arretShunte.raisons.includes('marche-intempestive') &&
    vDirect.deuxPhases.verdict === 'danger' && vDirect.deuxPhases.raisons.includes('moteur-bloque'),
    'verdicts du démarrage direct : sans auto-maintien → faux ; auto-maintien qui court-circuite l\'arrêt → danger (le moteur ne s\'arrête plus) ; une phase manquante → danger (moteur sous tension bloqué, il chauffe)');
  // Relecture de code-reviewer (#53) : chacun de ces cas passait pour juste ou faux.
  const etR = si('etoile-triangle'), sansAp = (def, f) => def.appareils.filter(x => !f(x));
  const shunts = variante(etR, { appareils: sansAp(etR, x => (x.repere === 'KA1' && x.symbole === 'nf-temporise-travail') || (x.repere === 'KM2' && x.symbole === 'contact-nf')),
    ajouter: [[[350, 300], [350, 340]], [[520, 350], [520, 390]]] });
  const sansNF2 = variante(etR, { appareils: sansAp(etR, x => x.repere === 'KM2' && x.symbole === 'contact-nf'), ajouter: [[[520, 350], [520, 390]]] });
  const v1L1 = variante(dd, { conducteurs: sansC(dd, [[80, 280], [80, 310]]), ajouter: [[[80, 310], [70, 310], [70, 295], [60, 295]]] });
  const uAmont = variante(dd, { ajouter: [[[60, 150], [30, 150], [30, 240], [60, 240]]] });
  const vRevue = [evaluer(etR, shunts), evaluer(etR, sansNF2), evaluer(dd, v1L1), evaluer(dd, uAmont)];
  t.ok(vRevue.map(v => `${v.verdict}:${v.raisons.join('+')}`).join(' ') === 'danger:court-circuit danger:court-circuit danger:moteur-bloque danger:moteur-bloque' &&
    derouler(v1L1, [['S2']])[0].moteurs.M1.tourne === false,
    `verdicts : court-circuit au basculement temporisé (étape « temps » comparée) ; KM3 qui colle quand KM2 retombe, sans interverrouillage (pôles qui se chevauchent) ; deux bornes du moteur sur la même phase → ne tourne pas, bloqué ; moteur à l'arrêt sous tension → « moteur bloqué », pas « lampe éteinte » (${vRevue.map(v => v.verdict + ':' + v.raisons).join(' / ')})`);
  const ii = si('inversion-sens');
  const sansVerrou = evaluer(ii, variante(ii, { ajouter: [[[310, 230], [310, 290]], [[410, 230], [410, 290]]] }));
  const echange = c => (JSON.stringify(c) === JSON.stringify([[200, 220], [200, 230], [60, 230]]) ? [[160, 220], [160, 230], [60, 230]] :
    JSON.stringify(c) === JSON.stringify([[160, 220], [160, 250], [100, 250]]) ? [[200, 220], [200, 250], [100, 250]] : c);
  const memeSens = evaluer(ii, variante(ii, { conducteurs: ii.conducteurs.map(echange) }));
  t.ok(sansVerrou.verdict === 'danger' && sansVerrou.raisons.includes('court-circuit') && memeSens.verdict === 'faux',
    'verdicts de l\'inversion : sans verrouillage électrique → danger (court-circuit entre phases) ; KM2 sans croiser deux phases → faux (le moteur ne change pas de sens)');

  t.section('G7. Exercices de l\'industrie');
  const fi = JSON.parse(lire('data/logique-industrie.json'));
  const exi = fi.exercices;
  t.ok(JSON.stringify(exi.map(e => `${e.module}:${e.schema}`)) === '["I01:demarrage-direct","I02:inversion-sens","I02:etoile-triangle","I01:temporisations"]' &&
    exi.every(e => si(e.schema) && e.relecture === true && !('statut' in e)) && /non validé par un formateur/.test(fi._note) &&
    !exi.some(e => exercices.some(b => b.id === e.id)),
    'quatre exercices, un par schéma de l\'industrie (auto-maintien et temporisations : I01 ; inversion et étoile-triangle : I02), en relecture, identifiants distincts du bâtiment');
  const tracesI = exi.map(e => ({ id: e.id, trace: tracer(si(e.schema), e.predire.manoeuvres, e.predire.cible), options: e.predire.options }));
  t.ok(tracesI.every(p => p.options.length === 3 && p.options.filter(o => JSON.stringify(o.trace) === JSON.stringify(p.trace)).length === 1) &&
    JSON.stringify(tracesI.map(p => p.trace.at(-1))) === '["tourne-direct","tourne-direct","tourne-direct-triangle","allume"]' &&
    exi.every(e => commandes(si(e.schema)).includes(e.predire.halo) && e.predire.manoeuvres.flat().every(m => m === 'temps' || commandes(si(e.schema)).includes(m))),
    `prédire : 3 propositions, une seule conforme au moteur (sens et couplage compris : ${tracesI.map(p => p.trace.at(-1)).join(', ')}) ; manœuvres et appareil encadré sont des commandes du schéma`);
  const verdictsI = exi.map(e => {
    const base = variante(si(e.schema), e.completer.base);
    const v = e.completer.choix.map(c => variante(base, c.variante));
    return { verdicts: v.map(d => evaluer(si(e.schema), d)), defauts: v.flatMap(d => anomalies(d).filter(a => !/non raccordée$/.test(a))) };
  });
  t.ok(JSON.stringify(verdictsI.map(x => x.verdicts.map(v => v.verdict))) === JSON.stringify([['juste', 'danger', 'faux'], ['juste', 'danger', 'faux'], ['juste', 'danger', 'danger'], ['juste', 'danger', 'faux']]) &&
    verdictsI.every(x => !x.defauts.length) &&
    JSON.stringify(verdictsI.map(x => x.verdicts[1].raisons)) === JSON.stringify([['marche-intempestive'], ['court-circuit'], ['pe-actif', 'courant-pe'], ['court-circuit']]) &&
    verdictsI[2].verdicts[2].raisons.includes('moteur-bloque'),
    'compléter : un seul câblage juste, aucun défaut de dessin ; dangers : arrêt contourné (marche intempestive), verrouillage contourné (court-circuit au basculement), sortie de l\'étoile au PE, étoile ouverte (moteur bloqué), contact entre 24 V et 0 V');
  // D15 : court-circuit dans une commande 24 V déclarée protégée et consignée → erreur ordinaire, raison gardée (l'écran l'explique).
  const proteges = tousExercices.filter(e => e.completer?.commandeProtegee);
  const protege = e => { const base = variante(si(e.schema), e.completer.base); return e.completer.choix.map(c => evaluer(si(e.schema), variante(base, c.variante), { commandeProtegee: true })); };
  const potentiels = JSON.stringify(si('temporisations').potentiels.map(x => x.nom));
  t.ok(proteges.map(e => e.id).join() === 'logique-temporisations' && potentiels === '["24V","0V"]' && /^Commande 24 V protégée, installation consignée par une personne habilitée\./.test(proteges[0].completer.question)
    && protege(proteges[0]).map(v => v.verdict).join() === 'juste,faux,faux' && protege(proteges[0])[1].raisons.join() === 'court-circuit',
    `D15 : seul « logique-temporisations » est déclaré protégé, son schéma n'a que ${potentiels}, sa question le dit ; relier le 24 V au 0 V y est une erreur ordinaire, la raison reste donnée`);
  t.ok(exi.filter(e => !proteges.includes(e)).every((e, i) => protege(e).every((v, j) => v.verdict === verdictsI[i].verdicts[j].verdict || v.raisons.join() === 'court-circuit')) &&
    protege(exi[0])[1].verdict === 'danger' && protege(exi[2]).slice(1).every(v => v.verdict === 'danger'),
    'D15 n\'adoucit que le court-circuit seul : arrêt contourné, PE actif et moteur bloqué restent des dangers, même en commande protégée');
  t.ok(verdictsI.every((x, i) => x.verdicts.every((v, j) => v.verdict !== 'danger' || !v.raisons.includes('moteur-bloque') || /chauffe/.test(exi[i].completer.choix[j].risque ?? exi[i].risque))),
    'un choix dangereux par moteur bloqué montre son propre risque (il chauffe), pas celui d\'un autre choix');
  t.ok(verdictsI.every(x => !x.verdicts[0].exemple.anomalies.length && Object.values(x.verdicts[0].exemple.bobines).filter(Boolean).length <= 1),
    'compléter, bonne réponse : le schéma montré ensuite est un état normal (pas KM1 et KM2 ensemble, même si le schéma juste les y met quand S2 et S3 sont appuyés ensemble)');
  t.ok(exi.every(e => e.completer.choix.every(c => c.pourquoi.length > 40) && e.comprendre.length >= 2 && e.risque && e.norme),
    'chaque câblage proposé a son explication, chaque exercice son « comprendre », son risque et sa norme');

  t.section('G4. Branchement');
  const jsconfig = JSON.parse(lire('jsconfig.json').replace(/^\s*\/\/.*$/gm, ''));
  t.ok(jsconfig.files.includes('js/logique.js') && ['js/logique.js', 'data/logique-batiment.json', 'data/logique-industrie.json'].every(f => lire('sw.js').includes(`'${f}'`)), 'module typé (jsconfig.json), module et exercices hors ligne (sw.js)');
  t.ok(!/document|window|localStorage|circuit\.js/.test(lire('js/logique.js').replace(/^\s*\/\/.*$/gm, '')),
    'logique pure : ni DOM ni stockage, et le solveur du banc (js/circuit.js, figé) n\'est pas utilisé');
}
