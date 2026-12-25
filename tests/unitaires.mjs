// Tests unitaires, sans navigateur : modules purs (solveur du banc, contrôle des sauvegardes).

import fs from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import path from 'node:path';
import { RACINE } from './outils.mjs';
import { tension, resistance } from '../js/circuit.js';
import { controler, etatParDefaut, XP_MAX } from '../js/sauvegarde.js';
import * as P from '../js/parcours.js';
import { resume, blocRisque, MOTS_POURQUOI } from '../js/tuteur.js';
import * as L from '../js/leitner.js';
import { auditer } from '../outils/audit.mjs';
import * as G from '../js/guidage.js';
import { markdown, memoPour } from '../js/memos.js';
import * as B from '../js/badges.js';
import * as V from '../js/validation.js';
import { SEUILS } from '../js/seuils.js';
import { definirCatalogue } from '../js/catalogue.js';

export default async function ({ t }) {
  await auditIntegrite(t);
  physiqueDuBanc(t);
  controleDesSauvegardes(t);
  await parcoursGuide(t);
  correctionEnDeuxTemps(t);
  revisionEspacee(t);
  bancEclairage(t);
  guidageEtMemos(t);
  insignesEtSeries(t);
  correctionsAudit360(t);
  await mesureIsolementDansLeTemps(t);
  rappelsDansLesSeances(t);
  await examenBlanc(t);
  await guideDuBanc(t);
  await ouvertureAuxDebutants(t);
  await accessibiliteEtTerrain(t);
  await auditReproductible(t);
  await socleDesPiliers(t);
  await repriseDesSeries(t);
  await validationDurcie(t);
  await paquetSecurite1(t);
  await paquetSecurite2(t);
  await paquetSecurite3(t);
  await paquetSecuriteMineures(t);
  await decisionsMineures(t);
}

// ---------- Solveur électrique : lectures attendues pour chaque panne ----------

function physiqueDuBanc(t) {
  t.section('U1. Solveur du banc (circuit.js) : lectures attendues');
  const c = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/banc-depart-moteur.json'), 'utf8'));
  const fermes = (etat, ouverts = []) => c.elements.filter(e => !ouverts.includes(e.id) && (
    !e.commande || (e.commande === 'q1' && !etat.consigne) || (e.commande === 'km' && etat.km)
    || (e.commande === 'marche' && etat.marche) || (e.commande === 'relais' && !etat.relais)));
  const V = (etat, ouv, a, b, mode = 'hz') => tension(c, fermes(etat, ouv), a, b, mode);
  const R = (etat, ouv, a, b) => resistance(c, fermes(etat, ouv), a, b);
  const vaut = (mesure, attendu, tol = 1) => Math.abs(mesure - attendu) <= tol;
  const base = { consigne: false, km: false, marche: false, relais: false };
  const cons = { ...base, consigne: true };

  // Installation saine
  t.ok(vaut(V(base, [], 'p1', 'p2').valeur, 398.4, 1.5), 'sain : 400 V entre phases en aval des fusibles');
  t.ok(vaut(V(base, [], 'c0', 'n0').valeur, 228.5), 'sain : 230 V au secondaire de T1 (rapport 0,575)');
  t.ok(vaut(V(base, [], 'x2', 'n0').valeur, 0, 0.5) && vaut(V({ ...base, marche: true }, [], 'x2', 'n0').valeur, 228.5), 'sain : A1 à 0 V au repos, 230 V quand Marche est appuyé');
  t.ok(vaut(R(cons, [], 'x2', 'n0'), 450, 0.5), 'sain, consigné : bobine A1-A2 = 450 Ω');
  t.ok(vaut(V(cons, [], 'p1', 'p2').valeur, 0, 0.5) && vaut(V(cons, [], 'L1', 'L2').valeur, 398.4, 1.5), 'consigné : aval à 0 V, amont de Q1 toujours à 400 V');

  const panne = id => c.pannes.find(p => p.id === id);
  // FU1 fondu
  let o = panne('fu1-fondu').ouvre;
  t.ok(vaut(V(base, o, 'c1', 'n0').valeur, 0, 0.5) && vaut(V(base, o, 'c0', 'n0').valeur, 228.5), 'FU1 fondu : 230 V en amont du fusible, 0 V en aval');
  t.ok(vaut(R(cons, o, 'c0', 'c1'), 2403, 2), 'FU1 fondu mesuré EN PLACE : ≈ 2,4 kΩ (voyant + secondaire en parallèle), pas OL');
  // Contact 95-96
  o = panne('contact-95-96').ouvre;
  t.ok(vaut(V(base, o, 'c1', 'n0').valeur, 228.5) && vaut(V(base, o, 'x1', 'n0').valeur, 0, 0.5), 'contact 95-96 : 230 V sur 95, 0 V sur 96');
  t.ok(R(cons, o, 'c1', 'x1') === Infinity, 'contact 95-96, consigné : OL');
  // Bobine coupée : A1 en l'air → tension fantôme en haute impédance seulement
  o = panne('bobine-coupee').ouvre;
  const a1 = V(base, o, 'x2', 'n0');
  t.ok(vaut(a1.valeur, 91.4) && a1.instable, 'bobine coupée : A1 au repos = 91 V fantôme, lecture instable');
  t.ok(vaut(V(base, o, 'x2', 'n0', 'loz').valeur, 0, 0.5), 'bobine coupée : en LoZ, la fantôme disparaît');
  t.ok(vaut(V({ ...base, marche: true }, o, 'x2', 'n0').valeur, 228.5) && R(cons, o, 'x2', 'n0') === Infinity, 'bobine coupée : 230 V sur A1-A2 avec Marche, OL à l\'ohmmètre');
  // Câble du pupitre
  o = panne('cable-pupitre').ouvre;
  const s11 = V(base, o, 's11', 'n0');
  t.ok(vaut(V(base, o, 'x1', 'n0').valeur, 228.5) && vaut(s11.valeur, 91.4) && s11.instable && vaut(V(base, o, 'x3', 'n0').valeur, 91.4), 'câble coupé : 230 V sur X1:1, 91 V fantôme sur S1:11 et KM1:13');
  t.ok(vaut(V(base, o, 's11', 'n0', 'loz').valeur, 0, 0.5) && R(cons, o, 'x1', 's11') === Infinity, 'câble coupé : 0 V en LoZ, continuité X1:1 → S1:11 = OL');
  // Fusible L2 (relais déclenché)
  o = panne('fusible-l2').ouvre;
  const e = { ...base, relais: true };
  const l12 = V(e, o, 'p1', 'p2');
  t.ok(vaut(l12.valeur, 229.6, 1.5) && l12.instable && vaut(V(e, o, 'p1', 'p3').valeur, 398.4, 1.5), 'fusible L2 : 230 V instables entre L1 et L2 en aval, 400 V entre L1 et L3');
  t.ok(vaut(V(e, o, 'p1', 'p2', 'loz').valeur, 0, 0.5) && vaut(V(e, o, 'p2', 'PE').valeur, 0, 0.5), 'fusible L2 : 0 V en LoZ, 0 V entre L2 et la terre');
  t.ok(R(cons, o, 'a2', 'p2') === Infinity && vaut(R(cons, [], 'a2', 'p2'), 0.02, 0.01), 'cartouche L2 : OL fondue, 0,02 Ω saine');
  // Retour de phase : contacteur fermé, la phase coupée est réalimentée par les enroulements du moteur
  const retour = V({ ...e, km: true, relais: false }, o, 'p2', 'PE');
  t.ok(retour.valeur > 50 && !retour.instable, `retour de phase par le moteur, KM1 fermé : ${retour.valeur.toFixed(0)} V sur la phase coupée (modélisé)`);
}

// ---------- Contrôle strict des sauvegardes ----------

function controleDesSauvegardes(t) {
  t.section('U2. Contrôle des sauvegardes (sauvegarde.js)');
  const valide = {
    version: 4, xp: 1234,
    stats: {
      reco: { sessions: 3, meilleurScore: 10, derniereSession: 1761900000000, niveaux: { '1': 10, '2': 7 }, seances: [{ n: 1, t: 1761900000000, score: 10, total: 10 }], elements: { 'sym-contact-no': { essais: 3, reussites: 2 } } },
      banc: { sessions: 1, meilleurScore: 1, derniereSession: null, elements: { 'fu1-fondu': { essais: 1, reussites: 1, joursReussis: ['2026-10-31'] } } }
    },
    derniereSauvegarde: 1761900000000,
    preferences: { matiere: 'porcelaine', visiteBanc: true, tutoBanc: true, consoleBanc: false },
    profil: 'formation',
    positionnement: { niveau: 2, score: 8, date: 1761900000000, niveaux: { reco: 2, calcul: 1, panne: 0 } },
    socle: { fait: true, score: 3, date: 1761900000000 },
    activite: { jours: ['2026-10-30', '2026-10-31', '2026-11-01'] },
    jalons: { memosApresErreur: 4, isolementPropre: ['iso-prises-neuves'] },
    badges: { 'habilite-banc': 1761900000000 },
    acquisAncienneRegle: { reco: [1], calcul: [], casNiveaux: [], cas: ['vat-avant-intervention'], banc: true },
    modules: { S01: { seances: [{ t: 1761900000000, score: 9, total: 10, mode: 'reco' }] }, S02: { seances: [], acquis: 'anterieur', depuis: 1761900000000 } },
    migrationModules: false, ajoutsModules: 2, parcoursChoisi: 'habitat', objectif: { quotidien: 3, atteints: ['2026-10-31'] },
    quotidien: { jour: '2026-11-01', seances: 1 }, jokers: ['2026-10-29'], celebres: { 'module-S02': 1761900000000 },
    exemples: { ohm: 1761900000000 },
    journal: [{ mode: 'panne', id: 'commande-hs', t: 1761900000000, secu: true, sur: true, geste: 'Mettre un fusible plus gros' }, { mode: 'calcul', id: 'ohm', t: 1761900000000, corrige: 1761990000000 }]
  };
  const r = controler(valide);
  t.ok(r.anomalies.length === 0 && isDeepStrictEqual(r.etat, valide), 'sauvegarde conforme : acceptée telle quelle');
  t.ok(controler({ version: 1 }).anomalies.length === 0 && isDeepStrictEqual(controler({ version: 1 }).etat, etatParDefaut()), 'champs absents : valeurs par défaut, sans anomalie');

  const refuse = (donnees, attendu, message) => {
    const { anomalies } = controler(donnees);
    t.ok(anomalies.length > 0 && anomalies.some(a => a.includes(attendu)), `${message} → refusé (« ${anomalies[0] ?? 'aucune anomalie !'} »)`);
  };
  refuse({ version: 1, xp: '100' }, 'xp', 'xp en texte (« 100 »)');
  refuse({ version: 1, xp: -50 }, 'xp', 'xp négatif');
  refuse(JSON.parse('{"version":1,"xp":1e400}'), 'xp', 'xp infini (1e400 dans le JSON)');
  refuse({ version: 1, xp: XP_MAX + 1 }, 'xp', 'xp démesuré');
  refuse({ version: 1, xp: null }, 'xp', 'xp nul');
  refuse({ version: '1' }, 'version', 'version en texte');
  refuse({ version: 1, stats: [] }, 'stats', 'stats en tableau');
  refuse({ version: 1, stats: { reco: { sessions: '3' } } }, 'sessions', 'nombre de séances en texte');
  refuse({ version: 1, stats: { reco: { meilleurScore: -1 } } }, 'meilleurScore', 'meilleur score négatif');
  refuse({ version: 1, stats: { calcul: { elements: { ohm: { essais: 2, reussites: 5 } } } } }, 'reussites ≤ essais', 'plus de réussites que d\'essais');
  refuse({ version: 1, stats: { calcul: { elements: { ohm: { essais: 1.5, reussites: 1 } } } } }, 'entiers', 'compteur non entier');
  refuse({ version: 1, stats: { reco: { niveaux: { 7: 10 } } } }, 'niveau', 'niveau de difficulté inexistant');
  refuse({ version: 1, stats: { triche: { sessions: 1 } } }, 'mode inconnu', 'mode d\'exercice inconnu');
  refuse({ version: 1, stats: { banc: { derniereSession: 'hier' } } }, 'derniereSession', 'date de séance en texte');
  refuse({ version: 1, derniereSauvegarde: 'hier' }, 'derniereSauvegarde', 'date de sauvegarde en texte');
  refuse({ version: 1, preferences: { matiere: '<img src=x onerror=alert(1)>' } }, 'matiere', 'thème inconnu (injection)');
  refuse({ version: 1, profil: 'expert' }, 'profil', 'profil inconnu');
  refuse({ version: 1, exemples: { ohm: 'hier' } }, 'exemples', 'exemple guidé daté en texte');
  refuse({ version: 1, exemples: ['ohm'] }, 'exemples', 'exemples guidés en liste');
  refuse({ version: 1, exemples: Object.fromEntries(Array.from({ length: 301 }, (_, i) => [`g${i}`, 1])) }, 'exemples', 'plus de 300 exemples guidés');
  { const r = controler(JSON.parse('{"version":1,"exemples":{"__proto__":1,"ohm":2}}'));
    t.ok(JSON.stringify(r.etat.exemples) === '{"ohm":2}' && r.anomalies.some(a => a.includes('exemples')), `exemple guidé sous une clé interdite (__proto__) : écarté, le reste gardé (${JSON.stringify(r.etat.exemples)})`); }
  refuse({ version: 1, positionnement: { niveau: 5, score: 8, date: 1 } }, 'positionnement', 'niveau de positionnement hors de 0 à 3');
  refuse({ version: 1, positionnement: { niveau: 2, score: '8', date: 1 } }, 'positionnement', 'score de positionnement en texte');
  refuse({ version: 1, positionnement: { niveau: 1, score: 6, date: 1, niveaux: { calcul: 3 } } }, 'positionnement', 'niveau d\'un mode au-dessus du niveau atteint');
  refuse({ version: 1, positionnement: { niveau: 2, score: 8, date: 1, niveaux: { banc: 2 } } }, 'positionnement', 'mode inconnu dans le positionnement');
  t.ok(isDeepStrictEqual(controler({ version: 1, positionnement: { niveau: 2, score: 8, date: 1 } }).etat.positionnement, { niveau: 2, score: 8, date: 1 }),
    'ancien positionnement (sans niveaux par mode) : toujours accepté');
  refuse({ version: 1, stats: { reco: { elements: { ['x'.repeat(500)]: { essais: 1, reussites: 1 } } } } }, 'clé', 'identifiant démesuré');

  // Pollution de prototype : JSON.parse crée une vraie clé « __proto__ ».
  const piege = JSON.parse('{"version":1,"stats":{"__proto__":{"pollue":true},"reco":{"elements":{"__proto__":{"essais":1,"reussites":1}}}}}');
  const rp = controler(piege);
  t.ok(rp.anomalies.length >= 2 && ({}).pollue === undefined && rp.etat.stats.reco.elements.essais === undefined
    && Object.getPrototypeOf(rp.etat.stats) === Object.prototype, 'clé « __proto__ » : refusée, aucun objet pollué');

  // Module Cours retiré : une ancienne sauvegarde avec « fichesVues » reste acceptée, le champ est simplement ignoré.
  const ancienne = controler({ version: 1, xp: 450, fichesVues: { 'elt-ohm': 1761900000000, autre: 'x' }, stats: {} });
  t.ok(ancienne.anomalies.length === 0 && ancienne.etat.xp === 450 && !('fichesVues' in ancienne.etat), 'ancienne sauvegarde avec « fichesVues » (module Cours retiré) : acceptée, champ ignoré');

  for (const n of [null, [], 'texte', 42]) {
    const { anomalies, etat } = controler(n);
    if (!(anomalies.length === 1 && etat.xp === 0)) t.ok(false, `contenu non objet (${JSON.stringify(n)}) mal géré`);
  }
  t.ok(true, 'contenu qui n\'est pas un objet (null, tableau, texte, nombre) : refusé, état par défaut');

  // Mode « nettoyage » (démarrage) : on garde ce qui est bon, on remplace ce qui est abîmé.
  const abime = controler({ version: 1, xp: '100', stats: { reco: { sessions: 2, elements: { q: { essais: 1, reussites: 1 }, z: 'x' } }, calcul: 'abîmé' } });
  t.ok(abime.etat.xp === 0 && !abime.etat.stats.calcul && abime.etat.stats.reco.sessions === 2
    && Object.keys(abime.etat.stats.reco.elements).join() === 'q', 'nettoyage : seuls les champs abîmés reprennent leur valeur par défaut');
  const apres = abime.etat.xp + 10;
  t.ok(typeof apres === 'number' && apres === 10, 'après contrôle, xp + 10 est une addition (plus de concaténation « 100 » + 10)');
}

// ---------- Parcours guidé (parcours.js, logique pure) ----------

// Contenu réel (identifiant, niveau, domaines) : questions, types de calcul, cas de panne. Il alimente aussi le
// catalogue (catalogue.js) dont se servent les règles quand on ne leur passe pas de contenu.
async function contenuReel() {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const { GENERATEURS } = await import('../js/calcul.js');
  const reduire = l => l.map(e => ({ id: e.id, niveau: e.niveau, domaines: e.domaines }));
  const contenu = { reco: reduire(lire('data/reconnaissance.json')), calcul: reduire(GENERATEURS), panne: reduire(lire('data/pannes.json')) };
  for (const [mode, liste] of Object.entries(contenu)) definirCatalogue(mode, liste);
  return contenu;
}

const HEURE = 3_600_000;
const T0 = Date.UTC(2026, 9, 1, 8);
const statsVides = () => ({ sessions: 0, meilleurScore: 0, derniereSession: null, elements: {} });

// Stats où le niveau n d'un mode est validé selon la nouvelle règle : tout vu + 2 séances à 80 % espacées de 25 h
// (reconnaissance, calculs) ; la moitié des cas réussie sur 2 jours (cas) ; 3 pannes réparées (banc).
function valider(stats = {}, mode, n, contenu) {
  const s = structuredClone(stats);
  const m = (s[mode] ??= statsVides());
  if (mode === 'banc') { for (const id of ['fu1-fondu', 'fusible-l2', 'bobine-coupee']) m.elements[id] = { essais: 1, reussites: 1 }; return s; }
  const items = contenu[mode].filter(e => e.niveau === n);
  if (mode === 'panne') {
    for (const c of items.slice(0, Math.ceil(items.length / 2))) m.elements[c.id] = { essais: 1, reussites: 1, joursReussis: ['2026-10-01', '2026-10-02'] };
    return s;
  }
  for (const e of items) m.elements[e.id] ??= { essais: 1, reussites: 1 };
  m.seances = [...(m.seances ?? []), { n, t: T0, score: 9, total: 10 }, { n, t: T0 + 25 * HEURE, score: 8, total: 10 }];
  return s;
}

