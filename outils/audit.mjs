// Audit d'intégrité normatif et technique de tout le contenu d'Elec learning.
//
//   node outils/audit.mjs        contrôle tout, écrit docs/audit-conformite.md, code de sortie 1 en cas d'anomalie
//
// Vérifie automatiquement :
//   1. Normes     : chaque élément cite une référence ; chaque norme citée a son édition (js/normes.js) ;
//                   règle de citation de la protection contre les chocs (IEC 60364-4-41 § 411, pas « NF C 15-100 § 41x »).
//   2. Calculs    : 200 tirages par générateur : réponse finie et positive, valeur présente dans le calcul posé,
//                   erreurs typiques distinctes de la bonne réponse, explication, piège et risque rédigés.
//   3. Seuils     : mesures d'isolement conformes au tableau de l'IEC 60364-6 (tension d'essai et seuil selon le circuit).
//   4. Sécurité   : « Le risque, en vrai » sur chaque élément ; « Le piège en armoire » sur chaque cas, panne, mesure, calcul.
//   5. Structure  : une seule bonne démarche par étape, embranchements valides, pannes du banc réparables,
//                   démarches de référence (pistes) qui citent des points et des pièces existants.
//   Les tirages aléatoires suivent une graine fixe (GRAINE_AUDIT) : deux exécutions donnent le même rapport.
//   6. Lexique    : définitions de 20 mots au plus ; chaque terme technique du contenu de niveau I (questions, calculs,
//                   cas, pannes du banc, scénarios de dépannage, guide du banc) a sa définition dans js/lexique.js.
//   7. Dépannage  : chaque scénario en 7 étapes est jouable (verifierScenario de js/depannage.js) et ses domaines existent.
// La fonction auditer() est aussi appelée par tests/unitaires.mjs : la CI échoue si le contenu dérive.

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EDITIONS, annoterNorme } from '../js/normes.js';
import { LEXIQUE, termePour } from '../js/lexique.js';
import { GESTES } from '../js/tutoriel-banc.js';
import { IMAGES_COULEURS, TEINTES_SIGNIFIANTES, COULEURS } from '../js/couleurs.js';
import { MODULES } from '../js/modules-donnees.js';
import { moduleDe, MODES_MODULE } from '../js/progression.js';
import { SEUILS } from '../js/seuils.js';
import { controlerStatuts, statutDe, definirStatuts, compterStatuts } from '../js/statuts.js';
import { APPAREILS } from '../js/schema-donnees.js';
import { verifierScenario } from '../js/depannage.js';
import { DOMAINES } from '../js/domaines.js';
import { etatV1, resumeV1, V1 } from './v1.mjs';

const lire = f => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const RISQUE_MIN = 60;

// Codes de normes cités dans une référence (« NF C 15-100 », « IEC 60947-4-1 », « NF EN 61243-3 »…).
const codes = texte => (String(texte ?? '').match(/\b(?:NF EN|NF C|IEC|ISO|UTE C)\s?\d[\d]*(?:[-.]\d+)*/g) ?? []).map(c => c.trim());
// Une base en ligne ou une série (« IEC 60417 », « IEC 60269 ») couvre ses numéros (« IEC 60417-5019 »).
const connue = c => EDITIONS.some(e => c === e.code || (e.libre && c.startsWith(e.code) && /^-\d+$/.test(c.slice(e.code.length))));

// Tension d'essai et seuil d'isolement minimal selon le circuit (IEC 60364-6, tableau 6A).
const tableauIsolement = u => (u <= 50 ? { essai: 250, seuil: 0.5 } : u <= 500 ? { essai: 500, seuil: 1 } : { essai: 1000, seuil: 1 });

