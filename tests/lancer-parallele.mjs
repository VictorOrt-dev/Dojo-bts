// Lance les suites de tests d'Elec learning en parallèle (audit du 6 décembre 2026, point B1).
//
//   node tests/lancer-parallele.mjs                       toutes les suites, autant de processus que de cœurs
//   node tests/lancer-parallele.mjs --jobs=2 banc sas     deux suites, deux processus au plus
//
// Chaque suite tourne dans son propre processus « node tests/lancer.mjs <suite> », avec son serveur et son Chromium :
// le même code que le lancement en série et que la CI. Ce lanceur ne fait que répartir les suites entre les processus
// (les plus longues d'abord), puis il réimprime leurs journaux dans l'ordre habituel de tests/lancer.mjs, et le bilan au
// même format. Les vérifications sont donc exactement les mêmes, et .claude/skills/etape-lot/comparer.mjs compare ce
// journal à celui d'un lancement en série.
// Une suite dont le processus s'arrête sans bilan cohérent compte comme un échec : plantage, Playwright introuvable, ou
// bilan contredit par le journal ou par le code de sortie.
// Code de sortie : 0 si tout passe, 1 en cas d'échec, 2 si l'usage est incorrect.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

export const LANCEUR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'lancer.mjs');

// Les plus longues d'abord : la durée totale ne descend pas sous celle de la plus longue, autant la démarrer tout de
// suite. Suites de 20 s et plus, mesurées le 9 décembre 2026 (4 processus sur 4 cœurs) : banc 163 s, non-regression
// 120 s, architecture 35 s, ergonomie 31 s, migration 27 s, lancement 26 s, reprise 25 s ; les autres, de 3 à 23 s.
// Cet ordre ne change que la durée totale, jamais les vérifications ni l'ordre du journal.
export const LES_PLUS_LONGUES = ['banc', 'boutons-exercices', 'non-regression', 'boutons', 'architecture', 'ergonomie', 'migration', 'lancement', 'reprise'];

/** Noms des suites, dans l'ordre du journal, lus dans tests/lancer.mjs lui-même (option --liste). */
export function listeDesSuites(lanceur = LANCEUR) {
  return JSON.parse(execFileSync(process.execPath, [lanceur, '--liste'], { encoding: 'utf8' }));
}

/** Ordre de lancement : les plus longues d'abord, puis les autres dans l'ordre du journal. */
export function ordreDeLancement(noms, longues = LES_PLUS_LONGUES) {
  return [...longues.filter(n => noms.includes(n)), ...noms.filter(n => !longues.includes(n))];
}

const BILAN = /^(\d+) vérifications? réussies?, (\d+) échecs? \(\d+ s\)\.$/;
const OK = /^\s*✔\s/;
const KO = /^\s*✘\s/;

/**
 * Lit la sortie standard de « node tests/lancer.mjs <suite> » et son code de sortie.
 * journal : la sortie sans le bilan de la suite (ce lanceur refait le bilan de l'ensemble).
 * complet : le bilan existe et il est cohérent, c'est-à-dire qu'il annonce autant de ✔ et de ✘ que le journal en
 * contient, avec le code 0 sans échec et 1 avec. Sinon, la suite compte comme interrompue.
 * @returns {{ journal: string, reussis: number, echecs: string[], bilan: boolean, complet: boolean }}
 */
export function lireSortie(sortie, code) {
  const lignes = sortie.split('\n');
  const i = lignes.findLastIndex(l => BILAN.test(l));
  const avant = i < 0 ? lignes : lignes.slice(0, i);
  const journal = avant.join('\n').replace(/\n+$/, '');
  const reussis = avant.filter(l => OK.test(l)).length;
  const echecs = avant.filter(l => KO.test(l)).map(l => l.replace(KO, ''));
  if (i < 0) return { journal, reussis, echecs, bilan: false, complet: false };
  const [, r, e] = lignes[i].match(BILAN).map(Number);
  return { journal, reussis, echecs, bilan: true, complet: r === reussis && e === echecs.length && code === (e ? 1 : 0) };
}

const enfants = new Set();

// Node 18 et plus (prérequis du README) : ni Promise.withResolvers (Node 22), ni os.availableParallelism avant 18.14.
const coeurs = () => os.availableParallelism?.() ?? os.cpus().length;
const differee = () => { let resolve; const promise = new Promise(r => { resolve = r; }); return { promise, resolve }; };