async function parcoursGuide(t) {
  t.section('U3. Parcours guidé (parcours.js)');
  const cas = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/pannes.json'), 'utf8'));
  const contenu = await contenuReel();
  const etat = (autres = {}) => ({ ...etatParDefaut(), ...autres });
  const reco = n => valider({}, 'reco', n, contenu);

  t.ok(P.premierLancement(etat()) && !P.premierLancement(etat({ profil: 'debutant' })) && P.premierLancement(etat({ xp: 40 }))
    && P.premierLancement(etat({ stats: reco(1) })) && !P.premierLancement(etat({ xp: 40, profil: 'confirme' })),
    'sas d\'entrée : verrouillé tant qu\'aucun profil n\'est choisi, même avec de la progression ; ouvert dès qu\'un profil existe');

  const d = etat({ profil: 'debutant' });
  const suite = [];
  let e = d;
  // On acquiert les étapes une à une et on relève la recommandation à chaque fois.
  // Chaque étape est acquise selon la nouvelle règle (validation.js), voir valider().
  const acquerir = (x, code) => ({ ...x, stats: valider(x.stats, code === 'B' ? 'banc' : { R: 'reco', C: 'calcul', P: 'panne' }[code[0]], Number(code[1]), contenu) });
  for (let i = 0; i < 11; i++) { const p = P.prochaineSeance(e, cas); suite.push(p.code); if (p.code === 'libre') break; e = acquerir(e, p.code); }
  t.ok(suite.join(' ') === 'R1 C1 P1 B R2 C2 P2 R3 C3 P3 libre', `parcours Débutant : ${suite.join(' → ')}`);
  t.ok(P.prochaineSeance(d, cas).href === '#/entrainement/reco?n=1' && P.ordreModes('debutant').join() === 'reco,schema,logique,calcul,panne,banc,isolement,depannage,examen',
    'débutant : première séance Reconnaissance niveau I ; accueil ordonné Reconnaissance → Schéma → Logique câblée → Calculs → Cas → Banc → … → Dépannage → Examen');
  t.ok(P.ordreModes('confirme').join() === 'banc,depannage,isolement,panne,schema,logique,calcul,reco,examen' && P.prochaineSeance(etat({ profil: 'confirme' }), cas).code === 'T', 'confirmé : le banc en premier, et la première recommandation est le test de positionnement');
  t.ok(P.prochaineSeance(etat({ stats: reco(1) }), cas).code === 'C1', 'reconnaissance niveau I validée : la séance suivante passe aux calculs');
  t.ok(/^0\/\d+ questions vues · 0 séance réussie sur 2$/.test(P.prochaineSeance(d, cas).manque), `prochaine séance : ce qui manque pour valider (« ${P.prochaineSeance(d, cas).manque} »)`);
  const p1 = P.prochaineSeance(acquerir(acquerir(d, 'R1'), 'C1'), cas);
  t.ok(p1.code === 'P1' && !cas.find(c => p1.href.endsWith(encodeURIComponent(c.id))).domaines.includes('hta'), 'premier cas de panne proposé : un cas de niveau I hors HTA');

  t.ok(P.conseilNiveau(d, 'reco', 1) === null && /validation du niveau I$/.test(P.conseilNiveau(d, 'reco', 2)) && /niveau II/.test(P.conseilNiveau(d, 'calcul', 3)),
    'mentions : niveau I libre, niveau II « conseillé après la validation du niveau I », niveau III après le II');
  t.ok(P.conseilNiveau(etat({ stats: reco(1) }), 'reco', 2) === null, 'niveau I acquis : plus de mention sur le niveau II');
  t.ok(/expert/.test(P.conseilNiveau(d, 'reco', 1, { domaine: 'hta' })), 'domaine HTA : mention « domaine expert » même au niveau I tant que le II n\'est pas acquis');
  const hta = cas.find(c => c.domaines.includes('hta') && c.niveau === 1);
  t.ok(/HTA/.test(P.conseilCas(d, hta, cas)) && P.conseilCas(d, cas.find(c => c.niveau === 1 && !c.domaines.includes('hta')), cas) === null, 'cas de panne : HTA mentionné, niveau I hors HTA libre');
  t.ok(P.conseilBanc(d, cas) && P.conseilBanc(etat({ profil: 'confirme' }), cas) === null, 'banc : conseillé après un premier cas réussi (sauf profil confirmé)');

  t.ok(P.niveauTest({ 1: 4, 2: 3, 3: 3 }) === 3 && P.niveauTest({ 1: 3, 2: 3, 3: 0 }) === 2 && P.niveauTest({ 1: 2, 2: 4, 3: 4 }) === 0 && P.niveauTest({ 1: 3, 2: 2, 3: 4 }) === 1,
    'positionnement : 3 bonnes réponses sur 4 par niveau, et un niveau n\'est validé que si les précédents le sont');
  const pos = etat({ profil: 'confirme', positionnement: { niveau: 2, score: 8, date: 1, niveaux: { reco: 2, calcul: 2, panne: 2 } } });
  t.ok(P.conseilNiveau(pos, 'reco', 3) === null && P.conseilCas(pos, hta, cas) === null && P.prochaineSeance(pos, cas).code === 'B',
    'positionnement niveau II dans les trois modes : mentions levées jusqu\'au niveau III et HTA, parcours repris au banc');
  t.ok(P.niveauAcquis(pos, 'reco', 2) && !P.niveauValide(pos, 'reco', 2) && !P.niveauValide(pos, 'calcul', 1),
    'le positionnement fixe le point de départ (niveau franchi) mais ne valide aucun niveau');
  t.ok(P.TOTAL_POSITIONNEMENT === 12 && P.PAR_NIVEAU === 4 && P.COMPOSITION.reco === 2 && P.COMPOSITION.calcul === 1 && P.COMPOSITION.panne === 1,
    'test de positionnement : 12 questions, 4 par niveau (2 reconnaissances, 1 calcul, 1 cas de panne)');

  // Le positionnement ne valide un mode que par ses propres questions.
  const rep = (n, reco, calcul, panne) => [{ niveau: n, mode: 'reco', juste: reco >= 1 }, { niveau: n, mode: 'reco', juste: reco >= 2 }, { niveau: n, mode: 'calcul', juste: calcul }, { niveau: n, mode: 'panne', juste: panne }];
  const tout = P.resultatPositionnement([...rep(1, 2, true, true), ...rep(2, 2, true, true), ...rep(3, 2, true, true)]);
  t.ok(tout.score === 12 && tout.niveau === 3 && tout.niveaux.reco === 3 && tout.niveaux.calcul === 3 && tout.niveaux.panne === 3, 'positionnement 12/12 : niveau III validé dans les trois modes');
  const symboles = P.resultatPositionnement([...rep(1, 2, true, false), ...rep(2, 2, false, true), ...rep(3, 2, true, true)]);
  t.ok(symboles.niveau === 3 && symboles.niveaux.reco === 3 && symboles.niveaux.calcul === 1 && symboles.niveaux.panne === 0,
    'calcul raté au niveau II, cas raté au niveau I : reconnaissance III, calculs I seulement, cas de panne rien');
  const ancien = etat({ positionnement: { niveau: 3, score: 10, date: 1 } });
  t.ok(P.niveauAcquis(ancien, 'reco', 3) && !P.niveauAcquis(ancien, 'calcul', 1) && !P.niveauAcquis(ancien, 'panne', 1),
    'ancien test (reconnaissance seule) : ne place que la reconnaissance, ni les calculs ni les cas');

  // Banc : pannes graduées et étape validée avec indices.
  const banc = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/banc-depart-moteur.json'), 'utf8')).pannes;
  const bancReussi = ids => etat({ stats: { banc: { sessions: 1, meilleurScore: 1, derniereSession: 1, elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1 }])) } } });
  t.ok(banc.every(p => [1, 2, 3].includes(p.niveau)) && [1, 2, 3].every(n => banc.some(p => p.niveau === n)), 'banc : chaque panne porte un niveau, les trois niveaux sont représentés');
  t.ok(P.pannesCandidates(etat(), banc).every(p => p.niveau === 1) && Math.max(...banc.filter(p => p.niveau === 1).map(p => p.reference)) < 60,
    'débutant au banc : seules des pannes de niveau I (référence < 1 h) peuvent tomber');
  t.ok(P.niveauBanc(bancReussi(['fu1-fondu']), banc) === 2 && P.niveauBanc(bancReussi(['fu1-fondu', 'fusible-l2']), banc) === 3
    && P.niveauBanc(bancReussi(banc.map(p => p.id)), banc) === 0 && P.pannesCandidates(bancReussi(banc.map(p => p.id)), banc).length === banc.length - 0,
    'banc : niveau II après une panne de niveau I réparée, III après le II, puis tirage libre');
  t.ok(P.pannesCandidates(etat(), banc, 'fu1-fondu').every(p => p.id !== 'fu1-fondu'), 'banc : jamais deux fois de suite la même panne');
}

// ---------- Correction en deux temps : l'essentiel tient en une soixantaine de mots, partout ----------

function correctionEnDeuxTemps(t) {
  t.section('U4. Correction en deux temps (tuteur.js) : phrases entières, risque en entier (D14), longueur bornée sur tout le contenu');
  const mots = x => String(x ?? '').trim().split(/\s+/).filter(Boolean).length;
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const PLAFOND = 50, PLAFOND_RISQUE = 53, PLAFOND_TOTAL = 95;
  const r = resume('Voir la NF C 15-100, § 411.3.3, et la tension 2,4 kΩ. Deuxième phrase ici.', 12);
  t.ok(r.court === 'Voir la NF C 15-100, § 411.3.3, et la tension 2,4 kΩ.' && !r.complet, 'phrases entières : « § 411.3.3 » et « 2,4 kΩ » ne coupent pas une phrase');
  const longue = 'Une phrase très longue, avec une articulation au milieu : puis encore beaucoup de mots qui dépassent largement la limite fixée pour le résumé court.';
  const long = resume(longue, 12), suivie = resume(`${longue} Deuxième phrase.`, 12), courtes = resume('Première phrase. Deuxième phrase, plus longue que la limite fixée ici.', 6);
  t.ok(long.court === longue && long.complet && suivie.court === longue && !suivie.complet && courtes.court === 'Première phrase.', 'première phrase trop longue : gardée entière, jamais coupée ; au-delà de la limite, on s\'arrête entre deux phrases');

  const pires = [];
  const risque = r2 => mots(blocRisque(r2).replace(/<[^>]+>/g, ' ').replace(/[\u00a0\u202f]/g, ' ')) - 4;   // ce qui est affiché, sans son titre
  for (const q of lire('data/reconnaissance.json')) {
    for (const pp of Object.values(q.pourquoiPas)) {
      // « Pas encore. » + « Il fallait reconnaître : <nom>. » + « Pourquoi pas ce choix » + pourquoi ; à part, le risque
      pires.push({ id: q.id, n: 2 + 3 + mots(q.nom) + 4 + mots(resume(pp, MOTS_POURQUOI).court), r: risque(q.risque), entier: mots(q.risque) });
    }
  }
  for (const c of lire('data/pannes.json')) pires.push({ id: c.id, n: 2 + mots(resume(c.conclusion.cause, MOTS_POURQUOI).court), r: risque(c.conclusion.risque), entier: mots(c.conclusion.risque) });
  for (const b of lire('data/banc-depart-moteur.json').pannes) pires.push({ id: b.id, n: 2 + mots(resume(b.cause, MOTS_POURQUOI).court), r: risque(b.risque), entier: mots(b.risque) });
  pires.sort((a, b) => b.n - a.n);
  const maxi = f => pires.reduce((m, x) => (f(x) > f(m) ? x : m));
  const [mr, mt] = [maxi(x => x.r), maxi(x => x.n + 4 + x.r)];
  t.ok(pires[0].n <= PLAFOND && mr.r <= PLAFOND_RISQUE && mt.n + 4 + mt.r <= PLAFOND_TOTAL && pires.every(x => x.r >= x.entier),
    `reconnaissance, cas de panne, banc : réponse et pourquoi, ${pires[0].n} mots au plus (${pires[0].id}, plafond ${PLAFOND}) ; risque entier partout, ${mr.r} au plus (${mr.id}, plafond ${PLAFOND_RISQUE}) ; ensemble ${mt.n + 4 + mt.r} (plafond ${PLAFOND_TOTAL})`);
}

// ---------- Révision des erreurs : 5 boîtes de Leitner (leitner.js) ----------

function bancEclairage(t) {
  t.section('U6. Solveur du banc : circuit d\'éclairage par télérupteur');
  const b = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/banc-eclairage.json'), 'utf8'));
  const fermes = e => b.elements.filter(el => !(e.ouverts ?? []).includes(el.id) && (!el.commande || (el.commande === 'q1' && !e.consigne) || (el.commande === 'tl' && e.tl) || (el.commande === 'appui' && e.appui) || (el.commande === 'marche' && e.marche)));
  const v = (e, a, c, m = 'hz') => Math.round(tension(b, fermes(e), a, c, m).valeur);
  t.ok(v({ appui: true }, 'r', 'an') === 230 && v({ marche: true }, 'r', 'an') === 230 && v({}, 'r', 'an') === 0, 'bobine du télérupteur : 230 V pendant l\'appui sur S1 ou S3, 0 V au repos');
  t.ok(v({ tl: true }, 'd', 'h1n') === 230 && v({ tl: true }, 'd2', 'h2n') === 230 && v({}, 'd', 'h1n') === 0, 'contact fermé : 230 V aux bornes des deux lampes');
  t.ok(v({ tl: true, ouverts: ['n-boite'] }, 'nb', 'PE') === 230 && v({ tl: true, ouverts: ['n-boite'] }, 'd', 'h1n') === 0, 'neutre coupé dans la boîte : neutre des lampes à 230 V, lampes éteintes');
  t.ok(tension(b, fermes({ ouverts: ['n-boite'] }), 'nb', 'PE').instable && v({ ouverts: ['n-boite'] }, 'nb', 'PE', 'loz') === 0, 'neutre coupé, contact ouvert : tension fantôme instable, effacée en LoZ');
  t.ok(v({ marche: true, ouverts: ['cbl-s3'] }, 's3a', 'PE') === 0 && v({ marche: true, ouverts: ['cbl-s3'] }, 'b', 'PE') === 230, 'câble vers S3 coupé : 230 V à la boîte de commande, 0 V à S3');
  t.ok(Math.round(resistance(b, fermes({ tl: true, consigne: true, ouverts: ['h2'] }), 'd2', 'h2n')) === 2645 && resistance(b, fermes({ consigne: true, ouverts: ['kl'] }), 'r', 'an') === Infinity,
    'Ω : lampe H2 coupée mesurée en place = H1 en parallèle (2 645 Ω) ; bobine coupée = OL');
}

function revisionEspacee(t) {
  t.section('U5. Révision des erreurs (leitner.js) : répétition espacée en 5 boîtes');
  const J = 24 * 60 * 60 * 1000, t0 = 1_800_000_000_000;
  const rate = L.appliquerResultat(undefined, false, t0);
  t.ok(rate.essais === 1 && rate.reussites === 0 && rate.boite === 1 && rate.revoir === t0, 'erreur : boîte 1, à revoir tout de suite');
  t.ok(isDeepStrictEqual(L.appliquerResultat(undefined, true, t0), { essais: 1, reussites: 1, recents: '1' }), 'réussi du premier coup : n\'entre pas en révision');
  let e = rate; const dates = [];
  for (let i = 0; i < 4; i++) { e = L.appliquerResultat(e, true, t0); dates.push((e.revoir - t0) / J); }
  t.ok(e.boite === 5 && dates.join() === '1,3,7,15', `réussites successives : boîtes 2 à 5, revues après ${dates.join(', ')} jours`);
  const sorti = L.appliquerResultat(e, true, t0);
  t.ok(sorti.boite === undefined && sorti.revoir === undefined && sorti.reussites === 5, 'réussi en boîte 5 : acquis, sort de la révision');
  t.ok(L.appliquerResultat(e, false, t0).boite === 1, 'une erreur en boîte 4 ou 5 renvoie en boîte 1');
  const etat = { stats: {
    reco: { elements: { a: { essais: 2, reussites: 1, boite: 1, revoir: t0 - 1 }, b: { essais: 3, reussites: 3 } } },
    calcul: { elements: { ohm: { essais: 2, reussites: 1, boite: 3, revoir: t0 + 3 * J } } },
    panne: { elements: { 'vat-procedure': { essais: 1, reussites: 0, boite: 1, revoir: t0 } } }
  } };
  const liste = L.enRevision(etat, t0);
  t.ok(liste.length === 3 && liste.filter(r => r.du).map(r => r.id).sort().join() === 'a,vat-procedure' && L.aReviser(etat, 'calcul', t0).length === 0
    && L.aReviser(etat, 'calcul', t0 + 3 * J).length === 1, 'à réviser : seulement les éléments dont la date est arrivée, tous modes confondus');
  const sauve = controler({ version: 1, stats: { reco: { elements: { a: { essais: 2, reussites: 1, boite: 2, revoir: t0 } } } } });
  t.ok(sauve.anomalies.length === 0 && sauve.etat.stats.reco.elements.a.boite === 2, 'sauvegarde : boîte et date de révision conservées');
  const abimee = controler({ version: 1, stats: { reco: { elements: { a: { essais: 2, reussites: 1, boite: 9, revoir: 'demain' } } } } });
  t.ok(abimee.anomalies.some(a => a.includes('révision')) && abimee.etat.stats.reco.elements.a.boite === undefined && abimee.etat.stats.reco.elements.a.essais === 2,
    'sauvegarde : révision abîmée refusée, compteurs gardés');
}

// ---------- Audit d'intégrité normatif et technique (outils/audit.mjs) ----------

async function auditIntegrite(t) {
  t.section('U0. Audit d\'intégrité normatif et technique de tout le contenu (outils/audit.mjs)');
  const r = await auditer();
  const familles = [...new Set(r.lignes.map(l => l.famille))];
  t.ok(r.lignes.length >= 130 && familles.length >= 6, `${r.lignes.length} éléments audités (${familles.join(', ')})`);
  t.ok(r.anomalies.length === 0, `${r.controles} contrôles : normes datées, calculs, seuils d'isolement, blocs de sécurité, structure` + (r.anomalies.length ? ' — ' + r.anomalies.slice(0, 5).join(' | ') : ''));
  const sources = fs.readdirSync(path.join(RACINE, 'js')).map(f => fs.readFileSync(path.join(RACINE, 'js', f), 'utf8')).join('\n')
    + ['data/reconnaissance.json', 'data/pannes.json', 'data/isolement.json'].map(f => fs.readFileSync(path.join(RACINE, f), 'utf8')).join('\n');
  // Modifiée le 03/12/2026 (accord explicite) : la mention « pas encore validé » est désormais exigée (statuts des contenus,
  // tests/statuts.mjs) ; le contrôle du champ historique « verifie » est conservé.
  t.ok(!/"verifie"/.test(sources), 'plus aucun champ historique « verifie » dans l\'application (le statut vit dans data/statuts.json)');
}