// Tirages reproductibles : pendant l'audit, Math.random suit une suite pseudo-aléatoire à graine fixe (mulberry32).
// Les mêmes calculs sont tirés à chaque exécution : le rapport docs/audit-conformite.md ne change que si le contenu change.
export const GRAINE_AUDIT = 20261104;
function aleaFixe(graine) {
  let a = graine >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function auditer() {
  const hasardNormal = Math.random;
  Math.random = aleaFixe(GRAINE_AUDIT);
  try { return await auditerContenu(); } finally { Math.random = hasardNormal; }
}

async function auditerContenu() {
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const { GENERATEURS, estJuste, TOLERANCE } = await import('../js/calcul.js');
  const reco = lire('data/reconnaissance.json');
  const cas = lire('data/pannes.json');
  const iso = lire('data/isolement.json');
  const depannages = lire('data/depannage.json');
  const bancs = readdirSync(new URL('../data/', import.meta.url)).filter(f => /^banc-.*\.json$/.test(f)).sort().map(f => lire(`data/${f}`));

  const lignes = [];      // { famille, id, niveau, norme, controles, anomalies[] }
  const ligne = (famille, id, niveau, norme) => { const l = { famille, id, niveau, norme, controles: 0, anomalies: [] }; lignes.push(l); return l; };
  const verifier = (l, condition, message) => { l.controles++; if (!condition) l.anomalies.push(message); };
  const normes = (l, ref) => {
    verifier(l, ref && ref.trim().length > 0, 'référence normative absente');
    for (const c of codes(ref)) verifier(l, connue(c), `norme « ${c} » sans édition connue (js/normes.js)`);
    verifier(l, !/NF C 15-100 \(§ 41/.test(ref ?? ''), 'protection contre les chocs : citer l\'IEC 60364-4-41 (§ 411), pas la NF C 15-100 § 41x');
  };
  const securite = (l, risque, piege) => {
    verifier(l, (risque ?? '').length >= RISQUE_MIN, `« Le risque, en vrai » absent ou trop court (${(risque ?? '').length} car.)`);
    if (piege !== undefined) verifier(l, (piege ?? '').length >= 40, '« Le piège en armoire » absent ou trop court');
  };

  // ---------- Reconnaissance ----------
  for (const q of reco) {
    const l = ligne('Reconnaissance', q.id, q.niveau, q.norme);
    normes(l, q.norme); securite(l, q.risque);
    verifier(l, q.faux.length === 3 && new Set([q.nom, ...q.faux]).size === 4, 'quatre propositions distinctes');
    verifier(l, q.faux.every(f => q.pourquoiPas?.[f]), 'un « pourquoi pas » par mauvaise réponse');
    verifier(l, q.explication && q.reperage && q.role, 'explication, repérage et rôle rédigés');
    const svg = (() => { try { return readFileSync(new URL(`../${q.image}`, import.meta.url), 'utf8'); } catch { return null; } })();
    verifier(l, svg !== null, `image ${q.image} introuvable`);
    if (svg) verifier(l, ![...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].some(m => !(q.image.includes('sym-moteur') && ['M', '3~'].includes(m[1]))), 'aucune réponse écrite dans l\'image');
    // Daltonisme : une image dont les couleurs portent l'information a sa légende en toutes lettres.
    const teintes = new Set((svg?.match(/#[0-9a-fA-F]{3,6}\b/g) ?? []).map(x => x.toLowerCase()));
    if (svg && TEINTES_SIGNIFIANTES.some(x => teintes.has(x))) verifier(l, !!IMAGES_COULEURS[q.image], `couleurs de ${q.image} sans légende en toutes lettres (js/couleurs.js)`);
  }

  // ---------- Calculs ----------
  for (const g of GENERATEURS) {
    const l = ligne('Calcul', g.id, g.niveau, g.norme);
    normes(l, g.norme);
    const nombres = t => (String(t).match(/-?\d[\d   ]*(?:,\d+)?/g) ?? []).map(x => Number(x.replace(/[   ]/g, '').replace(',', '.'))).filter(Number.isFinite);
    let tirages = 0, valeurs = 0, posee = 0, erreurs = 0, textes = 0;
    for (let i = 0; i < 200; i++) {
      const ex = g.creer();
      tirages++;
      if (ex.explication && ex.piege && ex.solution && !/NaN|undefined|Infinity/.test([ex.enonce, ex.solution, ex.explication, ex.piege].join(' '))) textes++;
      if (ex.choix) { if (ex.choix.includes(ex.reponse)) { valeurs++; posee++; erreurs++; } continue; }
      if (Number.isFinite(ex.reponse) && ex.reponse > 0) valeurs++;
      // La valeur attendue doit apparaître dans le calcul posé (à l'arrondi d'affichage près).
      if (nombres(ex.solution).some(n => Math.abs(n - ex.reponse) <= Math.max(0.011 * Math.abs(ex.reponse), 0.006))) posee++;
      if ((ex.erreurs ?? []).every(e => !estJuste(e.valeur, ex.reponse, ex.tolerance ?? TOLERANCE))) erreurs++;
    }
    verifier(l, valeurs === tirages, `réponse non finie ou négative (${tirages - valeurs} tirages sur ${tirages})`);
    verifier(l, posee === tirages, `valeur attendue absente du calcul posé (${tirages - posee} tirages sur ${tirages})`);
    verifier(l, erreurs === tirages, 'une erreur typique tombe dans la tolérance de la bonne réponse');
    verifier(l, textes === tirages, 'explication, piège ou calcul posé manquant ou mal formé');
    const ex = g.creer();
    securite(l, g.risque, ex.piege);
  }

  // ---------- Cas de panne ----------
  for (const c of cas) {
    const k = c.conclusion;
    const l = ligne('Cas de panne', c.id, c.niveau, k.norme);
    normes(l, k.norme); securite(l, k.risque, k.piege);
    verifier(l, k.cause && k.remede && k.lecon, 'cause, remède et « à retenir » rédigés');
    const ids = new Set(c.etapes.map(e => e.id).filter(Boolean));
    for (const e of c.etapes) {
      verifier(l, e.choix.filter(x => x.verdict === 'bon').length === 1, `une seule bonne démarche (étape « ${e.question} »)`);
      verifier(l, e.choix.every(x => ['bon', 'acceptable', 'mauvais', 'danger'].includes(x.verdict) && x.explication), 'chaque choix a un verdict et une explication');
      verifier(l, e.choix.every(x => !x.vers || ids.has(x.vers)), 'chaque embranchement mène à une étape existante');
      if (e.branche) verifier(l, !!e.choix.find(x => x.verdict === 'bon').vers, 'dans une branche, la bonne démarche rejoint le chemin normal');
    }
  }

  // ---------- Banc de mesure ----------
  const CONTROLES = { 'depart-moteur': ['fu1', 'fu-l1', 'fu-l2', 'fu-l3'], eclairage: ['h1', 'h2'], 'etoile-triangle': ['fu1', 'fu-l1', 'fu-l2', 'fu-l3'], 'tableau-logement': ['lampe'] };
  for (const b of bancs) {
    const noeuds = new Set(b.noeuds.map(n => n.id));
    for (const p of b.pannes) {
      const l = ligne(`Banc · ${b.titre}`, p.id, p.niveau, p.norme);
      normes(l, p.norme); securite(l, p.risque, p.piege);
      verifier(l, [1, 2, 3].includes(p.niveau), 'niveau I, II ou III');
      verifier(l, [...p.ouvre, ...Object.keys(p.resistances ?? {}), ...(p.soudes ?? [])].length > 0
        && [...p.ouvre, ...Object.keys(p.resistances ?? {}), ...(p.soudes ?? [])].every(id => b.composants.some(c => c.repare.includes(id))), 'panne réparable par une pièce du banc');
      for (const s of p.pistes ?? []) {
        if (s.mesure) verifier(l, s.mesure.slice(1).every(n => noeuds.has(n)) && ['hz', 'loz', 'ohm'].includes(s.mesure[0]), `démarche : mesure ${s.mesure.join(' ')} sur des points existants`);
        if (s.remplacer) verifier(l, b.composants.some(c => c.id === s.remplacer), `démarche : pièce « ${s.remplacer} » existante`);
        if (s.controle) verifier(l, CONTROLES[b.id].includes(s.controle), `démarche : contrôle « ${s.controle} » possible`);
        verifier(l, !!s.pourquoi, 'chaque étape de la démarche explique pourquoi');
      }
      verifier(l, (p.pistes ?? []).at(-1)?.essai === true, 'la démarche se termine par un essai');
    }
  }

  // ---------- Mesure d'isolement ----------
  for (const s of iso) {
    const k = s.conclusion;
    const l = ligne('Mesure d\'isolement', s.id, s.niveau, k.norme);
    normes(l, k.norme); securite(l, k.risque, k.piege);
    const attendu = tableauIsolement(s.tensionReseau);
    verifier(l, s.essaiConseille === attendu.essai, `tension d'essai ${s.essaiConseille} V au lieu de ${attendu.essai} V (IEC 60364-6)`);
    verifier(l, s.seuil === attendu.seuil, `seuil ${s.seuil} MΩ au lieu de ${attendu.seuil} MΩ (IEC 60364-6)`);
    verifier(l, s.verdicts.filter(v => v.bon).length === 1, 'une seule bonne conclusion');
    verifier(l, [...s.cles, ...Object.keys(s.mesures)].every(c => c.split('|').every(x => s.points.includes(x)) && c === c.split('|').sort().join('|')), 'mesures clés et valeurs sur des points existants');
    verifier(l, Object.values(s.mesures).every(v => v >= 0) && s.sain > 0, 'valeurs d\'isolement positives');
    if (s.absorption) {
      // Un diélectrique qui se polarise : R monte avec le temps (15 s < 30 s < 1 min ≤ 10 min).
      const a = s.absorption;
      verifier(l, a['15'] < a['30'] && a['30'] < 1 && a['600'] >= 1, 'absorption : la résistance doit croître avec la durée de l\'essai');
      const ip = (Math.round(s.sain * a['600'] * 100) / 100 / s.sain).toFixed(2).replace('.', ',');
      verifier(l, k.cause.includes(`IP ${ip}`), `IP calculé ${ip} absent de la cause`);
    }
    verifier(l, !s.ipRequis || (s.absorption && s.cles.length > 0), 'IP exigé sans absorption ni mesure clé');
  }

  // ---------- Dépannage en 7 étapes ----------
  for (const s of depannages) {
    const k = s.conclusion ?? {};
    const l = ligne('Dépannage', s.id, s.niveau, k.norme);
    normes(l, k.norme); securite(l, k.risque, k.piege);
    for (const a of verifierScenario(s)) verifier(l, false, a);
    l.controles++;
    verifier(l, (s.domaines ?? []).every(d => DOMAINES.some(x => x.id === d)), `domaine inconnu (js/domaines.js) : ${(s.domaines ?? []).join(', ')}`);
  }

  // ---------- Couleurs en toutes lettres ----------
  for (const [image, liste] of Object.entries(IMAGES_COULEURS)) {
    const l = ligne('Couleurs', image.split('/').pop(), null, '');
    verifier(l, liste.length > 0 && liste.every(([c, ou]) => COULEURS[c] && ou), 'légende : couleurs connues (nom et code IEC 60757), position précisée');
    verifier(l, reco.some(q => q.image === image), 'image utilisée par au moins une question');
  }

  // ---------- Lexique ----------
  const motsDe = t => t.split(/\s+/).filter(Boolean).length;
  for (const t of LEXIQUE) {
    const l = ligne('Lexique', t.id, null, '');
    verifier(l, t.terme && t.def && motsDe(t.def) <= 20, `définition de ${motsDe(t.def ?? '')} mots (20 au plus)`);
    verifier(l, LEXIQUE.filter(x => x.id === t.id).length === 1, 'identifiant unique');
    verifier(l, t.motifs.length > 0 && t.motifs.every(m => m.re), 'au moins un motif de recherche');
  }
  // Termes techniques surveillés, cherchés indépendamment du lexique : chacun, s'il apparaît au niveau I, doit y être défini.
  const SURVEILLES = [
    ['LoZ'], ['VAT'], ['TBTS?'], ['BT'], ['HTA'], ['PE'], ['NO'], ['NF(?! ?(?:C|EN|X)\\b)'], ['COM'], ['OL'], ['DDR'], ['aM'], ['gG'],
    ['CAT (?:IV|III|II)'], ['SLT'], ['TT'], ['TN'], ['IT'],
    ['consign\\p{L}*', 'i'], ['contacteurs?', 'i'], ['relais thermiques?', 'i'], ['sectionneurs?', 'i'], ['disjoncteurs?', 'i'],
    ['différentiels?', 'i'], ['sélectivités?', 'i'], ['habilitations?', 'i'], ['bobines?', 'i'], ['fusibles?', 'i'], ['multimètres?', 'i'],
    ['mégohmmètres?', 'i'], ['borniers?', 'i'], ['variateurs?', 'i'], ['fantômes?', 'i'], ['courts?-circuits?', 'i'], ['surcharges?', 'i'],
    ['neutres?', 'i'], ['phases?', 'i']
  ].map(([re, f = '']) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${re})(?![\\p{L}\\p{N}])`, `gu${f}`));
  const corpus = [
    ...reco.filter(q => q.niveau === 1).map(q => [q.id, [q.question, q.nom, ...q.faux, q.explication, q.risque, q.reperage, q.role, ...Object.values(q.pourquoiPas ?? {})]]),
    ...GENERATEURS.filter(g => g.niveau === 1).map(g => [g.id, [g.titre, g.risque, ...Array.from({ length: 30 }, () => { const e = g.creer(); return [e.enonce, e.explication, e.piege, e.solution].join(' '); })]]),
    ...cas.filter(c => c.niveau === 1).map(c => [c.id, [c.titre, c.contexte, ...c.etapes.flatMap(e => [e.situation, e.question, ...e.choix.flatMap(x => [x.texte, x.explication])])]]),
    ...bancs.flatMap(b => b.pannes.filter(p => p.niveau === 1).map(p => [p.id, [p.symptome]])),
    ...depannages.filter(s => s.niveau === 1).map(s => [s.id, [s.titre, s.symptome, ...(s.risques ?? []).flatMap(r => [r.texte, r.pourquoi]), ...(s.hypotheses ?? []).flatMap(h => [h.texte, h.pourquoi]), ...(s.controles ?? []).flatMap(c => [c.texte, c.resultat, c.danger]), ...Object.values(s.conclusion ?? {})]]),
    ['guide-du-banc', GESTES.map(g => g.texte)]
  ];
  const lc = ligne('Lexique', 'couverture-niveau-I', 1, '');
  const manquants = new Set();
  for (const [, textes] of corpus) for (const t of textes.filter(Boolean)) for (const re of SURVEILLES) {
    for (const m of String(t).matchAll(re)) { lc.controles++; if (!termePour(m[0])) manquants.add(m[0]); }
  }
  verifier(lc, manquants.size === 0, `termes de niveau I sans définition : ${[...manquants].join(', ')}`);

  // ---------- Modules (phase 4) : rattachement, objectifs, prérequis (bloquants) ; couverture (signalée) ----------
  const lm = ligne('Modules', 'rattachement-et-structure', 0, '');
  const tousElements = [...reco.map(q => ['reco', q.id]), ...GENERATEURS.map(g => ['calcul', g.id]), ...cas.map(c => ['panne', c.id]),
    ...bancs.flatMap(b => b.pannes.map(p => ['banc', p.id])), ...iso.map(s => ['isolement', s.id]), ...depannages.map(s => ['depannage', s.id])];
  for (const [mode, id] of tousElements) verifier(lm, !!moduleDe(mode, id), `${mode} « ${id} » sans module (js/modules-donnees.js)`);
  const connus = new Set(tousElements.map(([mode, id]) => `${mode}:${id}`));
  for (const m of MODULES) {
    for (const mode of MODES_MODULE) for (const id of m[mode]) verifier(lm, connus.has(`${mode}:${id}`), `module ${m.id} : ${mode} « ${id} » inconnu`);
    verifier(lm, m.objectifs.length >= 2 && m.objectifs.length <= 4 && m.objectifs.every(o => o.startsWith('Je sais')), `module ${m.id} : 2 à 4 objectifs « Je sais… » attendus`);
    verifier(lm, m.prerequis.every(p => MODULES.some(x => x.id === p)), `module ${m.id} : prérequis inconnu`);
  }
  const etatCycle = new Map();
  const enCycle = id => { if (etatCycle.get(id) === 1) return true; if (etatCycle.get(id) === 2) return false; etatCycle.set(id, 1); const r = MODULES.find(m => m.id === id).prerequis.some(enCycle); etatCycle.set(id, 2); return r; };
  verifier(lm, !MODULES.some(m => enCycle(m.id)), 'les prérequis des modules forment un cycle');
  const couverture = MODULES.map(m => ({ id: m.id, titre: m.titre, reco: m.reco.length, calcul: m.calcul.length, panne: m.panne.length, banc: m.banc.length, isolement: m.isolement.length,
    rapides: m.reco.length + m.calcul.length, pratique: m.panne.length + m.banc.length + m.isolement.length + m.depannage.length,
    relecture: m.reco.filter(id => reco.find(q => q.id === id)?.relecture).length + m.panne.filter(id => cas.find(c => c.id === id)?.relecture).length }));
  const seuil = SEUILS.audit.questionsRapides;
  const signalements = couverture.flatMap(c => [
    ...(c.rapides < seuil ? [`${c.id} : ${c.rapides} questions rapides (seuil ${seuil})`] : []),
    ...(c.pratique === 0 ? [`${c.id} : aucun cas, aucune panne de banc, aucune mesure, aucun dépannage`] : [])]);
  // V1 « bâtiment complet » (outils/v1.mjs) : signalée, sans bloquer.
  const pannesBanc = bancs.flatMap(b => b.pannes);
  const memos = lire('data/memos.json');
  const v1 = etatV1(MODULES, (mode, id) => (mode === 'panne' ? cas.find(c => c.id === id) : pannesBanc.find(p => p.id === id))?.niveau,
    id => (Array.isArray(memos) ? memos : memos.memos).some(f => f.id === id));
  // ---------- Statuts des contenus (bloquant) : validé, en relecture, à vérifier ; validation traçable ----------
  const registreStatuts = lire('data/statuts.json').elements;
  const cles = [...tousElements.map(([mode, id]) => `${mode}:${id}`), ...(Array.isArray(memos) ? memos : memos.memos).map(m => `memo:${m.id}`),
    ...APPAREILS.map(a => `appareil:${a.id}`), ...MODULES.map(m => `module:${m.id}`), ...['batiment', 'industrie', 'automate'].flatMap(f => lire(`data/logique-${f}.json`).exercices.map(e => `logique:${e.id}`))];
  const ls = ligne('Statuts', 'registre-des-statuts', 0, '');
  const anomaliesStatuts = controlerStatuts(registreStatuts, cles);
  ls.controles += cles.length * 2;
  ls.anomalies.push(...anomaliesStatuts);
  definirStatuts(registreStatuts);
  const statuts = compterStatuts(cles);
  for (const [mode, id] of tousElements) {
    const element = mode === 'reco' ? reco.find(q => q.id === id) : mode === 'panne' ? cas.find(c => c.id === id) : mode === 'banc' ? bancs.flatMap(b => b.pannes).find(p => p.id === id) : mode === 'depannage' ? depannages.find(x => x.id === id) : null;
    if (element?.relecture) verifier(ls, statutDe(`${mode}:${id}`).global !== 'a-verifier', `${mode} « ${id} » : marqué « relecture » mais « à vérifier » au registre`);
  }

  const relecture = [...reco.filter(q => q.relecture).map(q => `Reconnaissance · ${q.id}`), ...cas.filter(c => c.relecture).map(c => `Cas · ${c.id}`),
    ...bancs.flatMap(b => b.pannes.filter(p => p.relecture).map(p => `Banc · ${b.id} · ${p.id}`)), ...depannages.filter(s => s.relecture).map(s => `Dépannage · ${s.id}`)];

  const anomalies = lignes.flatMap(l => l.anomalies.map(a => `${l.famille} · ${l.id} : ${a}`));
  return { lignes, anomalies, controles: lignes.reduce((t, l) => t + l.controles, 0), couverture, signalements, relecture, statuts, v1 };
}

function rapport({ lignes, anomalies, controles, couverture, signalements, relecture, statuts, v1 }) {
  const R = ['', 'I', 'II', 'III'];
  const familles = [...new Set(lignes.map(l => l.famille))];
  const cellule = s => String(s ?? '').replace(/\|/g, '\\|');
  return `# Audit d'intégrité normatif et technique

*Généré par \`node outils/audit.mjs\` (aussi exécuté par la CI à chaque envoi) : ne pas modifier à la main.*

**${lignes.length} éléments, ${controles} contrôles automatiques, ${anomalies.length} anomalie${anomalies.length > 1 ? 's' : ''}.**

| Famille | Éléments | Contrôles | Anomalies |
|---|---|---|---|
${familles.map(f => { const L = lignes.filter(l => l.famille === f); return `| ${f} | ${L.length} | ${L.reduce((t, l) => t + l.controles, 0)} | ${L.reduce((t, l) => t + l.anomalies.length, 0)} |`; }).join('\n')}

## Ce qui est contrôlé

1. **Normes** : chaque élément cite une référence ; chaque norme citée a son édition (\`js/normes.js\`) ; la protection
   contre les chocs électriques se cite dans l'IEC 60364-4-41 (§ 411), les autres paragraphes dans la NF C 15-100 (édition à vérifier avec le formateur).
2. **Calculs** : 200 tirages par type de calcul : réponse finie et positive, valeur retrouvée dans le calcul posé, erreurs
   typiques distinctes de la bonne réponse, explication et piège rédigés. Les valeurs elles-mêmes sont recalculées par
   une formule indépendante dans \`tests/non-regression.mjs\` (300 tirages).
3. **Seuils** : mesures d'isolement conformes à l'IEC 60364-6 (250 V DC et 0,5 MΩ en TBT ; 500 V DC et 1 MΩ jusqu'à 500 V ;
   1 000 V DC et 1 MΩ au-delà).
4. **Sécurité** : « Le risque, en vrai » sur chaque élément, « Le piège en armoire » sur chaque cas, panne, mesure et calcul.
5. **Structure** : une seule bonne démarche par étape, embranchements valides, pannes du banc réparables, démarches de
   référence cohérentes avec le circuit.
6. **Lexique** : chaque définition tient en 20 mots ; chaque terme technique du contenu de niveau I (questions, calculs,
   cas, pannes du banc, guide du banc) a sa définition dans \`js/lexique.js\`.

${anomalies.length ? `## Anomalies\n\n${anomalies.map(a => `- ${a}`).join('\n')}\n` : ''}
## Couverture module × mode

Seuil (js/seuils.js) : ${SEUILS.audit.questionsRapides} questions rapides (reconnaissance + calculs) par module. Signalé, sans bloquer la mise en ligne.

| Module | Titre | Reco. | Calculs | Rapides | Cas | Banc | Isolement | En relecture |
|---|---|---:|---:|---:|---:|---:|---:|---:|
${couverture.map(c => `| ${c.id} | ${cellule(c.titre)} | ${c.reco} | ${c.calcul} | ${c.rapides < SEUILS.audit.questionsRapides ? `**${c.rapides}**` : c.rapides} | ${c.panne} | ${c.banc} | ${c.isolement} | ${c.relecture} |`).join('\n')}

${signalements.length ? `**Signalements (non bloquants)** :\n\n${signalements.map(s => `- ${s}`).join('\n')}\n` : 'Aucun signalement.\n'}
## V1 · bâtiment complet (outils/v1.mjs)

Par module du socle et de l'habitat : au moins ${V1.reco} questions de reconnaissance, ${V1.depannage} dépannages (cas de panne ou banc) dont un de niveau I ou II, ${V1.memos} fiche mémo. **${resumeV1(v1).replace(/ \(manque.*$/, '')}.**

| Module | Reco. | Dépannages | Dont niveau I-II | Mémos | Manque |
|---|---:|---:|---:|---:|---|
${v1.map(e => `| ${e.id} | ${e.reco} | ${e.depannage} | ${e.facile} | ${e.memos} | ${e.complet ? '✔' : e.manque.join(', ')} |`).join('\n')}

## Statuts de validation (data/statuts.json)

${statuts.valide} validé${statuts.valide > 1 ? 's' : ''} · ${statuts['en-relecture']} en relecture · ${statuts['a-verifier']} à vérifier. Aucun contenu n'est présenté comme validé sans une validation humaine nommée et datée.

## Contenu en relecture

${relecture.length} élément${relecture.length > 1 ? 's' : ''} nouveau${relecture.length > 1 ? 'x' : ''}, affiché${relecture.length > 1 ? 's' : ''} « En relecture » dans l'app, à valider avec le formateur :

${relecture.map(r => `- ${r}`).join('\n')}

## Détail

| Famille | Identifiant | Niv. | Référence (édition) | Contrôles | État |
|---|---|---|---|---|---|
${lignes.map(l => `| ${l.famille} | \`${l.id}\` | ${R[l.niveau] ?? '—'} | ${cellule(annoterNorme(l.norme))} | ${l.controles} | ${l.anomalies.length ? '✘' : '✔'} |`).join('\n')}
`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = await auditer();
  writeFileSync(new URL('../docs/audit-conformite.md', import.meta.url), rapport(r));
  console.log(`docs/audit-conformite.md : ${r.lignes.length} éléments, ${r.controles} contrôles, ${r.anomalies.length} anomalie(s).`);
  r.anomalies.forEach(a => console.log(`  ✘ ${a}`));
  if (r.signalements.length) console.log(`Signalements (non bloquants) : ${r.signalements.join(' ; ')}`);
  console.log(`V1 bâtiment : ${resumeV1(r.v1)}`);
  console.log(`Contenu en relecture : ${r.relecture.length} élément(s). Statuts : ${r.statuts.valide} validé(s), ${r.statuts['en-relecture']} en relecture, ${r.statuts['a-verifier']} à vérifier.`);
  process.exit(r.anomalies.length ? 1 : 0);
}