/** Lance « node <lanceur> <nom> » et attend sa fin : sorties standard et d'erreur séparées, code, signal, durée. */
function lancerSuite(nom, lanceur) {
  return new Promise(resolve => {
    const debut = Date.now();
    const enfant = spawn(process.execPath, [lanceur, nom], { stdio: ['ignore', 'pipe', 'pipe'] });
    enfants.add(enfant);
    let sortie = '';
    let erreurs = '';
    enfant.stdout.setEncoding('utf8').on('data', d => { sortie += d; });
    enfant.stderr.setEncoding('utf8').on('data', d => { erreurs += d; });
    const fin = (code, signal) => {
      enfants.delete(enfant);
      resolve({ sortie, erreurs, code, signal, duree: Math.round((Date.now() - debut) / 1000) });
    };
    enfant.on('error', e => { erreurs += `${e.message}\n`; fin(null, null); });
    enfant.on('close', fin);
  });
}

/**
 * Lance les suites `noms` avec `jobs` processus au plus, puis écrit leurs journaux dans l'ordre de `noms` (chacun dès
 * que lui et ceux d'avant sont finis), et enfin le bilan au format de tests/lancer.mjs.
 * @returns {Promise<number>} code de sortie : 0 si tout passe, 1 sinon
 */
export async function executer(liste, { jobs = coeurs(), lanceur = LANCEUR, longues = LES_PLUS_LONGUES, ecrire = s => process.stdout.write(s) } = {}) {
  const debut = Date.now();
  const noms = [...new Set(liste)];
  const attente = new Map(noms.map(n => [n, differee()]));
  const file = ordreDeLancement(noms, longues);
  const ouvrier = async () => {
    for (let nom = file.shift(); nom !== undefined; nom = file.shift()) attente.get(nom).resolve(await lancerSuite(nom, lanceur));
  };
  const ouvriers = Array.from({ length: Math.max(1, Math.min(jobs, noms.length)) }, ouvrier);

  ecrire(`Lancement en parallèle : ${noms.length} suite${noms.length > 1 ? 's' : ''}, ${ouvriers.length} processus au plus (node tests/lancer.mjs <suite> dans chacun).\n`);
  let reussis = 0;
  const echecs = [];
  const durees = [];
  for (const nom of noms) {
    const { sortie, erreurs, code, signal, duree } = await attente.get(nom).promise;
    const r = lireSortie(sortie, code);
    let journal = r.journal;
    if (erreurs.trim()) journal += `\n${erreurs.replace(/\n+$/, '')}`;
    reussis += r.reussis;
    echecs.push(...r.echecs);
    if (!r.complet) {
      const message = `${nom} interrompue : ${r.bilan ? 'bilan contredit par le journal ou le code de sortie' : 'processus arrêté sans bilan'} (${signal ? `signal ${signal}` : `code ${code}`})`;
      journal += `\n  ✘ ${message}`;
      echecs.push(message);
    }
    ecrire(`${journal}\n`);
    durees.push([nom, duree]);
  }
  await Promise.all(ouvriers);

  const duree = Math.round((Date.now() - debut) / 1000);
  ecrire(`\nDurée de chaque suite : ${durees.sort((a, b) => b[1] - a[1]).map(([n, d]) => `${n} ${d} s`).join(', ')}.\n`);
  ecrire(`\n${reussis} vérification${reussis > 1 ? 's' : ''} réussie${reussis > 1 ? 's' : ''}, ${echecs.length} échec${echecs.length > 1 ? 's' : ''} (${duree} s).\n`);
  if (echecs.length) {
    ecrire(`\nÉCHECS :\n${echecs.map(m => `  ✘ ${m}\n`).join('')}`);
    return 1;
  }
  ecrire('TOUS LES TESTS PASSENT\n');
  return 0;
}

// Lancé directement (et non importé par la suite « outillage », qui le teste) : chemins réels comparés, pour qu'un lien
// symbolique vers le dépôt ne fasse pas sauter le lancement.
const reel = f => { try { return fs.realpathSync(f); } catch { return path.resolve(f); } };
if (process.argv[1] && reel(process.argv[1]) === reel(fileURLToPath(import.meta.url))) {
  const args = process.argv.slice(2);
  const options = args.filter(a => a.startsWith('--'));
  const demandees = args.filter(a => !a.startsWith('--'));
  const jobs = options.length === 1 && /^--jobs=[1-9]\d*$/.test(options[0]) ? Number(options[0].slice(7)) : options.length ? NaN : coeurs();
  if (Number.isNaN(jobs)) {
    console.error(`Option inconnue : ${options.join(' ')}. Seule option : --jobs=<nombre de processus>.`);
    process.exit(2);
  }
  const SUITES = listeDesSuites();
  const inconnues = demandees.filter(n => !SUITES.includes(n));
  if (inconnues.length) {
    console.error(`Suite inconnue : ${inconnues.join(', ')}. Suites disponibles : ${SUITES.join(', ')}.`);
    process.exit(2);
  }
  for (const s of ['SIGINT', 'SIGTERM']) {
    process.on(s, () => { for (const e of enfants) e.kill('SIGTERM'); process.exit(s === 'SIGINT' ? 130 : 143); });
  }
  process.exitCode = await executer(demandees.length ? demandees : SUITES, { jobs });
}