// ---------- Guidage dynamique de l'accueil (guidage.js) et fiches mémo (memos.js) ----------

function guidageEtMemos(t) {
  t.section('U7. Guidage par domaine (guidage.js) et fiches mémo (memos.js)');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const catalogue = {
    reco: [{ id: 'r1', niveau: 1, domaines: ['tri'] }, { id: 'r2', niveau: 1, domaines: ['mono-bt'] }],
    calcul: [{ id: 'c1', niveau: 2, domaines: ['tri'] }, { id: 'c2', niveau: 1, domaines: ['tri'] }, { id: 'c3', niveau: 1, domaines: ['securite'] }],
    panne: [{ id: 'p1', niveau: 2, domaines: ['securite'] }]
  };
  const st = (reco, calcul, panne = {}) => ({ stats: { reco: { elements: reco }, calcul: { elements: calcul }, panne: { elements: panne } } });
  const prochaine = { code: 'R1', href: '#/entrainement/reco?n=1', titre: 'Reconnaissance · niveau I', desc: '…' };
  const e1 = st({ r1: { essais: 3, reussites: 2 }, r2: { essais: 4, reussites: 4 } }, { c1: { essais: 6, reussites: 1 }, c2: { essais: 2, reussites: 2 } });
  const b = G.bilanDomaines(e1, catalogue);
  t.ok(b.tri.essais === 11 && b.tri.reussites === 5 && b['mono-bt'].essais === 4 && b.securite.essais === 0, 'bilan par domaine : réponses cumulées par domaine principal (Triphasé 5/11, Monophasé 4/4)');
  const r1 = G.recommandation(e1, catalogue, prochaine);
  t.ok(r1.type === 'lacune' && r1.titre === 'Taux d\'échec élevé en Triphasé (55 %)' && r1.href === '#/entrainement/calcul?n=2&d=tri',
    `lacune : « ${r1.titre} » → séance ciblée sur le mode et le niveau qui concentrent les erreurs (${r1.href})`);
  const e2 = st({}, { c3: { essais: 2, reussites: 2 } }, { p1: { essais: 5, reussites: 1 } });
  const r2 = G.recommandation(e2, catalogue, prochaine);
  t.ok(r2.type === 'lacune' && r2.domaine === 'securite' && r2.href === '#/entrainement/panne?c=p1', 'lacune portée par un cas de panne : le cas le plus raté est rouvert directement');
  const e3 = st({ r1: { essais: 3, reussites: 0 } }, {});
  t.ok(G.recommandation(e3, catalogue, prochaine).type === 'parcours', `moins de ${G.ESSAIS_MIN} réponses dans un domaine : pas de conclusion hâtive, suite du parcours`);
  const e4 = { ...st({ r1: { essais: 5, reussites: 4 }, r2: { essais: 5, reussites: 4 } }, { c2: { essais: 5, reussites: 4 }, c3: { essais: 5, reussites: 4 } }), profil: 'formation' };
  const deuxSeances = [{ n: 1, t: T0, score: 9, total: 10 }, { n: 1, t: T0 + 25 * HEURE, score: 8, total: 10 }];
  e4.stats.reco.seances = deuxSeances; e4.stats.calcul.seances = deuxSeances;
  const r4 = G.recommandation(e4, catalogue, { code: 'R2', href: '#/entrainement/reco?n=2', titre: '', desc: '' });
  t.ok(r4.type === 'niveau' && r4.titre === 'Fondations acquises — Passe au niveau II' && r4.href === '#/entrainement/reco?n=2', 'niveau I validé en reconnaissance et en calculs (tout vu, 2 séances espacées) : « Fondations acquises — Passe au niveau II »');

  const memos = lire('data/memos.json');
  const contenu = {
    reco: lire('data/reconnaissance.json').map(q => q.id),
    panne: lire('data/pannes.json').map(c => c.id),
    isolement: lire('data/isolement.json').map(x => x.id),
    calcul: [...fs.readFileSync(path.join(RACINE, 'js/calcul.js'), 'utf8').matchAll(/\n {4}id: '([^']+)'/g)].map(m => m[1])
  };
  const sansMemo = Object.entries(contenu).flatMap(([mode, ids]) => ids.filter(id => !memoPour(memos, mode, id)).map(id => `${mode}:${id}`));
  const doublons = Object.entries(contenu).flatMap(([mode, ids]) => ids.filter(id => memos.filter(m => m.cibles?.[mode]?.includes(id)).length > 1));
  const cibles = Object.entries(contenu).every(([mode]) => memos.every(m => (m.cibles?.[mode] ?? []).every(id => contenu[mode].includes(id))));
  t.ok(sansMemo.length === 0 && doublons.length === 0 && cibles, `chaque question, calcul, cas et mesure a sa fiche mémo (${Object.values(contenu).flat().length} éléments, ${memos.length} fiches), aucune cible inconnue` + (sansMemo.length ? ' — sans fiche : ' + sansMemo.join(', ') : ''));
  const mots = m => (m.texte.match(/[\p{L}\d]+/gu) ?? []).length;
  t.ok(memos.every(m => mots(m) <= 100 && m.titre && G && ['tbt-cc', 'mono-bt', 'tri', 'securite', 'hta'].includes(m.domaine)) && new Set(memos.map(m => m.id)).size === memos.length,
    `fiches de 30 secondes : ${Math.max(...memos.map(mots))} mots au plus (plafond 100), domaine valide, ids uniques`);
  const html = markdown('Règle **forte** et `U = R × I`\n\n- un\n- deux\n\n```\nA ── B\n```\n> Jamais <script>alert(1)</script>');
  t.ok(html.includes('<strong>forte</strong>') && html.includes('<code>U = R × I</code>') && html.includes('<ul><li>un</li><li>deux</li></ul>')
    && html.includes('<pre class="memo-schema">A ── B</pre>') && html.includes('memo-regle') && !html.includes('<script>'), 'Markdown des fiches : gras, code, listes, schéma en texte, règle ; HTML échappé');
}

// ---------- Insignes de terrain et séries (badges.js) ----------

function insignesEtSeries(t) {
  t.section('U8. Insignes de terrain et séries de jours (badges.js)');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  t.ok(B.jourLocal(new Date(2026, 0, 5)) === '2026-01-05' && B.ajouterJour(['2026-01-05'], '2026-01-05').length === 1
    && B.ajouterJour(['2026-01-06'], '2026-01-05').join() === '2026-01-05,2026-01-06', 'jour local « AAAA-MM-JJ », sans doublon, trié');
  const j = ['2026-02-26', '2026-02-27', '2026-02-28', '2026-03-01', '2026-03-05'];
  t.ok(B.serieEnCours(j, '2026-03-05') === 1 && B.serieEnCours(j, '2026-03-06') === 1 && B.serieEnCours(j, '2026-03-07') === 0,
    'série en cours : compte encore le lendemain, retombe à 0 après un jour sans entraînement');
  t.ok(B.serieEnCours(j.slice(0, 4), '2026-03-01') === 4 && B.meilleureSerie(j) === 4, 'série à cheval sur la fin février (28 jours) : 4 jours, meilleure série 4');
  t.ok(B.serieEnCours(['2026-03-29', '2026-03-30'], '2026-03-30') === 2, 'passage à l\'heure d\'été : la série ne se casse pas');
  t.ok(B.serieEnCours([], '2026-03-01') === 0 && B.meilleureSerie([]) === 0, 'aucun jour : série 0');

  const cas = lire('data/pannes.json');
  t.ok(B.CAS_EMBRANCHEMENTS.join() === cas.filter(c => c.etapes.some(e => e.branche)).map(c => c.id).join()
    && B.SCENARIOS_ISOLEMENT.join() === lire('data/isolement.json').map(x => x.id).join()
    && B.CAS_CONSIGNATION.every(id => cas.some(c => c.id === id)), 'listes des insignes à jour avec les données (cas à embranchements, mesures d\'isolement, cas de consignation)');
  t.ok(B.BADGES.length >= 14 && new Set(B.BADGES.map(b => b.id)).size === B.BADGES.length
    && B.BADGES.every(b => b.icone.startsWith('<svg') && !/<text/.test(b.icone) && b.nom && b.critere), `${B.BADGES.length} insignes : icône SVG sans texte, nom et critère`);

  const vide = { stats: {}, activite: { jours: [] }, jalons: {}, badges: {} };
  t.ok(B.badgesMerites(vide).length === 0, 'nouvel utilisateur : aucun insigne');
  const el = (n, ok = true) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`c${i}`, { essais: 1, reussites: ok ? 1 : 0 }]));
  const plein = {
    stats: {
      banc: { elements: { 'fu1-fondu': { essais: 2, reussites: 1 } } },
      panne: { elements: { ...el(4, false), 'pompe-thermique-rearme': { essais: 1, reussites: 1 }, 'consignation-contacteur': { essais: 2, reussites: 1 }, 'vat-procedure': { essais: 1, reussites: 1 } } },
      calcul: { meilleurScore: 10, elements: {} }
    },
    activite: { jours: ['2026-03-01', '2026-03-02', '2026-03-03'] },
    jalons: { memosApresErreur: 10, isolementPropre: [...B.SCENARIOS_ISOLEMENT] },
    badges: {}
  };
  const TERRAIN = ['habilite-banc', 'megohmmetre', 'chasseur-pannes', 'rigueur-normative', 'zero-piege', 'regularite', 'consignateur', 'sans-faute'];
  t.ok(TERRAIN.every(id => B.badgesMerites(plein).includes(id)), 'toutes les conditions remplies : les 8 insignes de terrain mérités');
  const presque = structuredClone(plein);
  presque.stats.banc.elements['fu1-fondu'].reussites = 0;
  presque.jalons.memosApresErreur = 9; presque.jalons.isolementPropre.pop();
  presque.stats.panne.elements['pompe-thermique-rearme'] = { essais: 2, reussites: 1 };
  presque.activite.jours = ['2026-03-01', '2026-03-02', '2026-03-04'];
  presque.stats.calcul.meilleurScore = 9;
  t.ok(B.badgesMerites(presque).sort().join() === 'chasseur-pannes,consignateur', 'une condition manquée de peu : insigne refusé (banc avec alerte, 9 fiches, une mesure manquante, embranchement au 2e essai, série coupée, 9/10)');
  t.ok(B.nouveauxBadges({ ...plein, badges: { 'habilite-banc': 1 } }).length === B.badgesMerites(plein).length - 1 && !B.nouveauxBadges({ ...plein, badges: { 'habilite-banc': 1 } }).includes('habilite-banc'), 'insigne déjà enregistré : pas décerné une seconde fois');
  const prog = B.badge('chasseur-pannes').progression(presque);
  t.ok(prog.valeur === 5 && prog.cible === 5 && B.badge('megohmmetre').progression(presque).valeur === B.SCENARIOS_ISOLEMENT.length - 1, `progression affichable : 5/5 cas, ${B.SCENARIOS_ISOLEMENT.length - 1}/${B.SCENARIOS_ISOLEMENT.length} mesures`);

  const abime = controler({ version: 1, activite: { jours: ['hier'] }, jalons: { memosApresErreur: -1 }, badges: { 'habilite-banc': 'jamais' } });
  t.ok(abime.anomalies.some(a => a.startsWith('activite')) && abime.anomalies.some(a => a.startsWith('jalons')) && abime.anomalies.some(a => a.includes('badges'))
    && abime.etat.activite.jours.length === 0 && Object.keys(abime.etat.badges).length === 0, 'sauvegarde : jours, jalons ou insignes abîmés refusés, valeurs par défaut au démarrage');
}

// ---------- Corrections de l'audit 360° (C1, C2) ----------

function correctionsAudit360(t) {
  t.section('U9. Audit 360° : aiguillage sur les 10 dernières réponses (C1), dates de série (C2)');
  // C1 — un progrès efface la lacune
  let el;
  for (let i = 0; i < 10; i++) el = L.appliquerResultat(el, false, 1);
  for (let i = 0; i < 10; i++) el = L.appliquerResultat(el, true, 1);
  t.ok(el.essais === 20 && el.reussites === 10 && el.recents === '1111111111', 'historique : 20 réponses comptées, seules les 10 dernières gardées (« 1111111111 »)');
  const cat = { reco: [{ id: 'a', niveau: 1, domaines: ['tri'] }], calcul: [], panne: [] };
  const prochaine = { code: 'R1', href: '#/entrainement/reco?n=1', titre: 'Suite du parcours', desc: '' };
  const progres = { stats: { reco: { elements: { a: el } } } };
  t.ok(G.recommandation(progres, cat, prochaine).type === 'parcours', '10 erreurs puis 10 réussites : plus de « taux d\'échec élevé », retour au parcours');
  let rechute = el;
  for (let i = 0; i < 7; i++) rechute = L.appliquerResultat(rechute, false, 1);
  const r = G.recommandation({ stats: { reco: { elements: { a: rechute } } } }, cat, prochaine);
  t.ok(r.type === 'lacune' && r.titre.includes('(70 %)'), `7 erreurs dans les 10 dernières réponses : « ${r.titre} »`);
  const ancien = G.recentes({ essais: 40, reussites: 10 });
  t.ok(ancien.essais === 10 && ancien.reussites === 3, 'ancienne sauvegarde sans historique récent : ramenée à 10 réponses, même proportion');
  t.ok(controler({ version: 1, stats: { reco: { elements: { a: { essais: 3, reussites: 1, recents: '101' } } } } }).anomalies.length === 0
    && controler({ version: 1, stats: { reco: { elements: { a: { essais: 2, reussites: 1, recents: '101' } } } } }).anomalies.length > 0
    && controler({ version: 1, stats: { reco: { elements: { a: { essais: 3, reussites: 1, recents: '1<b' } } } } }).anomalies.length > 0,
    'sauvegarde : historique récent contrôlé (« 0 » / « 1 », jamais plus long que le nombre d\'essais)');

  // C2 — dates impossibles ou futures
  t.ok(B.dateValide('2028-02-29') && !B.dateValide('2026-02-29') && !B.dateValide('2026-13-45') && !B.dateValide('2026-04-31') && !B.dateValide('26-01-01') && !B.dateValide(20260101),
    'dates : 29 février bissextile acceptée ; mois 13, 30/31 inexistants, format erroné refusés');
  t.ok(B.serieEnCours(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'], '2026-11-02') === 2 && B.meilleureSerie(['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'], '2026-11-02') === 2,
    'horloge avancée puis remise à l\'heure : les jours futurs ne comptent pas dans la série');
  t.ok(B.serieEnCours(['2026-13-45', '2026-11-02'], '2026-11-02') === 1 && B.ajouterJour(['2026-13-45'], '2026-11-02').join() === '2026-11-02' && B.ajouterJour([], 'n\'importe quoi').length === 0,
    'une date impossible ne compte jamais comme jour d\'entraînement');
  const imp = controler({ version: 1, activite: { jours: ['2026-10-31', '2026-13-45'] } });
  const fut = controler({ version: 1, activite: { jours: ['2026-10-31', '2999-01-01'] } });
  t.ok(imp.anomalies.some(a => a.startsWith('activite')) && fut.anomalies.length === 0 && fut.etat.activite.jours.join() === '2026-10-31',
    'sauvegarde : date impossible refusée (fichier abîmé) ; date future ignorée sans bloquer l\'import');
}

// ---------- Mégohmmètre : lecture à 1 minute, DAR et indice de polarisation ----------

async function mesureIsolementDansLeTemps(t) {
  t.section('U10. Mégohmmètre : lecture à 1 minute, DAR et indice de polarisation (isolement.js)');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const I = await import('../js/isolement.js');
  const iso = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/isolement.json'), 'utf8'));
  const s = iso.find(x => x.id === 'iso-moteur-vernis');
  const essai = (sc, duree, extra = {}) => I.lecture(sc, { consigne: true, debranche: true, tension: 500, a: sc.points[0], b: 'PE', duree, ...extra });
  const r60 = essai(s, 60), r15 = essai(s, 15), r600 = essai(s, 600);
  t.ok(r60.valeur === 80 && !r60.methode && !r60.ip && I.lecture(s, { consigne: true, tension: 500, a: 'U1', b: 'PE' }).valeur === 80,
    'lecture à 1 minute par défaut : 80 MΩ, sans erreur de méthode');
  t.ok(r15.valeur === 68.8 && r15.methode === 'Lecture prise avant 1 minute' && r15.note.includes('on lit à 1 minute'),
    'lecture à 15 s sur un enroulement : 68,8 MΩ, valeur sous-estimée, erreur de méthode');
  t.ok(r600.ip && r600.ip.r30 === 73.6 && r600.ip.r60 === 80 && r600.ip.r600 === 104 && r600.ip.dar === 1.09 && r600.ip.ip === 1.3 && r600.valeur === 104,
    `essai de 10 minutes : R30 s 73,6 · R1 min 80 · R10 min 104 MΩ → DAR ${r600.ip?.dar}, IP ${r600.ip?.ip}`);
  t.ok(/DAR = 1,09 \(douteux\)/.test(r600.note) && /IP = 1,30 \(douteux/.test(r600.note) && r600.note.includes('au-dessus du seuil'),
    'note : DAR et IP calculés et interprétés, la valeur à 1 minute comparée au seuil');
  const h = essai(iso.find(x => x.id === 'iso-alternateur-humide'), 600);
  t.ok(h.ip.dar === 1.02 && h.ip.ip === 1.04, `alternateur humide : DAR ${h.ip.dar}, IP ${h.ip.ip} (le courant de fuite domine)`);
  t.ok(['dangereux', 'douteux', 'bon', 'tres-bon'].join() === [0.8, 1.5, 2.5, 4.5].map(v => I.interpreterIP(v).niveau).join()
    && I.interpreterIP(2).niveau === 'bon' && I.interpreterIP(1).niveau === 'douteux'
    && ['dangereux', 'douteux', 'bon', 'tres-bon'].join() === [0.9, 1.1, 1.4, 1.7].map(v => I.interpreterDAR(v).niveau).join(),
    'interprétation : IP < 1 dangereux, 1 à 2 douteux, 2 à 4 bon, ≥ 4 très bon ; DAR < 1, < 1,25, < 1,6, au-delà');
  const cable = iso.find(x => x.id === 'iso-cable-vieillissant');
  t.ok(!essai(cable, 600).ip && essai(cable, 600).note.includes('l\'IP n\'apporte rien') && !essai(cable, 15).methode,
    'câble sans enroulement : pas d\'IP calculé, lecture stable dès 15 s');
  t.ok(essai(iso.find(x => x.id === 'iso-alternateur-humide'), 600, { debranche: false }).degat?.includes('régulateur'),
    'régulateur (AVR) resté raccordé : matériel endommagé, même pendant un essai de 10 minutes');
  t.ok(iso.filter(x => x.ipRequis).every(x => x.absorption && x.verdicts.some(v => v.bon && /IP/.test(v.texte + v.explication))),
    'scénarios à IP exigé : absorption décrite, la bonne conclusion repose sur l\'IP');
}

// ---------- Répétition espacée : les erreurs reviennent dans les séances ordinaires ----------

function rappelsDansLesSeances(t) {
  t.section('U11. Rappels d\'erreurs glissés dans les séances ordinaires (leitner.js)');
  const J = 86_400_000, maintenant = Date.UTC(2026, 10, 3, 12);
  let el = L.appliquerResultat(undefined, false, maintenant - 3 * J);          // raté il y a 3 jours
  const etat = { stats: { reco: { elements: {
    ancien: el,
    hier: L.appliquerResultat(undefined, false, maintenant - 1 * J),            // raté hier : trop frais
    boite2: L.appliquerResultat(L.appliquerResultat(undefined, false, maintenant - 2 * J), true, maintenant - 1 * J),   // revu hier : dû aujourd'hui, mais trop frais
    boite3: { essais: 3, reussites: 2, boite: 3, revoir: maintenant - 1 * J },   // revu il y a 4 jours, échéance passée
    tresAncien: L.appliquerResultat(undefined, false, maintenant - 9 * J),
    autre: L.appliquerResultat(undefined, false, maintenant - 5 * J),
    acquis: { essais: 4, reussites: 4 }
  } } } };
  const ids = L.rappelsPourSeance(etat, 'reco', { maintenant, max: 10 });
  t.ok(ids.join() === 'tresAncien,autre,ancien,boite3', `éléments rappelés : ${ids.join(', ')} (erreurs d'au moins ${L.DELAI_RAPPEL_JOURS} jours, les plus en retard d'abord)`);
  t.ok(!ids.includes('hier') && !ids.includes('boite2') && !ids.includes('acquis'), 'erreur d\'hier, élément revu hier, élément jamais raté : pas de rappel');
  t.ok(L.rappelsPourSeance(etat, 'reco', { maintenant }).length === L.RAPPELS_MAX && L.rappelsPourSeance(etat, 'reco', { maintenant, admis: id => id === 'autre' }).join() === 'autre'
    && L.rappelsPourSeance(etat, 'calcul', { maintenant }).length === 0, `au plus ${L.RAPPELS_MAX} rappels par séance ; filtre de la séance (niveau, domaine) respecté ; mode respecté`);
  const base = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  const serie = L.intercaler(base, ['R1', 'R2', 'R3'], 10);
  t.ok(serie.length === 10 && serie.indexOf('R1') === 2 && serie.indexOf('R2') === 5 && serie.indexOf('R3') === 7 && serie.slice(0, 2).join() === 'a,b',
    `rappels répartis dans la séance (places ${['R1', 'R2', 'R3'].map(r => serie.indexOf(r) + 1).join(', ')}), jamais en premier`);
  t.ok(L.intercaler(['a', 'b'], ['R1', 'R2', 'R3'], 10).join() === 'a,R1,R2,R3,b' && L.intercaler(base, [], 10).join() === base.join() && L.intercaler(['a'], [], 10).join() === 'a',
    'peu de questions au niveau : la séance raccourcit sans perdre de rappel ; sans rappel, séance inchangée');
  const apres = L.appliquerResultat(etat.stats.reco.elements.ancien, true, maintenant);
  t.ok(apres.boite === 2 && apres.revoir === maintenant + J && L.rappelsPourSeance({ stats: { reco: { elements: { x: apres } } } }, 'reco', { maintenant: maintenant + 2 * J }).join() === 'x',
    'rappel réussi : boîte 2, puis de retour dans une séance 2 jours plus tard');
}

// ---------- Bilan · examen blanc ----------

async function examenBlanc(t) {
  t.section('U12. Bilan · examen blanc : composition, note, bilan par compétence (examen.js)');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const E = await import('../js/examen.js');
  const { GENERATEURS } = await import('../js/calcul.js');
  const questions = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
  const domaines = ['tbt-cc', 'mono-bt', 'tri', 'securite', 'hta'];
  let ok = true, mixte = true;
  for (let i = 0; i < 60; i++) {
    const l = E.composerExamen(questions, GENERATEURS);
    const cles = new Set(l.map(e => `${e.mode}:${e.id}`));
    ok &&= l.length === E.TAILLE_EXAMEN && cles.size === l.length && domaines.every(d => l.filter(e => e.domaine === d).length === 3);
    mixte &&= domaines.every(d => new Set(l.filter(e => e.domaine === d).map(e => e.mode)).size === 2);
  }
  t.ok(ok, `60 tirages : ${E.TAILLE_EXAMEN} éléments distincts, 3 par domaine`);
  t.ok(mixte, 'dans chaque domaine : questions et calculs mêlés');
  const peu = E.composerExamen(questions.filter(q => q.domaines[0] === 'tri'), GENERATEURS.filter(g => g.domaines[0] === 'tri'));
  t.ok(peu.length === 15 && peu.every(e => e.domaine === 'tri'), 'un domaine seul disponible : la série est complétée à 15 avec lui');

  const rep = (domaine, mode, niveau, juste, repondu = true) => ({ domaine, mode, niveau, juste, repondu });
  const reponses = [
    ...['tbt-cc', 'mono-bt', 'tri'].flatMap(d => [rep(d, 'reco', 1, true), rep(d, 'calcul', 2, true), rep(d, 'reco', 3, true)]),
    rep('securite', 'reco', 1, true), rep('securite', 'calcul', 2, false), rep('securite', 'reco', 3, false, false),
    rep('hta', 'reco', 1, false), rep('hta', 'calcul', 2, false), rep('hta', 'reco', 3, false)
  ];
  const b = E.bilanExamen(reponses);
  t.ok(b.score === 10 && b.total === 15 && b.sur20 === 13.5 && b.sansReponse === 1 && b.mention === 'Solide, à consolider',
    `10/15 : ${b.sur20}/20, « ${b.mention} », 1 sans réponse`);
  t.ok(b.parDomaine.tri.verdict === 'acquis' && b.parDomaine.securite.verdict === 'a-consolider' && b.parDomaine.hta.verdict === 'a-retravailler'
    && b.parType.reco.total === 9 && b.nonTraitees === 1 && b.parType.calcul.justes === 3 && b.parNiveau[3].justes === 3,
    'bilan par compétence : domaine acquis (3/3), à consolider (1/3), à retravailler (0/3) ; par type et par niveau');
  t.ok(E.bilanExamen(reponses.map(r => ({ ...r, juste: true }))).mention === 'Très solide' && E.bilanExamen(reponses.slice(0, 8).concat(reponses.slice(9).map(r => ({ ...r, juste: false })))).mention === 'À retravailler',
    'mentions d\'un examen d\'entraînement (pas du diplôme) : ≥ 80 % « Très solide », < 60 % « À retravailler »');
  t.ok(E.minutes(905) === '15:05' && E.minutes(59) === '00:59' && E.DUREE_EXAMEN === 900, 'chronomètre : 15 minutes, affichage mm:ss');
  t.ok(controler({ version: 1, stats: { examen: { sessions: 2, meilleurScore: 12, derniereSession: 1, elements: {} } } }).anomalies.length === 0,
    'sauvegarde : statistiques de l\'examen blanc acceptées à l\'import');
}

// ---------- Banc : guide « Première intervention » ----------

async function guideDuBanc(t) {
  t.section('U13. Guide du banc « Première intervention » (tutoriel-banc.js)');
  const T = await import('../js/tutoriel-banc.js');
  const banc = JSON.parse(fs.readFileSync(path.join(RACINE, `data/banc-${T.CIRCUIT_TUTO}.json`), 'utf8'));
  const panne = banc.pannes.find(p => p.id === T.PANNE_TUTO);
  const noeuds = new Set(banc.noeuds.map(n => n.id));
  t.ok(panne && T.GESTES.every(g => !g.mesure || g.mesure.slice(1).every(n => noeuds.has(n))) && T.GESTES.filter(g => g.piece).every(g => banc.composants.some(c => c.id === g.piece)),
    `cas de démonstration « ${T.PANNE_TUTO} » : points de mesure et pièce du guide présents dans le circuit`);
  t.ok([1, 2, 3, 4].every(n => T.GESTES.some(g => g.etape === n)) && T.GESTES.every((g, i) => !i || g.etape >= T.GESTES[i - 1].etape) && T.TITRES.length === T.NB_ETAPES,
    `4 étapes dans l'ordre (${T.TITRES.join(' → ')}), ${T.GESTES.length} gestes`);
  const cles = panne.pistes.filter(x => x.mesure).map(x => x.mesure.join());
  t.ok(T.GESTES.filter(g => g.mesure).every(g => cles.includes(g.mesure.join())) && T.GESTES.some(g => g.mesure?.[0] === 'loz'),
    'chaque mesure du guide fait partie de la démarche de référence de la panne, dont la mesure en LoZ');
  t.ok(T.GESTES.every(g => g.texte.split(/\s+/).length <= 40), `fiches courtes : ${Math.max(...T.GESTES.map(g => g.texte.split(/\s+/).length))} mots au plus (40)`);

  const e = { tuto: { lu: false }, faits: new Set(), consigne: false, resolu: false, mesure: { fonction: 'hz', rouge: 'c0', noir: 'n0' } };
  t.ok(T.gesteCourant(e) === 0 && T.cible(e).selecteur === '.bloc-symptome', 'au départ : étape 1, le symptôme en surbrillance');
  e.tuto.lu = true;
  t.ok(T.GESTES[T.gesteCourant(e)].etape === 2 && T.cible(e).selecteur === '.pointe.rouge', 'bon lu : étape 2, pointe rouge à poser');
  e.mesure.rouge = 'x1';
  t.ok(T.cible(e).selecteur === '#mesurer', 'pointes en place : « Mesurer »');
  e.faits.add('m:hz:x1:n0'); e.faits.add('m:hz:n0:s11');
  t.ok(T.GESTES[T.gesteCourant(e)].etape === 3 && T.cible(e).selecteur === '[data-fonction="loz"]', 'mesure dans un sens ou dans l\'autre comptée ; étape 3 : choisir LoZ');
  e.consigne = true;
  t.ok(T.cible(e).selecteur === '[data-action="consigner"]' && /déconsigne/.test(T.cible(e).remarque), 'écart rattrapé : départ consigné alors qu\'il faut une tension → déconsigner d\'abord');
  e.consigne = false; e.faits.add('m:loz:s11:n0');
  t.ok(T.GESTES[T.gesteCourant(e)].prediction && T.cible(e).selecteur === '.tuto-choix', 'LoZ fait : étape 4, d\'abord la question « Où est le défaut ? »');
  const faux = T.predire(e, 0);
  t.ok(!faux.juste && /230 V/.test(faux.retour) && T.GESTES[T.gesteCourant(e)].prediction, 'mauvaise prédiction : explication, la question reste posée');
  t.ok(T.predire(e, 1).juste && e.tuto.essaisPrediction === 2 && !e.tuto.retour, 'bonne prédiction (le câble) : on passe à la suite');
  t.ok(T.GESTES[T.gesteCourant(e)].etape === 4 && T.cible(e).onglet === 'actions', 'puis onglet Actions pour consigner');
  e.faits.add('consigne'); e.consigne = false;
  t.ok(T.cible(e).selecteur === '[data-action="consigner"]' && /consigne d'abord/.test(T.cible(e).remarque), 'Ω demandé départ non consigné : le guide fait consigner');
  e.consigne = true; e.mesure = { fonction: 'ohm', rouge: 'x1', noir: 's11' };
  t.ok(T.cible(e).selecteur === '#mesurer', 'Ω, consigné, pointes posées : « Mesurer »');
  e.faits.add('m:ohm:x1:s11'); e.faits.add('r:cable'); e.faits.add('deconsigne-apres');
  t.ok(T.GESTES[T.gesteCourant(e)].action === 'essai', 'pièce remplacée, départ rendu : reste l\'essai');
  e.resolu = true;
  t.ok(T.gesteCourant(e) === T.GESTES.length && T.cible(e) === null, 'essai réussi : guide terminé');
  t.ok(controler({ version: 1, preferences: { tutoBanc: true, consoleBanc: true } }).anomalies.length === 0 && controler({ version: 1, preferences: { tutoBanc: 'oui' } }).anomalies.length > 0,
    'sauvegarde : guide fait et appareil ouvert gardés (vrai / faux), autre valeur refusée');
}

// ---------- Ouverture aux grands débutants (audit débutant, R1 à R4) ----------

async function ouvertureAuxDebutants(t) {
  t.section('U14. Débutants : lexique, niveau socle, examen calibré');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const X = await import('../js/lexique.js');
  const mots = d => d.split(/\s+/).filter(Boolean).length;
  t.ok(X.LEXIQUE.length >= 30 && X.LEXIQUE.every(e => mots(e.def) <= 20) && new Set(X.LEXIQUE.map(e => e.id)).size === X.LEXIQUE.length,
    `lexique : ${X.LEXIQUE.length} termes, définitions de ${Math.max(...X.LEXIQUE.map(e => mots(e.def)))} mots au plus (20)`);
  {
    // Parcours d'avocat-debutant (V1, étape 9) : aucun texte ne laisse croire qu'après la VAT « on peut toucher ».
    const def = id => X.terme(id).def;
    const { BLOCS } = await import('../js/blocs.js');
    const memo = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/memos.json'), 'utf8'));
    const bases = (Array.isArray(memo) ? memo : memo.memos).find(m => m.id === 'bases-electricite').texte;
    const ok = /habilité/.test(def('vat')) && /bipolaire/.test(def('vat')) && /[Jj]amais multimètre ni testeur/.test(def('vat')) && /consignation/.test(def('neutre')) && !/sans VAT/.test(def('neutre'))
      && /habilité/.test(def('consignation')) && /identifier/.test(def('consignation')) && !/Personne ne peut/.test(def('consignation')) && /pro habilité/.test(BLOCS.find(b => b.id === 'bases').desc) && /absence de tension/.test(BLOCS.find(b => b.id === 'bases').desc)
      && /séparer/.test(BLOCS.find(b => b.id === 'bases').desc) && !/VAT autorise/.test(bases) && /seulement un habilité/.test(bases) && /jamais au multimètre/.test(bases) && /en série, jamais sur une prise/.test(bases)
      && !fs.readdirSync(path.join(RACINE, 'data')).filter(f => f.endsWith('.json')).some(f => /autorise à toucher/.test(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8')));
    t.ok(ok, 'VAT, neutre, consignation (lexique), bloc « Bases » de l\'accueil et fiche « bases-electricite » : geste d\'habilité, séparer (pas seulement couper) et identifier, VAT au détecteur bipolaire (jamais multimètre ni testeur), ampèremètre jamais sur une prise, plus aucun contenu où la VAT « autorise à toucher »');
  }
  t.ok(['LoZ', 'VAT', 'TBT', 'HTA', 'consignation', 'contacteur', 'relais thermique', 'sélectivité'].every(m => X.termePour(m)),
    'les termes demandés sont définis : LoZ, VAT, TBT, HTA, consignation, contacteur, relais thermique, sélectivité');
  t.ok(X.trouver('la basse tension').id === 'bt' && X.trouver('commande TBT 24 V').id === 'tbt' && X.termePour('consigner') === 'consignation' && X.termePour('Consigné') === 'consignation',
    'recherche : le terme le plus long l\'emporte (« basse tension » avant « tension »), formes conjuguées reconnues');
  t.ok(!X.trouver('selon la NF C 15-100') && !X.trouver('NF EN 61243-3') && X.trouver('contact NF').id === 'nf' && !X.trouver('SÉCURITÉ') && !X.trouver('PEN'),
    'pas de faux repérage : « NF C 15-100 » n\'est pas un contact NF, « PEN » n\'est pas « PE »');
  t.ok(X.trouver('LoZ, puis VAT', new Set(['loz'])).id === 'vat', 'un terme déjà rendu touchable sur l\'écran n\'est pas repris');
  const audit = (await auditer()).lignes.find(l => l.id === 'couverture-niveau-I');
  t.ok(audit && audit.controles > 100 && !audit.anomalies.length, `audit : ${audit?.controles} occurrences de termes techniques au niveau I, toutes définies`);

  // Niveau socle
  const reco = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
  const { GENERATEURS } = await import('../js/calcul.js');
  const niv = id => reco.find(q => q.id === id)?.niveau ?? GENERATEURS.find(g => g.id === id)?.niveau;
  t.ok(['reco-cat-marquage', 'reco-habilitation-b1v', 'energie-condensateur', 'rapport-transfo', 'tensions-industrie'].every(id => niv(id) === 2),
    'notions expertes passées au niveau II : CAT III, habilitation B1V, décharge de condensateurs, 20,4 kV, réseau 690 V');
  const tr = GENERATEURS.find(g => g.id === 'tensions-reseau'), ti = GENERATEURS.find(g => g.id === 'tensions-industrie');
  const enonces = Array.from({ length: 200 }, () => tr.creer().enonce).join(' ');
  t.ok(tr.niveau === 1 && !/690|133/.test(enonces) && Array.from({ length: 100 }, () => ti.creer().donnees.U).includes(690), 'niveau I : réseau 400 V seulement ; le 690 V est au niveau II');
  const decouverte = reco.filter(q => q.niveau === 1 && q.id.startsWith('reco-decouverte-'));
  t.ok(decouverte.length >= 5 && ['tension', 'courant', 'phase', 'terre', 'multimetre'].every(x => decouverte.some(q => q.id.endsWith(x))) && GENERATEURS.find(g => g.id === 'kilovolts')?.niveau === 1,
    `niveau I enrichi : ${decouverte.length} questions de découverte (tension, courant, phase, terre, multimètre) et un calcul volts / kilovolts`);

  // Examen calibré
  const E = await import('../js/examen.js');
  t.ok(isDeepStrictEqual(E.compositionExamen({ profil: 'debutant' }).quotas, { 1: 10, 2: 5 }) && E.compositionExamen({ profil: 'confirme' }).niveau === 2
    && E.compositionExamen({ acquisAncienneRegle: { reco: [1], calcul: [1] } }).niveau === 1 && E.compositionExamen({}, { complet: true }).quotas[3] === 5
    && E.compositionExamen({ stats: { reco: { niveaux: { 1: 9 } }, calcul: { niveaux: { 1: 8 } } } }).niveau === 0,
    'composition : débutant 10 de niveau I et 5 de niveau II ; niveau I validé → un cran au-dessus (un seul 9/10 ne suffit plus) ; confirmé ≥ II ; examen complet au choix');
  let ok = true;
  for (let i = 0; i < 60; i++) {
    const l = E.composerExamen(reco, GENERATEURS, { quotas: E.QUOTAS[0] });
    ok &&= l.length === 15 && !l.some(e => e.niveau === 3) && l.filter(e => e.niveau === 1).length === 10
      && ['tbt-cc', 'mono-bt', 'tri', 'securite', 'hta'].every(d => l.filter(e => e.domaine === d).length === 3);
  }
  t.ok(ok, 'débutant, 60 examens : aucun niveau III, 10 de niveau I, 3 par domaine');
}

// ---------- Couleurs en toutes lettres, rappel de sauvegarde, schéma interactif, contenu bâtiment ----------

async function accessibiliteEtTerrain(t) {
  t.section('U15. Daltonisme, rappel de sauvegarde, points du schéma, contenu IRVE / PV / vérifications');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const K = await import('../js/couleurs.js');
  const leg = K.legendeCouleurs('img/reco/mat-conducteurs.svg');
  t.ok(['Fil du haut : <strong>Marron (BN)', 'Fil du milieu : <strong>Bleu clair (BU)', 'Fil du bas : <strong>Vert-jaune (GNYE)'].every(x => leg.includes(x)) && K.legendeCouleurs('img/reco/sym-fusible.svg') === '',
    'câble : « Marron (BN) », « Bleu clair (BU) », « Vert-jaune (GNYE) » écrits sous l\'image ; rien sous un symbole en noir et blanc');
  t.ok(K.legendeCouleurs('img/reco/mat-capteur.svg').includes('Noir (BK)') && K.legendeCouleurs('img/reco/mat-arret-urgence.svg').includes('Rouge (RD)'),
    'capteur 3 fils (BN, BU, BK) et arrêt d\'urgence (rouge sur jaune) légendés aussi');

  const R = await import('../js/rappel-sauvegarde.js');
  const J = 86_400_000, now = Date.UTC(2026, 10, 4, 12);
  const jour = d => new Date(now - d * J).toISOString().slice(0, 10);
  const progres = { xp: 120, stats: { reco: { sessions: 2 } } };
  t.ok(!R.rappelDu({}, now) && !R.rappelDu({ activite: { jours: [jour(90)] } }, now), 'aucune progression : pas de rappel');
  t.ok(R.rappelDu({ ...progres, activite: { jours: [jour(40)] } }, now) && !R.rappelDu({ ...progres, activite: { jours: [jour(10)] } }, now),
    'progression commencée il y a 40 jours, jamais exportée : rappel ; il y a 10 jours : pas encore');
  t.ok(!R.rappelDu({ ...progres, activite: { jours: [jour(90)] }, derniereSauvegarde: now - 10 * J }, now)
    && R.rappelDu({ ...progres, activite: { jours: [jour(90)] }, derniereSauvegarde: now - 45 * J }, now)
    && !R.rappelDu({ ...progres, activite: { jours: [jour(90)] }, derniereSauvegarde: now - 45 * J, preferences: { rappelSauvegarde: now - 3 * J } }, now),
    'export de moins d\'un mois : rien ; de plus d\'un mois : rappel, sauf si le rappel a été montré récemment (une fois par mois)');
  t.ok(controler({ version: 1, preferences: { rappelSauvegarde: now } }).anomalies.length === 0 && controler({ version: 1, preferences: { rappelSauvegarde: 'hier' } }).anomalies.length > 0,
    'sauvegarde : date du dernier rappel contrôlée');

  for (const f of ['depart-moteur', 'eclairage', 'etoile-triangle']) {
    const b = JSON.parse(fs.readFileSync(path.join(RACINE, `data/banc-${f}.json`), 'utf8'));
    const [w, h] = b.schemaTaille;
    const svg = fs.readFileSync(path.join(RACINE, b.schema), 'utf8');
    const libres = b.noeuds.filter(n => !n.interne).map(n => n.id);
    const pts = Object.entries(b.schemaPoints);
    t.ok(svg.includes(`viewBox="0 0 ${w} ${h}"`) && pts.every(([id, [x, y]]) => libres.includes(id) && x > 0 && x < w && y > 0 && y < h) && pts.length >= libres.length - 1,
      `schéma ${f} : ${pts.length} points touchables sur ${libres.length}, dans le cadre du dessin, sur des nœuds réels`);
  }

  const reco = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
  const cas = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/pannes.json'), 'utf8'));
  const memos = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/memos.json'), 'utf8'));
  const { GENERATEURS } = await import('../js/calcul.js');
  const ids = ['reco-irve-qualification', 'reco-irve-ddr', 'reco-pv-continu', 'reco-driver-led', 'reco-variateur-ddr'];
  t.ok(ids.every(id => reco.some(q => q.id === id)) && ['continuite-pe', 'test-ddr', 'terre-mesuree'].every(id => GENERATEURS.some(g => g.id === id))
    && ['verif-continuite-pe', 'verif-differentiel'].every(id => cas.some(c => c.id === id)),
    'contenu : IRVE, photovoltaïque, driver LED, variateur ; calculs continuité PE, test différentiel, terre ; 2 cas de vérification');
  const couvert = (mode, id) => memos.some(m => m.cibles?.[mode]?.includes(id));
  t.ok(ids.every(id => couvert('reco', id)) && ['continuite-pe', 'test-ddr', 'terre-mesuree'].every(id => couvert('calcul', id)) && ['verif-continuite-pe', 'verif-differentiel'].every(id => couvert('panne', id)),
    'chaque nouvel élément a sa fiche mémo (« Bornes de recharge et photovoltaïque », « Vérifier une installation »…)');
  const X = await import('../js/lexique.js');
  t.ok(X.termePour('IRVE') === 'irve' && X.termePour('photovoltaïque') === 'pv' && X.termePour('onduleur') === 'onduleur', 'lexique : IRVE, photovoltaïque et onduleur définis');
  {
    // V1 présentable · 2 : l'erreur de sécurité et les mots de la logique câblée de l'industrie, trouvés dans leur phrase.
    const attendus = [['Erreur de sécurité', 'erreur-securite'], ['2 erreurs de sécurité à corriger', 'erreur-securite'],
      ['Passer du couplage étoile au triangle', 'couplage'], ['Démarrage étoile-triangle', 'couplage'], ['un moteur couplé en triangle', 'couplage'],
      ['Compare avec l\'enroulement V1-V2', 'enroulement'], ['un bobinage humide', 'enroulement'], ['C\'est l\'auto-maintien.', 'auto-maintien'],
      ['les interverrouillages', 'verrouillage'], ['un NO temporisé au travail', 'temporisation'], ['une temporisation à la retombée', 'temporisation'],
      ['Le contacteur colle quand on appuie', 'coller'], ['KM1 colle tant qu\'on appuie', 'coller'], ['son contact NF 55-56 s\'ouvre (KM2 retombe)', 'coller'], ['les bobines retombent', 'coller'], ['le contacteur KM10', 'reperes'], ['Au contact NF de KM2', 'reperes'], ['le relais KA1', 'reperes']];
    // Comme l'écran (annoter) : les termes l'un après l'autre dans le même texte, sans exclusion, le mot d'avant restant lisible.
    const termesDe = texte => { const vus = new Set(); let r, depuis = 0; while ((r = X.trouver(texte, vus, depuis))) { vus.add(r.id); depuis = r.fin; } return vus; };
    const faux = attendus.filter(([texte, id]) => !termesDe(texte).has(id)).map(([texte]) => texte);
    // La recherche part de `depuis` : rien n'est repris à l'intérieur d'un terme déjà posé (« tension » dans « basse tension »).
    t.ok(X.trouver('la basse tension', new Set(['bt']), 16) === null && X.trouver('NO puis NO', new Set(), 3)?.debut === 8 && !termesDe('la basse tension').has('tension'),
      'lexique : la recherche reprend après le terme posé, sans rien prendre à l\'intérieur');
    t.ok(faux.length === 0, `lexique : erreur de sécurité, couplage, enroulement, auto-maintien, verrouillage, temporisation, coller / retomber et repères reconnus dans leur phrase${faux.length ? ` (manquent : ${faux.join(' | ')})` : ''}`);
    // Faux amis (relecture technique) : un module, un pouvoir de coupure, des tensions et une puissance réactive de calcul, un câble,
    // une sortie d'automate, la tension fantôme, un transformateur (point étoile, primaire, secondaire), des contacts soudés, un défaut qui revient, un disjoncteur, un fusible.
    const nouveaux = ['erreur-securite', 'couplage', 'enroulement', 'auto-maintien', 'verrouillage', 'temporisation', 'coller', 'reperes'];
    const anciens = new Set(X.LEXIQUE.map(e => e.id).filter(id => !nouveaux.includes(id)));
    const intrus = ['S01', 'H01', '6 kA', 'U0', 'U2 = U1 × U2n / U1n', 'Q1 = P × tan φ1', 'le câble -W1', 'la sortie Q2', 'S1 et S2', 'couplage capacitif',
      'point étoile', 'D = primaire en triangle', 'un secondaire en étoile', 'primaire HTA en triangle', 'reste collé', 'tout colle en même temps', 'le moteur peut retomber en défaut franc', 'temporisation court retard', 'Fusible temporisé (aM)']
      .filter(texte => X.trouver(texte, anciens) !== null);
    t.ok(intrus.length === 0, `lexique : aucun faux ami pris pour un terme de la logique câblée${intrus.length ? ` (pris à tort : ${intrus.join(' | ')})` : ''}`);
  }
  const ddr = GENERATEURS.find(g => g.id === 'test-ddr');
  let ok = true;
  for (let i = 0; i < 200; i++) { const e = ddr.creer(); ok &&= e.reponse >= 50 && e.reponse <= 100; }
  t.ok(ok, 'test différentiel : les seuils tirés restent entre 50 et 100 % de IΔn (différentiel conforme)');
}

// ---------- Audit reproductible ----------

async function auditReproductible(t) {
  t.section('U16. Audit reproductible : mêmes tirages, même rapport');
  const hasard = Math.random;
  const [a, b] = [await auditer(), await auditer()];
  const empreinte = r => JSON.stringify(r.lignes.map(l => [l.famille, l.id, l.controles, l.anomalies]));
  t.ok(a.controles === b.controles && empreinte(a) === empreinte(b), `deux audits de suite : ${a.controles} contrôles, détail identique ligne à ligne`);
  t.ok(Math.random === hasard && Math.random() !== Math.random(), 'après l\'audit, le hasard normal est rétabli pour le reste de l\'app');
}

// ---------- Le socle des 4 piliers ----------

async function socleDesPiliers(t) {
  t.section('U17. Le socle : 4 piliers et mini-quiz (socle.js)');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const S = await import('../js/socle.js');
  t.ok(S.PILIERS.map(p => p.id).join() === 'tension,courant,resistance,conducteurs' && S.PILIERS.every(p => p.texte.split(/\s+/).length <= 50 && p.retenir && p.unite && p.image),
    'les 4 piliers dans l\'ordre (tension, courant, résistance, phase / neutre / terre), chacun avec son unité, son image et « À retenir » ; 50 mots au plus');
  t.ok(S.courant(230, 100) === 2.3 && S.courant(12, 4) === 3, 'loi d\'Ohm de la manipulation : I = U / R (230 V / 100 Ω = 2,3 A)');
  t.ok(S.QUIZ.length === 3 && S.QUIZ.every(q => q.choix[q.bonne] && new Set(q.choix).size === q.choix.length && q.explication && S.PILIERS.some(p => p.id === q.pilier)),
    'mini-quiz : 3 questions, une bonne réponse chacune, une explication et le pilier à revoir');
  const ohm = S.QUIZ.find(q => q.id === 'q-ohm');
  t.ok(ohm.choix[ohm.bonne] === '2,3 A' && S.corriger(ohm, ohm.bonne).juste && !S.corriger(ohm, 1).juste, 'la bonne réponse du calcul suit bien la loi d\'Ohm (230 / 100 = 2,3 A)');
  const reco = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
  const { GENERATEURS } = await import('../js/calcul.js');
  t.ok(S.QUIZ.every(q => q.revision[0] === 'reco' ? reco.some(x => x.id === q.revision[1]) : GENERATEURS.some(g => g.id === q.revision[1])),
    'chaque question alimente un élément réel de la révision (erreur → révision espacée)');
  t.ok(S.CONDUCTEURS.every(c => /\((BN|BU|GNYE)\)/.test(c.couleurs)) && S.SOURCES.length === 4, 'phase, neutre, terre : couleurs écrites avec leur code ; 4 sources de tension, de la pile à la HTA');
  t.ok(controler({ version: 1, socle: { fait: true, score: 2, date: 1 } }).anomalies.length === 0 && controler({ version: 1, socle: { fait: 'oui', score: 5, date: 1 } }).anomalies.length > 0,
    'sauvegarde : socle contrôlé (fait vrai / faux, score 0 à 3, date)');
}

// ---------- Reprise des séries ----------

async function repriseDesSeries(t) {
  t.section('U18. Reprise des séries et examen : rien de non joué compté comme faux (reprise.js, examen.js)');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const R = await import('../js/reprise.js');
  const E = await import('../js/examen.js');
  t.ok(R.cle('reco', 'n=1&d=tri') === R.cle('reco', 'd=tri&n=1&r=123&reprendre=1') && R.cle('reco', 'n=1') !== R.cle('reco', 'n=2') && R.cle('reco', 'n=1') !== R.cle('calcul', 'n=1'),
    'signature d\'une série : mode et réglages (niveau, domaine), sans les paramètres techniques');
  const s = { cle: 'reco?n=1', total: 10, resultats: [true, false, true], date: Date.now() };
  t.ok(R.estValide(s) && !R.estValide({ ...s, resultats: [] }) && !R.estValide({ ...s, date: Date.now() - 8 * 86_400_000 }) && !R.estValide({ ...s, resultats: Array(11).fill(true) }) && !R.estValide(null),
    `série reprenable : au moins une réponse, pas plus que le total, moins de ${R.DUREE_REPRISE_JOURS} jours`);
  const rep = (domaine, mode, juste, etat) => ({ domaine, mode, niveau: 1, juste, repondu: etat === 'repondu', passe: etat === 'passe' });
  const b = E.bilanExamen([
    rep('tri', 'reco', true, 'repondu'), rep('tri', 'calcul', false, 'repondu'), rep('tri', 'reco', false, 'passe'),
    ...['hta', 'hta', 'hta', 'securite'].map(d => rep(d, 'reco', false, 'temps'))
  ]);
  t.ok(b.score === 1 && b.total === 7 && b.passees === 1 && b.nonTraitees === 4 && b.parDomaine.tri.total === 3 && !b.parDomaine.hta && !b.parDomaine.securite,
    'examen : la note compte les 7 questions, mais seules les questions vues (répondues ou passées) jugent une compétence ; les non traitées n\'en jugent aucune');
}

// ---------- Validation durcie (validation.js, seuils.js) et migration v1 → v2 (storage.migrer) ----------

async function validationDurcie(t) {
  t.section('U19. Validation durcie : tout voir, 2 séances à 80 % espacées de 24 h, cas sur 2 jours, 3 pannes au banc');
  const contenu = await contenuReel();
  const { migrer } = await import('../js/storage.js');
  const etat = (stats = {}, autres = {}) => ({ ...etatParDefaut(), stats, ...autres });
  const r1 = contenu.reco.filter(q => q.niveau === 1);
  const vus = k => Object.fromEntries(r1.slice(0, k).map(q => [q.id, { essais: 1, reussites: 0 }]));
  const seance = (h, score = 8, n = 1) => ({ n, t: T0 + h * HEURE, score, total: 10 });
  const reco = (k, seances) => etat({ reco: { ...statsVides(), elements: vus(k), seances } });
  const N = r1.length;

  t.ok(SEUILS.niveau.taux === 0.8 && SEUILS.niveau.seances === 2 && SEUILS.niveau.ecartHeures === 24 && SEUILS.niveau.toutVoir && SEUILS.panne.part === 0.5 && SEUILS.panne.jours === 2 && SEUILS.banc.pannes === 3,
    'seuils.js : 80 %, 2 séances, 24 h, tout voir ; cas : la moitié sur 2 jours ; banc : 3 pannes');

  // Reconnaissance et calculs
  let e = V.etatNiveau(reco(18, [seance(0), seance(30)]), 'reco', 1);
  t.ok(!e.valide && e.vues === 18 && e.total === N && V.texteManque(e) === `18/${N} questions vues · 2 séances réussies sur 2`, `pas tout vu : non validé (« ${V.texteManque(e)} »)`);
  e = V.etatNiveau(reco(N, [seance(0)]), 'reco', 1);
  t.ok(!e.valide && V.texteManque(e) === `${N}/${N} questions vues · 1 séance réussie sur 2`, `tout vu, une seule séance réussie : non validé (« ${V.texteManque(e)} »)`);
  e = V.etatNiveau(reco(N, [seance(0), seance(23)]), 'reco', 1);
  t.ok(!e.valide && e.seancesReussies === 1 && e.prochaineLe === T0 + 24 * HEURE, 'deux séances réussies à 23 h d\'écart : la seconde ne compte pas encore');
  t.ok(V.etatNiveau(reco(N, [seance(0), seance(24)]), 'reco', 1).valide, 'deux séances réussies à 24 h d\'écart et tout vu : niveau validé');
  t.ok(!V.etatNiveau(reco(N, [seance(0, 7), seance(30, 7), seance(60, 8)]), 'reco', 1).valide && V.etatNiveau(reco(N, [seance(0, 7), seance(30, 8), seance(60, 8)]), 'reco', 1).valide,
    'une séance à 7/10 ne compte pas ; 8/10 (80 %) compte');
  t.ok(!V.etatNiveau(reco(N, [seance(0, 10, 2), seance(30, 10, 2)]), 'reco', 1).valide, 'les séances d\'un autre niveau ne comptent pas');
  t.ok(V.seancesEspacees([0, 10, 30, 50].map(h => h * HEURE)).length === 2 && V.seancesEspacees([0, 20, 40, 64].map(h => h * HEURE)).length === 3,
    'séances espacées : chacune comptée 24 h au moins après la précédente comptée (0, 30 h ; 0, 40 h, 64 h)');
  const c1 = contenu.calcul.filter(g => g.niveau === 1);
  const calc = etat({ calcul: { ...statsVides(), elements: Object.fromEntries(c1.map(g => [g.id, { essais: 2, reussites: 1 }])), seances: [seance(0, 9), seance(48, 10)] } });
  t.ok(V.etatNiveau(calc, 'calcul', 1).valide && P.niveauValide(calc, 'calcul', 1) && !P.niveauValide(calc, 'calcul', 2),
    `calculs : les ${c1.length} types du niveau I vus et 2 séances espacées → niveau I validé, pas le II`);
  e = V.etatNiveau(reco(N, [{ n: 1, t: Date.now() - HEURE, score: 9, total: 10 }]), 'reco', 1);
  t.ok(/la prochaine compte à partir (d'aujourd'hui|de demain) à \d+ h \d\d\)$/.test(V.texteManque(e)), `séance réussie il y a une heure : « ${V.texteManque(e)} »`);

  // Séances : jamais vu d'abord, puis les erreurs à réviser
  const liste = Array.from({ length: 8 }, (_, i) => ({ id: `q${i}` }));
  const el = { q0: { essais: 1, reussites: 1 }, q1: { essais: 1, reussites: 0, boite: 1, revoir: 5 }, q2: { essais: 1, reussites: 0, boite: 1, revoir: 2 },
    q3: { essais: 2, reussites: 2 }, q4: { essais: 1, reussites: 1 }, q5: { essais: 1, reussites: 1 } };
  const melange = l => [...l].sort(() => Math.random() - 0.5);
  const tirages = Array.from({ length: 50 }, () => V.tirerPriorites(liste, el, 3, melange).map(q => q.id).sort().join());
  t.ok(tirages.every(x => x === 'q2,q6,q7'), 'tirage : les 2 questions jamais vues, puis l\'erreur la plus urgente (50 tirages)');
  t.ok(['q1', 'q2', 'q6', 'q7'].every(id => V.tirerPriorites(liste, el, 5, melange).some(q => q.id === id)), 'tirage de 5 : jamais vues et erreurs toutes présentes, complétées par le reste');

  // Cas de panne
  const p1 = contenu.panne.filter(c => c.niveau === 1);
  const requis = Math.ceil(p1.length / 2);
  const cas = jours => etat({ panne: { ...statsVides(), elements: Object.fromEntries(jours.map((j, i) => [p1[i].id, { essais: 1, reussites: j ? 1 : 0, ...(j ? { joursReussis: j } : {}) }])) } });
  const memeJour = Array(requis).fill(['2026-10-01']);
  e = V.etatCas(cas(memeJour), 1);
  t.ok(!e.valide && e.reussis === requis && e.requis === requis && V.texteManque(e) === `${requis}/${requis} cas réussis sans faute · 1/2 jours différents`, `cas : la moitié réussie le même jour → non validé (« ${V.texteManque(e)} »)`);
  t.ok(V.etatCas(cas([...memeJour.slice(1), ['2026-10-02']]), 1).valide, `cas : ${requis} cas sur ${p1.length} réussis sur 2 jours → niveau validé`);
  t.ok(!V.etatCas(cas([...memeJour.slice(2), ['2026-10-02'], null]), 1).valide, 'cas : un cas raté ne compte pas (moins de la moitié réussie)');
  t.ok(P.niveauAcquis(cas([...memeJour.slice(1), ['2026-10-02']]), 'panne', 1, contenu.panne) && !P.niveauAcquis(cas(memeJour), 'panne', 1, contenu.panne),
    'parcours : l\'étape « cas de niveau I » suit la même règle');

  // Banc
  const banc = ids => etat({ banc: { ...statsVides(), elements: Object.fromEntries(ids.map(([id, r]) => [id, { essais: 1, reussites: r }])) } });
  e = V.etatBanc(banc([['fu1-fondu', 1], ['lampe-h2', 1]]));
  t.ok(!e.valide && V.texteManque(e) === '2/3 pannes différentes réparées sans alerte', `banc : 2 pannes → « ${V.texteManque(e)} »`);
  t.ok(V.etatBanc(banc([['fu1-fondu', 1], ['lampe-h2', 1], ['maintien-coupe', 1]])).valide && !V.etatBanc(banc([['fu1-fondu', 1], ['lampe-h2', 1], ['maintien-coupe', 0]])).valide,
    'banc : 3 pannes différentes réparées sans alerte → étape validée ; une réparée avec alerte ne compte pas');
  t.ok(P.prochaineSeance(etat(valider(valider(valider({}, 'reco', 1, contenu), 'calcul', 1, contenu), 'panne', 1, contenu), { profil: 'debutant' }), contenu.panne).code === 'B'
    && P.prochaineSeance(etat(banc([['fu1-fondu', 1]]).stats, { profil: 'confirme', positionnement: { niveau: 0, score: 0, date: 1, niveaux: { reco: 0, calcul: 0, panne: 0 } } }), contenu.panne).code === 'B',
    'parcours : l\'étape « Banc » reste proposée tant que 3 pannes ne sont pas réparées');

  // Seuils configurables
  const avant = SEUILS.niveau.seances;
  SEUILS.niveau.seances = 1;
  const un = V.etatNiveau(reco(N, [seance(0)]), 'reco', 1).valide;
  SEUILS.niveau.seances = avant;
  t.ok(un && !V.etatNiveau(reco(N, [seance(0)]), 'reco', 1).valide, 'seuils.js : passer à 1 séance suffit à changer la règle partout');

  // Migration v1 → v2
  const v1 = {
    version: 1, xp: 420, profil: 'formation',
    stats: {
      reco: { sessions: 2, meilleurScore: 9, derniereSession: T0, niveaux: { 1: 9, 2: 6 }, elements: { [r1[0].id]: { essais: 2, reussites: 1, boite: 1, revoir: T0 } } },
      calcul: { sessions: 1, meilleurScore: 7, derniereSession: T0, niveaux: { 1: 7 }, elements: {} },
      panne: { sessions: 1, meilleurScore: 3, derniereSession: T0, elements: { [p1[0].id]: { essais: 1, reussites: 1 } } },
      banc: { sessions: 1, meilleurScore: 1, derniereSession: T0, elements: { 'fu1-fondu': { essais: 1, reussites: 1 } } }
    },
    positionnement: { niveau: 2, score: 8, date: T0, niveaux: { reco: 0, calcul: 2, panne: 0 } }
  };
  const m = migrer(structuredClone(v1));
  const a = m.etat.acquisAncienneRegle;
  t.ok(m.anomalies.length === 0 && m.etat.version === 4 && a.reco.join() === '1' && a.calcul.join() === '1,2' && a.cas.join() === p1[0].id && a.banc === true,
    'migration v1 → v2 : acquis gardés (reconnaissance I à 9/10, calculs I et II au positionnement, le cas réussi, la panne du banc)');
  t.ok(m.etat.xp === 420 && isDeepStrictEqual(m.etat.stats.reco.elements, v1.stats.reco.elements) && m.etat.stats.reco.niveaux[2] === 6 && m.etat.profil === 'formation',
    'migration : XP, réponses, révision, records et profil intacts');
  const rv = P.progressionNiveau(m.etat, 'reco', 1);
  t.ok(rv.valide && rv.ancien && rv.texte === `Validé (ancienne règle) · pour la nouvelle : 1/${N} questions vues · 0 séance réussie sur 2`
    && !P.niveauValide(m.etat, 'reco', 2) && V.etatCas(m.etat, 1).valide && V.etatBanc(m.etat).valide && !V.etatCas(m.etat, 2).valide,
    `après migration : rien ne recule, et l'écran montre ce qui manque (« ${rv.texte} »)`);
  t.ok(migrer({ ...v1, version: 2 }).etat.acquisAncienneRegle === null && migrer(m.etat).etat.acquisAncienneRegle.calcul.join() === '1,2',
    'migration une seule fois : une sauvegarde v2 n\'est pas reconvertie (ses acquis sont relus tels quels)');
  t.ok(migrer({}).etat.acquisAncienneRegle?.reco.length === 0 && migrer('x').anomalies.length === 1, 'sans version (très ancienne sauvegarde) : traitée comme une v1 ; contenu non JSON : refusé');

  // Contrôle des nouveaux champs
  const refus = (d, motif) => controler({ version: 2, ...d }).anomalies.some(x => x.includes(motif));
  t.ok(refus({ stats: { reco: { seances: [{ n: 1, t: T0, score: 11, total: 10 }] } } }, 'journal des séances') && refus({ stats: { reco: { seances: [{ n: 4, t: T0, score: 1, total: 10 }] } } }, 'journal des séances')
    && refus({ stats: { panne: { elements: { x: { essais: 1, reussites: 1, joursReussis: ['2026-02-30'] } } } } }, 'jours de réussite')
    && refus({ acquisAncienneRegle: { reco: [4] } }, 'acquisAncienneRegle') && refus({ acquisAncienneRegle: { cas: ['__proto__'] } }, 'acquisAncienneRegle'),
    'sauvegarde : journal des séances, jours de réussite et acquis de l\'ancienne règle contrôlés (score > total, niveau 4, date impossible, clé interdite)');
  const long = controler({ version: 2, stats: { reco: { seances: Array.from({ length: 80 }, (_, i) => seance(i * 30)) } } });
  t.ok(long.anomalies.length === 0 && long.etat.stats.reco.seances.length === SEUILS.journal.seancesMax && long.etat.stats.reco.seances.at(-1).t === T0 + 79 * 30 * HEURE,
    `journal plafonné aux ${SEUILS.journal.seancesMax} dernières séances`);

  t.section('U20. Relecture sécurité (6 décembre 2026) : textes critiques corrigés, acceptés par le porteur');
  const lireData = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
  const b1v = lireData('reconnaissance.json').find(q => q.id === 'reco-habilitation-b1v');
  t.ok(/jamais sur les cellules HTA/.test(b1v.role) && /au moins H0/.test(b1v.role) && /surveillé par un habilité H/.test(b1v.role) && !/peut travailler dans la partie BT/.test(b1v.role),
    'reco-habilitation-b1v : un B travaille côté BT, jamais sur les cellules HTA ; entrer dans un local HTA demande au moins H0, ou la surveillance d\'un habilité H');
  const poste = lireData('pannes.json').find(c => c.id === 'poste-general-bt');
  const bon = poste.etapes[0].choix.find(c => c.verdict === 'bon');
  const aucun = poste.etapes[0].choix.find(c => /aucun électricien BT/.test(c.texte));
  t.ok(/habilité BR et H0/.test(poste.contexte) && /hors de leur zone de voisinage renforcé/.test(poste.contexte) && !/sans habilitation HTA/.test(poste.contexte)
    && [poste.contexte, bon.explication, aucun.explication].every(x => /voisinage renforcé/.test(x) && /H0V/.test(x)) && /hors de cette zone/.test(bon.explication),
    'poste-general-bt : BR et H0, accès au local mais pas à la zone de voisinage renforcé HTA (H0V) ; le TGBT doit être hors de cette zone ; plus de contradiction « sans habilitation HTA »');
  const neutre = lireData('banc-eclairage.json').pannes.find(x => x.id === 'neutre-boite');
  t.ok(/consignation et VAT/.test(neutre.piege) && /multimètre ne remplace pas la VAT/.test(neutre.piege) && !/tant qu'on n'a pas mesuré/.test(neutre.piege),
    'neutre-boite : le neutre ne se touche qu\'après consignation et VAT ; une simple mesure au multimètre ne remplace pas la VAT');
  const { SOURCES } = await import('../js/socle.js');
  const prise = SOURCES.find(x => x.id === 'prise').verdict;
  t.ok(prise.startsWith('Mortel. ') && /couper, consigner, vérifier l'absence de tension/.test(prise) && /En urgence, coupe le courant au tableau/.test(prise),
    'socle, prise : « Mortel. » gardé ; consigner nommé entre couper et vérifier ; en urgence, couper le courant au tableau');
  const decisions = fs.readFileSync(path.join(RACINE, 'docs/decisions.md'), 'utf8');
  const d5 = decisions.slice(decisions.indexOf('## D5 ·'));
  t.ok(decisions.includes('## D5 ·') && /tranchée par le porteur le 2026-12-06/.test(d5) && /pièce sous tension/.test(d5) && /vat-procedure/.test(d5) && /- Validé par : — \(nom du formateur\)/.test(d5),
    'docs/decisions.md : règle D5 (réponse qui expose à une pièce sous tension = « danger »), tranchée par le porteur, contenus candidats listés, bloc de validation vide');
  const registre = lireData('statuts.json').elements;
  const corriges = ['reco:reco-habilitation-b1v', 'panne:poste-general-bt', 'banc:neutre-boite'];
  t.ok(corriges.every(k => registre[k]?.pedagogique?.statut === 'a-verifier' && registre[k]?.technique?.statut === 'a-verifier'),
    'textes corrigés : toujours « à vérifier » sur les deux dimensions au registre des statuts');
}

// ---------- Relecture sécurité : paquet 1 des erreurs importantes (accepté par le porteur le 8 décembre 2026) ----------

async function paquetSecurite1(t) {
  t.section('U21. Relecture sécurité, paquet 1 (importantes 1 à 10) : textes et mesures d\'isolement corrigés');
  const lireData = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
  const memos = lireData('memos.json'), reco = lireData('reconnaissance.json'), pannes = lireData('pannes.json'), iso = lireData('isolement.json');
  const memo = id => memos.find(m => m.id === id).texte, question = id => reco.find(q => q.id === id), cas = id => pannes.find(c => c.id === id);
  const scenario = id => iso.find(s => s.id === id);

  const cons = memo('consignation');
  t.ok(/Séparer\*\* de \*\*toutes\*\* les sources/.test(cons) && /Condamner\*\* chaque organe/.test(cons)
    && /Identifier\*\* : sur place, c'est bien l'ouvrage séparé/.test(cons) && !/ses sources \(onduleur/.test(cons),
  'fiche consignation : séparer de toutes les sources d\'abord, condamner chaque organe ; identifier = l\'ouvrage devant soi est celui qui a été séparé');
  t.ok(!/Seule la VAT autorise à toucher/.test(cons) && /On ne touche qu'après la VAT, et la MALT-CC si elle est requise/.test(cons)
    && !/^Dernière étape/.test(question('reco-vat-appareil').role) && /puis mise à la terre et en court-circuit quand elle est requise/.test(question('reco-vat-appareil').role),
  'consignation : on ne touche qu\'après la VAT et la MALT-CC quand elle est requise (fiche et reco-vat-appareil)');

  const dom = question('reco-domaine-hta'), fiche = memo('domaines-tension');
  const texteDom = [dom.explication, dom.nom, ...dom.faux, ...Object.keys(dom.pourquoiPas), ...Object.values(dom.pourquoiPas)].join(' ');
  t.ok(!/BT[AB]/.test(texteDom + fiche) && /en alternatif : TBT jusqu'à 50 V, BT de 50 à 1 000 V/.test(dom.explication) && /en continu : TBT jusqu'à 120 V, BT jusqu'à 1 500 V/.test(dom.explication)
    && dom.faux.includes('BT : plus de 50 V, jusqu\'à 25 kV') && /\*\*BT\*\* 50 à 1 000 V/.test(fiche) && /En continu : \*\*TBT\*\* ≤ 120 V · \*\*BT\*\* jusqu'à 1 500 V/.test(fiche),
  'domaines de tension : plus de BTA ni de BTB ; seuils donnés en alternatif, et en continu (TBT 120 V, BT 1 500 V), question et fiche');

  const hta = cas('hta-manoeuvre-serrures'), bonE2 = hta.etapes[1].choix.find(c => c.verdict === 'bon');
  const rem = hta.conclusion.remede;
  t.ok(bonE2.texte === 'Faire la VAT, puis fermer le sectionneur de terre' && /La VAT précède toujours la mise à la terre/.test(bonE2.explication)
    && /condamné/.test(bonE2.explication) && /identifiée/.test(bonE2.explication)
    && rem.indexOf('vérifier l\'absence de tension') > -1 && rem.indexOf('vérifier l\'absence de tension') < rem.indexOf('fermer le sectionneur de terre') && /le condamner ; identifier la cellule/.test(rem),
  'hta-manoeuvre-serrures : VAT avant la mise à la terre, au bon choix comme au remède ; condamnation et identification nommées');
  t.ok(/Tu es habilité pour consigner et travailler en HTA et en BT \(HC, H2V ; BC, B2V\)/.test(hta.contexte), 'hta-manoeuvre-serrures : habilitation donnée dans le contexte');

  const barrette = cas('barrette-terre').etapes[0].choix.find(c => c.verdict === 'bon').explication;
  t.ok(!/surveillance/.test(barrette) && /on ouvre la barrette installation hors tension/.test(barrette), 'barrette-terre : barrette ouverte installation hors tension, sans « surveillance stricte »');

  const dv = cas('differentiel-variateurs'), bonE3 = dv.etapes[2].choix.find(c => c.verdict === 'bon').explication;
  t.ok(/la tête voit toujours la somme \(210 mA\)/.test(bonE3) && /Ra × IΔn ≤ 50 V/.test(bonE3) && /fuites continues des départs/.test(bonE3)
    && /une tête choisie pour le cumul des fuites/.test(dv.conclusion.remede),
  'differentiel-variateurs : la tête voit toujours la somme des fuites ; son seuil (avec Ra) et son type se choisissent à part');

  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const I = await import('../js/isolement.js');
  const mesure = (id, a, b, extra = {}) => I.lecture(scenario(id), { consigne: true, debranche: true, tension: 500, a, b, ...extra });
  const nt = mesure('iso-neutre-terre', 'N', 'PE');
  t.ok(nt.valeur === 0 && /sous le seuil/.test(nt.note) && /Quasiment 0 entre neutre et PE/.test(scenario('iso-neutre-terre').verdicts.find(v => v.bon).explication),
    'iso-neutre-terre : contact N-PE franc (0 MΩ), seul capable de faire déclencher un 30 mA');

  const ph = mesure('iso-moteur-variateur', 'L2', 'L1'), uv = mesure('iso-alternateur-humide', 'V', 'U', { duree: 600 });
  t.ok(ph.valeur === 0 && ph.liaison && !ph.methode && !ph.danger && !ph.degat && /entre L2 et L1, tu mesures à travers les enroulements du moteur/.test(ph.note) && /Ce n'est pas un défaut d'isolement/.test(ph.note)
    && uv.valeur === 0 && uv.liaison && !uv.ip && /enroulements de l'alternateur, reliés au point étoile/.test(uv.note),
  'entre deux phases d\'un moteur raccordé ou d\'un alternateur couplé : quasiment 0, à travers l\'enroulement, ni erreur ni alerte');
  // Modifiée le 09/12/2026 (demande d'accord au porteur, remarque de Sourcery sur la pull request #6) : avant, une paire
  // reliée par un enroulement échappait au contrôle de la tension d'essai (methode === undefined sous 250 V).
  const sous250 = mesure('iso-moteur-variateur', 'L1', 'L2', { tension: 250 });
  t.ok(sous250.methode === 'Tension d\'essai trop faible' && sous250.liaison && sous250.valeur === 0 && /peu probante/.test(sous250.note) && /à travers les enroulements/.test(sous250.note)
    && mesure('iso-moteur-variateur', 'L1', 'L2', { debranche: false }).degat
    && I.lecture(scenario('iso-moteur-variateur'), { consigne: false, tension: 500, a: 'L1', b: 'L2' }).danger,
  'liaison : la sécurité, l\'électronique et la tension d\'essai passent avant (sous tension : refus ; variateur raccordé : dégât ; 250 V : erreur de méthode)');
  t.ok(mesure('iso-cable-vieillissant', 'L1', 'L2').valeur === 2.5 && !mesure('iso-cable-vieillissant', 'L1', 'L2').liaison && mesure('iso-moteur-vernis', 'U1', 'V1').valeur === 80
    && mesure('iso-moteur-variateur', 'L1', 'PE').valeur === 0.3,
  'repli sur la valeur « sain » pour une paire sans valeur propre (câble L1-L2 : 2,5 MΩ) ; moteur barrettes retirées : isolement entre enroulements mesuré (80 MΩ)');
  t.ok(iso.every(s => !s.liaisons || Object.keys(s.liaisons).every(c => c.split('|').every(x => s.points.includes(x)) && c === c.split('|').sort().join('|') && !s.cles.includes(c)))
    && iso.filter(s => s.liaisons).map(s => s.id).join() === 'iso-moteur-variateur,iso-alternateur-humide',
  'liaisons décrites sur des points existants, clés triées, jamais une mesure clé ; seulement le moteur raccordé et l\'alternateur');

  t.ok(['iso-cable-vieillissant', 'iso-moteur-vernis', 'iso-alternateur-humide'].every(id => /^Après chaque essai, laisser le mégohmmètre décharger (le câble|l'enroulement) avant de retirer les pointes, puis vérifier qu'il ne reste aucune tension\./.test(scenario(id).conclusion.remede)),
    'câble de 600 m, moteur de 250 kW, alternateur : décharger après chaque essai, avant de retirer les pointes');

  const registre = lireData('statuts.json').elements;
  const touches = ['memo:consignation', 'memo:domaines-tension', 'reco:reco-vat-appareil', 'reco:reco-domaine-hta', 'panne:hta-manoeuvre-serrures', 'panne:barrette-terre',
    'panne:differentiel-variateurs', 'isolement:iso-neutre-terre', 'isolement:iso-moteur-variateur', 'isolement:iso-alternateur-humide', 'isolement:iso-cable-vieillissant', 'isolement:iso-moteur-vernis'];
  t.ok(touches.every(k => registre[k]?.pedagogique?.statut === 'a-verifier' && registre[k]?.technique?.statut === 'a-verifier'),
    `les ${touches.length} contenus corrigés : toujours « à vérifier » sur les deux dimensions au registre des statuts`);
}

// ---------- Relecture sécurité : paquet 2 des erreurs importantes (accepté par le porteur le 9 décembre 2026) ----------

async function paquetSecurite2(t) {
  t.section('U22. Relecture sécurité, paquet 2 (importantes 11 à 20 et hta-dgpt2) : règle D5 appliquée, VAT du bus continu');
  const lireData = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8'));
  const pannes = lireData('pannes.json'), memos = lireData('memos.json'), iso = lireData('isolement.json');
  const cas = id => pannes.find(c => c.id === id);
  const choix = (id, e, debut) => cas(id).etapes[e].choix.find(c => c.texte.startsWith(debut));

  t.ok(/passe le seuil d'une installation \(1 MΩ\), mais un enroulement de machine peut demander davantage \(notice, IEC 60034-27-4\)/.test(iso.find(s => s.id === 'iso-alternateur-humide').verdicts.find(v => v.bon).explication)
    && iso.find(s => s.id === 'iso-alternateur-humide').seuil === 1,
  'iso-alternateur-humide (option A) : 1 MΩ est le seuil d\'une installation, un enroulement de machine peut demander davantage ; seuil inchangé');

  const erv = cas('energie-residuelle-variateur');
  const bonE2 = erv.etapes[1].choix.find(c => c.verdict === 'bon'), e3 = erv.etapes[2], bonE3 = e3.choix.find(c => c.verdict === 'bon');
  const texteErv = JSON.stringify(erv);
  t.ok(bonE2.texte === 'Faire la VAT entre DC+ et DC−, avec un VAT pour le continu' && /Un multimètre n'est pas un VAT/.test(bonE2.explication) && !/multimètre est réglé|vérifier 0 V/.test(texteErv),
    'energie-residuelle-variateur : le bus continu se vérifie au VAT pour le continu, plus au multimètre');
  t.ok(/environ 380 V/.test(e3.situation) && /vers 540 V/.test(e3.situation) && /se décharge, mais bien trop lentement/.test(e3.situation)
    && /attend de nouveau le temps de décharge indiqué sur le variateur, puis on refait la VAT/.test(bonE3.explication)
    && /^Attendre le temps de décharge indiqué sur le variateur, puis refaire la VAT/.test(erv.conclusion.remede),
  'energie-residuelle-variateur : 380 V = décharge en cours mais trop lente (bus vers 540 V) ; attendre le temps indiqué sur le variateur, puis refaire la VAT');
  t.ok(/attendre le temps de décharge indiqué, puis \*\*faire la VAT\*\* entre DC\+ et DC−/.test(memos.find(m => m.id === 'variateurs').texte) && !/mesurer DC\+ \/ DC−/.test(memos.find(m => m.id === 'variateurs').texte),
    'fiche variateurs : VAT entre DC+ et DC− après le temps de décharge, plus « mesurer »');

  const d5 = [['energie-residuelle-variateur', 0, 'Oui, puisque la VAT en amont'], ['energie-residuelle-variateur', 1, 'Vérifier l\'absence de tension entre les phases d\'entrée'],
    ['tgbt-reenclenchement', 2, 'Refermer d\'abord'], ['hta-manoeuvre-serrures', 2, 'Décharger les bornes avec une perche'],
    ['vat-procedure', 0, 'Le disjoncteur du banc de test'], ['vat-procedure', 1, 'Vérifier entre phases et neutre, sans tester'], ['vat-procedure', 1, 'Vérifier au multimètre en V~'],
    ['telerupteur-couloir', 1, 'Couper seulement le disjoncteur des lampes'], ['consignation-contacteur', 0, 'Oui, à condition de couper aussi le 24 V'],
    ['consignation-contacteur', 0, 'Oui, après un appui sur l\'arrêt d\'urgence'], ['consignation-contacteur', 2, 'Mesurer en aval de KM2'], ['consignation-contacteur', 2, 'Mesurer L1-L2 : si 0 V']];
  const pasDanger = d5.filter(([id, e, debut]) => choix(id, e, debut)?.verdict !== 'danger');
  t.ok(pasDanger.length === 0, `règle D5 appliquée : les ${d5.length} gestes qui exposent à une pièce sous tension sont « danger »` + (pasDanger.length ? ' — ' + pasDanger.map(x => x.join(' ')).join(' | ') : ''));

  const decisions = fs.readFileSync(path.join(RACINE, 'docs/decisions.md'), 'utf8');
  const regle = decisions.slice(decisions.indexOf('## D5 ·'));
  t.ok(/tranchée par le porteur le 2026-12-06, appliquée le 2026-12-09 aux choix listés/.test(regle) && !/pas encore appliquée/.test(regle)
    && d5.every(([id]) => regle.includes(id)) && /Mesurer L1-L2 : si 0 V/.test(regle) && /- Validé par : — \(nom du formateur\)/.test(regle),
  'docs/decisions.md : D5 « appliquée le 2026-12-09 », les 12 choix listés, bloc de validation toujours vide');

  const vc = cas('verif-continuite-pe'), bon19 = vc.etapes[2].choix.find(c => c.verdict === 'bon');
  t.ok(bon19.texte === 'Noter, mesurer l\'isolement, puis essayer le différentiel' && /Avant toute mise sous tension, on mesure l'isolement/.test(bon19.explication)
    && /mesurer l'isolement avant la mise sous tension, puis essayer le différentiel/.test(vc.conclusion.remede),
  'verif-continuite-pe : isolement mesuré avant la mise sous tension, puis essai du différentiel');

  const dg = cas('hta-dgpt2');
  t.ok(/habilité BR et H0/.test(dg.contexte) && /zone de voisinage renforcé/.test(dg.contexte) && /H0V/.test(dg.contexte) && !/sans habilitation HTA/.test(JSON.stringify(dg))
    && /Habilité BR et H0, ton rôle/.test(dg.etapes[0].choix.find(c => c.verdict === 'bon').explication) && /condamnation, identification, VAT/.test(dg.etapes[1].situation),
  'hta-dgpt2 : BR et H0, accès au local mais pas à la zone de voisinage renforcé (H0V) ; identification dans la consignation HTA');

  const registre = lireData('statuts.json').elements;
  const touches = ['isolement:iso-alternateur-humide', 'panne:energie-residuelle-variateur', 'memo:variateurs', 'panne:tgbt-reenclenchement', 'panne:hta-manoeuvre-serrures',
    'panne:vat-procedure', 'panne:telerupteur-couloir', 'panne:consignation-contacteur', 'panne:verif-continuite-pe', 'panne:hta-dgpt2'];
  t.ok(touches.every(k => registre[k]?.pedagogique?.statut === 'a-verifier' && registre[k]?.technique?.statut === 'a-verifier'),
    `les ${touches.length} contenus corrigés : toujours « à vérifier » sur les deux dimensions au registre des statuts`);
}

// ---------- Relecture sécurité : dernier lot des erreurs importantes (points sans ambiguïté, 9 décembre 2026) ----------

async function paquetSecurite3(t) {
  t.section('U23. Relecture sécurité, dernier lot (importantes 21 à 31) : socle, banc, points sans ambiguïté');
  const S = await import('../js/socle.js');
  const neutre = S.CONDUCTEURS.find(c => c.id === 'neutre').danger, quiz = S.QUIZ.find(q => q.id === 'q-conducteurs').explication;
  t.ok(/on ne le touche qu'après consignation et VAT/.test(neutre) && !/sans vérifier/.test(neutre + quiz)
    && /coupé, il peut porter 230 V/.test(quiz) && /la couleur ne prouve rien : aucun conducteur ne se touche sans consignation et VAT/.test(quiz),
  'socle, neutre et quiz des conducteurs : « vérifier » précisé (consignation et VAT) ; la couleur ne prouve rien, le neutre coupé peut porter 230 V');
  const pilier = id => S.PILIERS.find(p => p.id === id);
  t.ok(/seule une VAT \(détecteur bipolaire, après consignation\) prouve l'absence de tension/.test(pilier('conducteurs').texte) && !/au détecteur le prouve/.test(pilier('conducteurs').texte)
    && /seule une VAT, geste de pro habilité, prouve l'absence de tension/.test(pilier('conducteurs').retenir) && !/on confirme toujours/.test(pilier('conducteurs').retenir),
  'socle, pilier des conducteurs : VAT nommée (détecteur bipolaire, après consignation), geste de pro habilité');
  t.ok(/au multimètre en V : sur une pile\. Sur le secteur, c'est un geste de pro habilité/.test(pilier('tension').retenir),
    'socle, pilier de la tension : la mesure au multimètre sur une pile ; le secteur reste un geste de pro habilité');
  const banc = fs.readFileSync(path.join(RACINE, 'js/banc.js'), 'utf8');
  t.ok(/Sur le terrain, c'est un geste de pro habilité \(mesurage\), avec un multimètre de catégorie adaptée \(CAT III, CAT IV en tête d'installation\), gants isolants et écran facial/.test(banc),
    'banc, mode d\'emploi : la mesure sous tension rappelle habilitation, catégorie de l\'appareil et EPI');
  const lireBanc = f => JSON.parse(fs.readFileSync(path.join(RACINE, 'data', f), 'utf8')).pannes;
  const et = lireBanc('banc-etoile-triangle.json');
  t.ok(['tempo-hs', 'basculement-colle'].every(id => /^.*Fais relâcher Marche, puis consigne .*tu appuieras d'abord sur Arrêt, et tu attendras l'arrêt du moteur/.test(et.find(p => p.id === id).pistes.find(x => x.consigner).pourquoi)),
    'étoile-triangle (tempo-hs, basculement-colle) : arrêter le moteur avant de consigner, plus d\'ouverture en charge');
  const rad = lireBanc('banc-tableau-logement.json').find(p => p.id === 'radiateur-isolement');
  t.ok(/ne se prouve qu'au mégohmmètre \(500 V DC, au moins 1 MΩ\)/.test(rad.methode) && /en parallèle : toutes affichent la même valeur/.test(rad.methode) && /débranche les appareils un à un en remesurant/.test(rad.methode)
    && /Le défaut est en aval \(ici dans un appareil branché\)/.test(rad.piege) && !/un bon isolement donne OL/.test(rad.pistes.find(x => x.mesure).pourquoi),
  'radiateur-isolement : un bon isolement se prouve au mégohmmètre ; prises en parallèle, débrancher un à un et remesurer');
  const fus = lireBanc('banc-depart-moteur.json').find(p => p.id === 'fusible-l2');
  t.ok(/le moteur ne peut pas démarrer : il grogne, rotor bloqué/.test(fus.cause) && !/démarre en monophasé/.test(fus.cause),
    'fusible-l2 : privé d\'une phase, le moteur triphasé ne démarre pas (il grogne, rotor bloqué)');
  const registre = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/statuts.json'), 'utf8')).elements;
  const touches = ['banc:tempo-hs', 'banc:basculement-colle', 'banc:radiateur-isolement', 'banc:fusible-l2'];
  t.ok(touches.every(k => registre[k] && ['a-verifier', 'en-relecture'].includes(registre[k].pedagogique?.statut) && registre[k].pedagogique.statut === registre[k].technique?.statut),
    'les pannes de banc corrigées gardent leur statut (« à vérifier » ou « en relecture »), jamais « validé »');
  // Doutes tranchés par le porteur le 2026-12-09 : A et B (option 1), C (remarque de Sourcery sur la somme des fuites).
  t.ok(/près de 9 fois plus\. Ce n'est pas ce que consomme l'appareil qui compte : sous 230 V, le corps peut laisser passer plus de 30 mA, quel que soit l'appareil branché\.$/.test(S.REPERE_30_MA),
    'repère des 30 mA : la comparaison avec la lampe reste, et le courant dans le corps ne dépend pas de l\'appareil branché');
  const h2 = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/banc-eclairage.json'), 'utf8')).pannes.find(p => p.id === 'lampe-h2');
  t.ok(/environ 2,6 kΩ/.test(h2.piege) && /Valeur simplifiée : à froid, un filament mesure environ dix fois moins ; une lampe LED ne se contrôle pas à l'ohmmètre\./.test(h2.piege),
    'lampe-h2 : les 2,6 kΩ du banc sont dits simplifiés (filament à froid dix fois moins, LED pas à l\'ohmmètre)');
  const dv = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/pannes.json'), 'utf8')).find(c => c.id === 'differentiel-variateurs');
  t.ok(/≈ 210 mA mesurés en tête/.test(dv.etapes[1].situation) && !/soit ≈ 210 mA au total/.test(dv.etapes[1].situation)
    && /la somme \(210 mA\), celle que tu as mesurée/.test(dv.etapes[2].choix.find(c => c.verdict === 'bon').explication)
    && ['banc:lampe-h2', 'panne:differentiel-variateurs'].every(k => registre[k].pedagogique.statut === 'a-verifier' && registre[k].technique.statut === 'a-verifier'),
  'differentiel-variateurs : 210 mA est un total mesuré en tête, pas l\'addition des fuites ; lampe-h2 et ce cas restent « à vérifier »');
}

// U24 · erreurs mineures de la relecture sécurité, points sans ambiguïté (porteur, 2026-12-09), et remarques de
// Sourcery sur la PR #8 (statuts vérifiés un par un).
async function paquetSecuriteMineures(t) {
  t.section('U24. Relecture sécurité, erreurs mineures : points sans ambiguïté');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const texte = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
  const reco = lire('data/reconnaissance.json'), r = id => reco.find(q => q.id === id);
  t.ok(r('sym-terre-protection').norme.startsWith('IEC 60417 (symbole 5019)') && /écoule les petites fuites/.test(r('reco-decouverte-terre').pourquoiPas['Alimenter les appareils fixes'])
    && /en complément contre les contacts directs/.test(r('sym-differentiel').role) && /contacts indirects et, en complément, contacts directs/.test(r('reco-tableau-differentiel').role)
    && /dépasse son seuil \(entre 15 et 30 mA\)/.test(r('reco-tableau-differentiel').explication) && !/dès qu'une partie du courant fuit/.test(r('reco-tableau-differentiel').explication),
  'reconnaissance : référence IEC 60417 lisible, le PE écoule les fuites, 30 mA aussi contre les contacts directs, seuil entre 15 et 30 mA');
  t.ok(/environ 23 mA de fuite sous 230 V/.test(r('reco-isolement-seuil').pourquoiPas['Au moins 10 kΩ']) && /TBTS et TBTP/.test(r('reco-isolement-seuil').pourquoiPas['Au moins 0,5 MΩ'])
    && /circuits TBTS et TBTP/.test(r('reco-isolement-tension').pourquoiPas['250 V continu']) && !/comme une bobine/.test(r('reco-irve-circuit').pourquoiPas['Une rallonge depuis la maison'])
    && /type B, ou type A si la borne détecte elle-même le continu/.test(r('reco-irve-circuit').explication) && /§ 9\.2\.3\.4\.2, arrêt d'urgence/.test(r('reco-au-categorie').norme),
  'reconnaissance : 10 kΩ ≈ 23 mA, 250 V / 0,5 MΩ pour TBTS et TBTP, rallonge sans « bobine », IRVE type B ou A + détection, § de l\'arrêt d\'urgence');
  const memos = lire('data/memos.json'), m = id => memos.find(x => x.id === id).texte;
  t.ok(/magnétique, fusible ou DDR \(≤ 0,4 s en 230 V sur un circuit terminal ≤ 32 A, 5 s en distribution\)/.test(m('slt')) && /coupe si l'écart dépasse son seuil/.test(m('effets-courant'))
    && /\*\*fibrillation\*\* : quelques dizaines de mA au-delà d'une seconde, sinon quelques centaines/.test(m('effets-courant')) && /TBTS, TBTP : \*\*250 V DC\*\*/.test(m('isolement'))
    && /comptage, protection de tête\)/.test(m('vat-cat')) && !/25 V en local mouillé/.test(m('verifications-installation')),
  'fiches : 0,4 s / 5 s et toute protection, seuil du 30 mA, fibrillation selon la durée, TBTS-TBTP, CAT IV en tête, 25 V retiré');
  const pannes = lire('data/pannes.json'), c = id => pannes.find(x => x.id === id), tout = id => JSON.stringify(c(id));
  t.ok(/Tu es habilité BR/.test(c('retour-lampe-neutre').contexte) && /l'interrupteur coupe le neutre au lieu de la phase/.test(tout('retour-lampe-neutre'))
    && /multimètre CAT IV \(un VAT n'affiche pas ces valeurs\)/.test(tout('neutre-tgbt')) && /\(schéma TN-S\)/.test(c('tgbt-reenclenchement').contexte)
    && /Un tsd de 0,1 à 0,2 s/.test(tout('selectivite-tgbt')) && /Isd est un multiple de Ir/.test(tout('selectivite-tgbt')) && /Presse consignée \(le vérin peut bouger\)/.test(tout('sorties-grillees'))
    && /au-delà de sa sensibilité 30 mA/.test(tout('verif-differentiel')) && !/son calibre 30 mA/.test(tout('verif-differentiel')),
  'cas de panne : habilitation et protocole clairs, VAT ≠ multimètre, schéma TN-S, crans tsd, presse consignée, « sensibilité » pour IΔn');
  const iso = lire('data/isolement.json'), s = id => JSON.stringify(iso.find(x => x.id === id));
  t.ok(/interrupteur est laissé fermé/.test(s('iso-eclairage-clou')) && /ni ruban ni jonction encastrée/.test(s('iso-eclairage-clou'))
    && /TBTP : son 0 V est relié au PE, liaison ouverte pour l'essai/.test(s('iso-commande-24v')) && /Hotte débranchée/.test(s('iso-neutre-terre'))
    && /consigné aux deux bouts, débranché côté bâtiment distant/.test(s('iso-cable-vieillissant')),
  'isolement : retour lampe vu interrupteur fermé, TBTP et liaison 0 V-PE ouverte, hotte débranchée, câble consigné aux deux bouts');
  const banc = f => lire(f).pannes, b = (f, id) => banc(f).find(x => x.id === id), json = (f, id) => JSON.stringify(b(f, id));
  t.ok(/ils sont deux en parallèle/.test(b('data/banc-eclairage.json', 'bobine-kl').piege) && /en LoZ, elle tombe à 0/.test(b('data/banc-depart-moteur.json', 'fusible-l2').methode)
    && /ont pu vieillir sous le même courant/.test(b('data/banc-depart-moteur.json', 'fusible-l2').risque) && /cherche ce qui l'a fait fondre/.test(json('data/banc-depart-moteur.json', 'fu1-fondu'))
    && ['cable-s3', 'neutre-boite'].every(id => /rallonge de mesure, ou boucle/.test(b('data/banc-eclairage.json', id).methode)) && /rallonge de mesure, ou boucle/.test(b('data/banc-depart-moteur.json', 'cable-pupitre').methode)
    && /coupé entre les lampes et le tableau/.test(b('data/banc-eclairage.json', 'neutre-boite').methode) && /souvent absent de la boîte d'un interrupteur simple/.test(b('data/banc-tableau-logement.json', 'interrupteur-hs').methode),
  'bancs : deux poussoirs, lecture fantôme de L2, cartouches qui ont pu vieillir, cause cherchée, continuité éloignée, neutre situé, neutre absent de la boîte');
  const rad = b('data/banc-tableau-logement.json', 'radiateur-isolement');
  t.ok(/la NF C 15-100 en exige plusieurs/.test(rad.piege) && /la carcasse monte vers 230 V/.test(rad.risque) && b('data/banc-etoile-triangle.json', 'enroulement-desequilibre').norme === 'IEC 60034-1'
    && !/VAT vérifié/.test(texte('js/banc-profils.js')) && (texte('js/banc-profils.js').match(/absence de tension vérifiée au VAT/g) ?? []).length === 4,
  'radiateur (un seul différentiel = simplification, vrai danger du shunt), norme de l\'enroulement, consignation des bancs : « absence de tension vérifiée au VAT »');
  const calcul = texte('js/calcul.js'), socle = await import('../js/socle.js');
  t.ok(/on la veut toujours la plus basse possible/.test(calcul) && /En courant alternatif sinusoïdal, un différentiel conforme/.test(calcul)
    && /0,03 A \(30 mA\) alternatif à travers le corps/.test(socle.REPERE_30_MA) && /vers 75 mA, si le passage dure/.test(socle.REPERE_30_MA) && !/un peu plus, et le cœur/.test(socle.REPERE_30_MA)
    && /n'écoule que de petits courants de fuite/.test(socle.CONDUCTEURS.find(x => x.id === 'terre').danger) && !/ne porte rien/.test(JSON.stringify(socle.CONDUCTEURS) + JSON.stringify(socle.QUIZ)),
  'calculs (terre la plus basse possible, essai en sinusoïdal) et socle (30 mA alternatif, fibrillation vers 75 mA si ça dure, le PE écoule des fuites)');
  const registre = lire('data/statuts.json').elements, statut = k => registre[k] && registre[k].pedagogique?.statut === registre[k].technique?.statut ? registre[k].pedagogique.statut : null;
  t.ok(['banc:tempo-hs', 'banc:basculement-colle', 'banc:fusible-l2'].every(k => statut(k) === 'a-verifier') && statut('banc:radiateur-isolement') === 'en-relecture',
    'statuts un par un (remarque de Sourcery) : tempo-hs, basculement-colle, fusible-l2 « à vérifier » ; radiateur-isolement « en relecture »');
  const touches = ['reco:sym-terre-protection', 'reco:reco-decouverte-terre', 'reco:sym-differentiel', 'reco:reco-tableau-differentiel', 'reco:reco-isolement-seuil', 'reco:reco-isolement-tension',
    'reco:reco-irve-circuit', 'reco:reco-au-categorie', 'memo:slt', 'memo:effets-courant', 'memo:isolement', 'memo:vat-cat', 'memo:verifications-installation', 'panne:retour-lampe-neutre',
    'panne:neutre-tgbt', 'panne:tgbt-reenclenchement', 'panne:selectivite-tgbt', 'panne:sorties-grillees', 'panne:verif-differentiel', 'isolement:iso-eclairage-clou', 'isolement:iso-commande-24v',
    'isolement:iso-neutre-terre', 'isolement:iso-cable-vieillissant', 'banc:bobine-kl', 'banc:fu1-fondu', 'banc:cable-s3', 'banc:cable-pupitre', 'banc:neutre-boite', 'banc:interrupteur-hs',
    'banc:enroulement-desequilibre', 'calcul:contact-tt', 'calcul:test-ddr'];
  t.ok(touches.every(k => ['a-verifier', 'en-relecture'].includes(statut(k))), `les ${touches.length} contenus corrigés restent « à vérifier » ou « en relecture », jamais « validé »`);
}

// U25 · décisions du porteur du 2026-12-09 sur les points soumis après les erreurs mineures : verdicts et D5 élargie,
// tension d'essai d'isolement, calculs, habilitation, sources « à vérifier ».
async function decisionsMineures(t) {
  t.section('U25. Relecture sécurité, décisions du porteur sur les erreurs mineures');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const texte = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
  const pannes = lire('data/pannes.json');
  const verdict = (id, etape, debut) => pannes.find(c => c.id === id).etapes[etape - 1].choix.find(ch => ch.texte.startsWith(debut));
  t.ok(verdict('pompe-thermique-rearme', 4, 'Monter le réglage du relais de 20 %').verdict === 'danger' && verdict('moteur-grogne', 1, 'Monter le réglage du relais thermique').verdict === 'danger'
    && verdict('it-premier-defaut', 3, 'Rien : avec un seul défaut').verdict === 'danger' && verdict('it-premier-defaut', 1, 'D\'accord : en IT').verdict === 'danger',
  'verdicts : surrégler le relais est « danger » dans les deux cas ; « sûre indéfiniment » en IT est « danger » comme en E1');
  const lavage = verdict('isolement-moteur-lavage', 3, 'Remplacer le moteur par celui du magasin');
  t.ok(verdict('telerupteur-couloir', 3, 'Le garder et le surveiller').verdict === 'mauvais' && lavage.verdict === 'mauvais'
    && /isolement, continuité du PE, sens de rotation \(NF EN 60204-1, § 18\)/.test(lavage.explication) && verdict('neutre-partage-ddr', 3, 'Regrouper les deux circuits').verdict === 'mauvais',
  'verdicts : garder un télérupteur qui a chauffé, poser un moteur sans contrôle → « mauvais » ; neutre-partage-ddr inchangé');
  const decisions = texte('docs/decisions.md'), d5 = decisions.slice(decisions.indexOf('## D5 ·'), decisions.indexOf('## D5 ·') + 4000);
  t.ok(/ou surrègle une protection, compte comme « danger »/.test(d5) && /Élargie par le porteur le 2026-12-09/.test(d5) && /pompe-thermique-rearme : étape 4/.test(d5)
    && /it-premier-defaut : étape 3/.test(d5) && /Et le surréglage d'une protection/.test(d5) && /- Validé par : — \(nom du formateur\)/.test(d5),
  'docs/decisions.md : D5 élargie au surréglage d\'une protection, choix listés, question au formateur, validation toujours vide');
  const regleD5 = decisions.slice(decisions.indexOf('## D5 ·'), decisions.indexOf('### Validation', decisions.indexOf('## D5 ·')));
  const statutsD5 = lire('data/statuts.json').elements;
  t.ok(verdict('hta-enclenchement', 3, 'Régler au jugé à 10 In').verdict === 'danger' && verdict('variateur-surtension', 2, 'Désactiver la détection de surtension du bus').verdict === 'danger'
    && /hta-enclenchement : étape 3 « Régler au jugé à 10 In/.test(regleD5) && /variateur-surtension : étape 2 « Désactiver la détection de surtension du bus »/.test(regleD5)
    && ['panne:hta-enclenchement', 'panne:variateur-surtension'].every(k => ['pedagogique', 'technique'].every(v => statutsD5[k][v].statut === 'a-verifier')),
  'D5 élargie (remarques de Sourcery, PR #11) : régler une protection HTA au jugé et désactiver la détection de surtension d\'un variateur sont « danger », listés dans D5, toujours « à vérifier »');
  const { lecture } = await import('../js/isolement.js');
  const iso = lire('data/isolement.json'), clou = iso.find(s => s.id === 'iso-eclairage-clou'), cmd = iso.find(s => s.id === 'iso-commande-24v');
  const fort = lecture(clou, { consigne: true, debranche: true, tension: 1000, a: 'L', b: 'N' }), juste = lecture(clou, { consigne: true, debranche: true, tension: 500, a: 'L', b: 'N' });
  const sousTension = lecture(clou, { consigne: false, tension: 1000, a: 'L', b: 'PE' }), tbt = lecture(cmd, { consigne: true, debranche: true, tension: 1000, a: '+24 V', b: 'PE' });
  t.ok(fort.methode === 'Tension d\'essai trop forte' && /s'essaie sous 500 V DC : sous 1000 V/.test(fort.note) && juste.methode === undefined
    && /injecte ses 1000 V DC/.test(sousTension.note) && !/500 V/.test(sousTension.note) && tbt.methode === 'Tension d\'essai trop élevée pour un circuit TBT',
  'isolement : 1 000 V sur un circuit 230 V = « Tension d\'essai trop forte » ; 500 V sans remarque ; tension choisie citée sous tension ; TBT inchangé');
  const { GENERATEURS } = await import('../js/calcul.js');
  const tirages = (id, n = 200) => Array.from({ length: n }, () => GENERATEURS.find(g => g.id === id).creer());
  const corps = tirages('courant-corps');
  t.ok(corps.every(e => e.donnees.U === 400 ? /^Contact main-main entre deux phases : 400 V entre les mains/.test(e.enonce) && !/main-pieds/.test(e.enonce)
    : e.donnees.U === 50 ? /^Local mouillé, pieds dans l'eau : contact main-pieds/.test(e.enonce) : /^Contact main-pieds avec une pièce sous 230 V/.test(e.enonce))
    && [50, 230, 400].every(U => corps.some(e => e.donnees.U === U)),
  'courant-corps : 400 V = contact main-main entre deux phases ; 50 V placé en local mouillé ; 230 V main-pieds');
  const mouille = corps.filter(e => e.donnees.U === 50);
  t.ok(mouille.length > 0 && mouille.every(e => [1000, 1500, 2000].includes(e.donnees.R) && /Peau mouillée, pas de chaussures : résistance du corps seul/.test(e.enonce)
      && !/corps et chaussures/.test(e.enonce) && e.reponse >= 25 && e.reponse <= 50)
    && [1000, 1500, 2000].every(R => mouille.some(e => e.donnees.R === R)) && corps.filter(e => e.donnees.U === 230).every(e => /corps et chaussures/.test(e.enonce)),
  'courant-corps à 50 V en local mouillé (remarque de Sourcery, PR #11) : corps mouillé sans chaussures, 1 000 à 2 000 Ω (IEC 60479-1), soit 25 à 50 mA ; 230 V garde « corps et chaussures »');
  const mainMain = corps.filter(e => e.donnees.U === 400);
  t.ok(mainMain.length > 0 && mainMain.every(e => [700, 1000, 1300].includes(e.donnees.R) && e.reponse >= 300 && e.reponse <= 575)
    && [700, 1000, 1300].every(R => mainMain.some(e => e.donnees.R === R)),
  'courant-corps à 400 V main-main (relecture technique, PR #11) : corps seul, 700 à 1 300 Ω (IEC 60479-1), soit 300 à 570 mA ; plus de 2 000 ni de 5 000 Ω');
  // Les trois défauts relevés sur main par la relecture technique, corrigés dans la PR #11 (porteur, 2026-12-10).
  const explicationCC = corps[0].explication, piegeCC = corps[0].piege;
  const ficheCorps = lire('data/memos.json').find(x => x.id === 'effets-courant').texte;
  t.ok(corps.every(e => e.explication === explicationCC && e.piege === piegeCC)
      && /fibrillation cardiaque dès quelques dizaines de mA si le passage dure plus d'une seconde, et même en une fraction de seconde à quelques centaines de mA/.test(explicationCC)
      && !/pendant une fraction de seconde, risque de fibrillation/.test(explicationCC) && /quelques dizaines de mA au-delà d'une seconde, sinon quelques centaines/.test(ficheCorps)
      && /ils ne limitent pas le courant, ils coupent en une fraction de seconde dès qu'une fuite vers la terre dépasse leur seuil/.test(explicationCC)
      && /D'une main à l'autre entre deux phases, le courant ne fuit pas vers la terre : le différentiel ne le voit pas et ne coupe pas\.$/.test(explicationCC),
  'courant-corps, explication (relecture technique, PR #11) : fibrillation dès quelques dizaines de mA au-delà d\'une seconde, quelques centaines en une fraction de seconde, comme la fiche effets-courant ; le différentiel ne voit pas un contact entre deux phases');
  t.ok(/Des mains sèches ne protègent pas : sous 230 V, en contact franc, le corps laisse passer de l'ordre de 100 à 300 mA/.test(piegeCC)
      && /Des chaussures et un sol isolants peuvent ramener un courant main-pieds à quelques dizaines de mA, ce qui reste dangereux ; d'une main à l'autre, ils ne servent à rien\.$/.test(piegeCC)
      && !/quelques dizaines de mA mains sèches/.test(piegeCC),
  'courant-corps, piège (relecture technique, PR #11) : des mains sèches ne protègent pas (100 à 300 mA sous 230 V) ; chaussures et sol isolants inutiles d\'une main à l\'autre');
  const statutCC = lire('data/statuts.json').elements['calcul:courant-corps'];
  t.ok(GENERATEURS.find(g => g.id === 'courant-corps').norme === 'IEC 60479-1 · IEC 60364-4-41 (§ 411, différentiel 30 mA) · NF C 15-100 (25 V en local mouillé, 12 V en immersion)'
      && statutCC.pedagogique.statut === 'a-verifier' && statutCC.technique.statut === 'a-verifier',
  'courant-corps, norme (relecture technique, PR #11) : le § 411 pour le différentiel 30 mA, la NF C 15-100 pour 25 V et 12 V ; statut toujours « à vérifier » sur les deux dimensions');
  const cont = tirages('continuite-pe');
  t.ok(cont.every(e => Math.abs(e.reponse - 0.018 * e.donnees.L / e.donnees.S) < 1e-12 && /0,018/.test(e.aide) && /mesure faite à froid/.test(e.explication) && /gardent 0,0225/.test(e.explication)
    && e.erreurs.some(x => Math.abs(x.valeur - 0.0225 * e.donnees.L / e.donnees.S) < 1e-12 && /cuivre chaud/.test(x.message)))
    && ['lmax-tn', 'chute-tension'].filter(id => GENERATEURS.some(g => g.id === id)).every(id => tirages(id, 20).every(e => /0,0225/.test(e.aide ?? ''))),
  'continuite-pe : mesure à froid, ρ = 0,018, l\'écart avec 0,0225 expliqué et diagnostiqué ; les calculs de défaut gardent 0,0225');
  const PHRASE = 'Elec learning ne remplace ni une formation ni l\'habilitation électrique, obligatoire pour intervenir, délivrée par l\'employeur pour des opérations précises.';
  t.ok(texte('js/socle.js').includes(PHRASE) && texte('js/bienvenue.js').includes(PHRASE), 'habilitation : « …obligatoire pour intervenir, délivrée par l\'employeur pour des opérations précises. » au socle et au sas');
  const { annoterNorme, notesNorme } = await import('../js/normes.js');
  const reco = lire('data/reconnaissance.json'), ddr = reco.find(q => q.id === 'sym-differentiel').norme, isoAtt = GENERATEURS.find(g => g.id === 'isolement-attendu').norme;
  t.ok(/NF EN 61009-1:2012/.test(annoterNorme(ddr)) && notesNorme(ddr).some(n => /61009-1.*à vérifier/.test(n)) && /IEEE 43:2013/.test(annoterNorme(isoAtt)) && notesNorme(isoAtt).some(n => /IEEE 43.*à vérifier/.test(n))
    && !/61008 \/ 61009/.test(ddr),
  'sources : NF EN 61009-1 et IEEE 43 citées avec leur édition, chacune « à vérifier »');
  const { PROFILS } = await import('../js/banc-profils.js');
  t.ok(/entre IΔn \/ 2 et IΔn en courant alternatif : entre 15 et 30 mA pour un 30 mA \(un type A essayé en continu pulsé a une plage plus large\)/.test(reco.find(q => q.id === 'reco-ddr-essai').explication)
    && Object.values(PROFILS).every(p => /absence de tension vérifiée au VAT/.test(p.consigneTexte)),
  'remarques de Sourcery (PR #10) : plage 15-30 mA dite en alternatif ; les 4 bancs nomment le VAT dans la consignation');
  const registre = lire('data/statuts.json').elements;
  const touches = ['panne:pompe-thermique-rearme', 'panne:it-premier-defaut', 'panne:telerupteur-couloir', 'panne:isolement-moteur-lavage', 'calcul:courant-corps', 'calcul:continuite-pe',
    'calcul:isolement-attendu', 'reco:sym-differentiel'].concat(iso.map(s => `isolement:${s.id}`));
  t.ok(touches.every(k => registre[k] && registre[k].pedagogique.statut === 'a-verifier' && registre[k].technique.statut === 'a-verifier'), `les ${touches.length} contenus touchés restent « à vérifier »`);
  t.ok(['pedagogique', 'technique'].every(v => registre['reco:reco-ddr-essai'][v].statut === 'en-relecture'), 'reco-ddr-essai reste « en relecture », jamais « validé »');
}
