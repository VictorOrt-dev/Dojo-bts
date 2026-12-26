// Dossier de relecture pour un formateur : tout ce que l'app montre sur les modules demandés, avec des cases à cocher.
// Hors de l'app : ni servi, ni publié. Il ne valide rien ; le registre des statuts n'est jamais touché ici.
//
//   node outils/dossier-relecture.mjs <dossier de sortie> S02 S03
//     → relecture-S02-S03-imprimer.pdf (A4) et relecture-S02-S03-telephone.pdf (page étroite, gros caractères)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MODULES } from '../js/modules-donnees.js';
import { GENERATEURS } from '../js/calcul.js';
import { annoterNorme } from '../js/normes.js';
import { markdown } from '../js/memos.js';
import { esc } from '../js/util.js';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));

// Questions précises au relecteur : doutes notés dans docs/doutes-contenu.md. Des questions, jamais des affirmations.
export const POINTS = {
  'reco:reco-cat-tgbt': ['Juste en aval du disjoncteur de branchement : CAT IV est-il exigé, ou CAT III suffit-il ? La question 2 et la fiche rangent les tableaux de distribution en CAT III, et le « rôle » parle ici du TGBT.'],
  'reco:reco-epi-vat': ['Gants, écran et tenue : est-ce la bonne liste pour une VAT en 400 V ? Est-elle la même quelle que soit l\'armoire ?'],
  'reco:reco-domaine-hta': ['Faut-il citer aussi le Code du travail (R. 4226-2) ?'],
  'reco:reco-habilitation-bs': ['Une personne BS peut-elle « consigner », ou faut-il un autre mot (mise hors tension pour son propre compte) ?', 'Manque-t-il une limite importante du BS (tension, courant, type de circuit) ?'],
  'calcul:courant-corps': ['Seuils et résistances du corps cités de mémoire : sont-ils conformes à l\'IEC 60479-1:2018 ?', 'Les 25 V (local mouillé) et 12 V (immersion) sont-ils bien attribués à la NF C 15-100 ?'],
  'panne:victime-electrisation': ['La conduite à tenir est-elle celle qu\'on enseigne aujourd\'hui (ordre des gestes, brûlure, examen médical) ? Quelle référence citer en plus de la NF C 18-510 ?'],
  'memo:domaines-tension': ['Le résumé des symboles d\'habilitation est-il assez juste pour un débutant, sans être trompeur ?'],
  'memo:effets-courant': ['Faut-il ajouter qu\'un contact d\'une main à l\'autre, entre deux phases, n\'est pas vu par le différentiel ?'],
  'reco:reco-consignation-identification': ['L\'ordre et le nom des étapes sont-ils ceux de la NF C 18-510:2012+A1:2020 ?'],
  'reco:reco-vat-essai-source': ['La source connue doit-elle être du même domaine de tension que l\'ouvrage ? Un essai sur 230 V suffit-il pour une VAT en 400 V ?'],
  'reco:reco-vat-points': ['Faut-il rappeler ici que ce geste est réservé à une personne habilitée ?'],
  'panne:consignation-contacteur': ['Une personne BR peut-elle consigner pour elle-même dans ce cas ?', 'Étape 4 : la règle donnée pour la mise à la terre et en court-circuit en BT est-elle exacte ?'],
  'panne:vat-procedure': ['Étape 3 : la bonne réponse est « Celui qui a consigné, après ton avis de fin de travail ». Or c\'est « toi » qui consignes depuis l\'étape 1. Est-ce cohérent pour un BR ?'],
  'panne:double-source': ['Étape 2 : arrêter l\'onduleur par son écran, ou débrancher seulement sa batterie, est classé « Faux ». Faut-il le classer « Dangereux » ?', 'L\'habilitation de celui qui intervient n\'est pas dite : faut-il l\'ajouter ?'],
  'memo:consignation': ['Mise à la terre et en court-circuit : « en BT, seulement s\'il y a risque » et « en HTA, toujours ». Est-ce exact ?']
};

const VERDICTS = { bon: 'Bonne réponse', acceptable: 'Acceptable', mauvais: 'Faux', danger: 'Dangereux' };
const NOMS = { reco: 'Question', calcul: 'Calcul', panne: 'Cas de panne', memo: 'Fiche mémo' };
const CLES = { reco: 'reco', calcul: 'calcul', panne: 'panne', memos: 'memo' };

const ligne = (nom, texte) => (texte ? `<p><b>${nom}.</b> ${esc(texte)}</p>` : '');
const norme = texte => ligne('Norme citée', annoterNorme(texte));
const choix = (verdict, texte, pourquoi) => `<li class="${verdict}"><p><span class="verdict">${VERDICTS[verdict]}</span> <b>${esc(texte)}</b></p>${pourquoi ? `<p>${esc(pourquoi)}</p>` : ''}</li>`;
const image = f => `<img alt="" src="data:image/svg+xml;base64,${fs.readFileSync(path.join(RACINE, f)).toString('base64')}">`;

function question(q) {
  return `<div class="enonce">${image(q.image)}<p class="question">${esc(q.question)}</p></div>
    <ul>${choix('bon', q.nom)}${q.faux.map(f => choix('mauvais', f, q.pourquoiPas[f])).join('')}</ul>
    ${ligne('Explication', q.explication)}${ligne('Repérage', q.reperage)}${ligne('Rôle', q.role)}${ligne('Risque', q.risque)}${norme(q.norme)}`;
}

// Un calcul tire ses valeurs au hasard : un exemple par énoncé différent (nombres mis à part), et tous les résultats possibles.
function calcul(g) {
  const tirages = new Map(), exemples = new Map();
  for (let i = 0; i < 400; i++) {
    const c = g.creer();
    tirages.set(c.solution, c);
    const forme = c.enonce.replace(/[\d\s]+/g, '#');
    if (!exemples.has(forme) || c.solution < exemples.get(forme).solution) exemples.set(forme, c);
  }
  const trier = m => [...m.values()].sort((a, b) => a.solution.localeCompare(b.solution, 'fr', { numeric: true }));
  const un = trier(exemples)[0];
  return `${trier(exemples).map(c => `<p class="question">${esc(c.enonce)}</p>`).join('')}
    <p><b>Résultats possibles.</b></p><ul>${trier(tirages).map(c => `<li>${esc(c.solution)}</li>`).join('')}</ul>
    ${ligne('Explication', un.explication)}${ligne('Piège', un.piege)}${ligne('Risque', g.risque)}${norme(g.norme)}`;
}

function cas(p) {
  const c = p.conclusion;
  return `${ligne('Contexte', p.contexte)}${p.etapes.map((e, i) => `<h4>Étape ${i + 1}</h4><p>${esc(e.situation)}</p><p class="question">${esc(e.question)}</p>
      <ul>${e.choix.map(x => choix(x.verdict, x.texte, x.explication)).join('')}</ul>`).join('')}
    <h4>Conclusion</h4>${ligne('Cause', c.cause)}${ligne('Remède', c.remede)}${ligne('Leçon', c.lecon)}${ligne('Piège', c.piege)}${ligne('Risque', c.risque)}${norme(c.norme)}`;
}

const CASE = '<span class="case"></span>';
const avis = `<div class="avis"><p><b>Technique et sécurité :</b> ${CASE} juste ${CASE} à corriger ${CASE} dangereux</p>
  <p><b>Pour un débutant :</b> ${CASE} clair ${CASE} à reprendre</p><p>Remarque :</p><div class="trait"></div><div class="trait"></div></div>`;

/** Page HTML complète, et la liste des contenus dans l'ordre du dossier. */
export function construire(idsModules) {
  const R = lire('data/reconnaissance.json'), P = lire('data/pannes.json'), F = lire('data/memos.json');
  const parId = (liste, id) => liste.find(x => x.id === id);
  const modules = idsModules.map(id => MODULES.find(m => m.id === id) ?? (() => { throw new Error(`Module inconnu : ${id}`); })());
  const contenus = [];
  const corps = modules.map(m => {
    const autres = ['banc', 'isolement', 'depannage', 'logique'].filter(k => m[k]?.length);
    if (autres.length) throw new Error(`${m.id} : ${autres.join(', ')} non pris en charge. Un dossier incomplet ferait croire que tout a été relu.`);
    return `<section><h2>${m.id} · ${esc(m.titre)}</h2><p>Objectifs montrés à l'apprenant :</p><ul class="objectifs">${m.objectifs.map(o => `<li>${esc(o)}</li>`).join('')}</ul></section>
    ${Object.entries(CLES).flatMap(([champ, mode]) => m[champ].map(id => {
      const cle = `${mode}:${id}`;
      contenus.push(cle);
      const [titre, html] = mode === 'reco' ? ['', question(parId(R, id))]
        : mode === 'calcul' ? [parId(GENERATEURS, id).titre, calcul(parId(GENERATEURS, id))]
          : mode === 'panne' ? [parId(P, id).titre, cas(parId(P, id))]
            : [parId(F, id).titre, markdown(parId(F, id).texte)];
      return `<article><h3><span class="numero">${contenus.length}</span> ${NOMS[mode]}${titre ? ` · ${esc(titre)}` : ''} <code>${id}</code></h3>${html}
        ${POINTS[cle] ? `<div class="points"><p><b>À regarder en particulier</b></p><ul>${POINTS[cle].map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}${avis}</article>`;
    })).join('')}`;
  }).join('');
  const n = contenus.length;
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><title>Dossier de relecture ${idsModules.join(' et ')}</title><style>${STYLE}</style>
  <header><p class="sur">Elec learning · dossier de relecture</p><h1>${modules.map(m => esc(m.titre)).join('<br>')}</h1>
    <p>Elec learning est une application gratuite pour apprendre le métier d'électricien, du débutant complet à l'industrie :
      <b>victorort-dev.github.io/Dojo-bts</b>. Ce dossier contient ${n} contenus, avec les textes que lit l'apprenant.</p>
    <p><b>Ils ont été rédigés avec l'aide d'une IA et aucun professionnel ne les a encore relus.</b> C'est tout l'objet de votre relecture.</p>
    <h2>Comment faire</h2>
    <ul><li><b>Deux avis par contenu</b> : la technique et la sécurité, puis la clarté pour un débutant. Donnez seulement celui qui relève de votre métier.</li>
      <li><b>Le plus important</b> : une phrase qui pourrait faire croire à tort qu'on est en sécurité. Cochez « dangereux », même en cas de doute.</li>
      <li><b>« À regarder en particulier »</b> signale nos propres doutes. Il peut y avoir d'autres erreurs ailleurs.</li>
      <li><b>Sur téléphone</b>, répondez simplement avec les numéros : « 1 à 6 justes ; 7 à corriger : … ».</li>
      <li>Rien n'oblige à tout faire : une partie relue est déjà utile.</li></ul>
    <p>Dans les cas de panne, « Faux » et « Dangereux » reprennent le classement de l'app : vérifiez-le aussi. Un choix « dangereux » compte comme une erreur de sécurité, que l'apprenant doit refaire juste.</p></header>
  ${corps}
  <article class="fin"><h2>Pour finir</h2>
    <p>Contenus relus (numéros) :</p><div class="trait"></div>
    <p>Un sujet important manque-t-il pour un débutant ?</p><div class="trait"></div><div class="trait"></div>
    <p>Nom et prénom :</p><div class="trait"></div><p>Métier, qualification ou habilitation :</p><div class="trait"></div><p>Date :</p><div class="trait"></div>
    <p>${CASE} J'accepte que mon nom et la date de relecture soient inscrits dans le registre de l'application, <b>qui est public sur Internet</b>.</p>
    <p>${CASE} Je préfère rester anonyme : mes corrections servent, mais les contenus restent signalés comme non validés dans l'application.</p>
    <p>Merci pour votre temps.</p></article></html>`;
  // Espaces insécables : aucun guillemet ni signe de ponctuation seul en début de ligne.
  return { html: html.replace(/ (?=[»:;?!])/g, '\u00A0').replace(/« /g, '«\u00A0'), contenus };
}

const STYLE = `
  @page{margin:14mm 13mm 16mm}
  *{box-sizing:border-box}body{font:10.5pt/1.45 "Liberation Sans",Arial,sans-serif;color:#111;margin:0}
  h1{font-size:19pt;line-height:1.2;margin:2mm 0 5mm}h2{font-size:14pt;margin:6mm 0 2mm;break-after:avoid}h3{font-size:11.5pt;margin:0 0 2mm;break-after:avoid}h4{margin:4mm 0 1mm;break-after:avoid}
  p{margin:0 0 1.8mm;orphans:2;widows:2}ul{margin:0 0 2.5mm;padding-left:5mm}li{margin-bottom:1mm}
  .sur{color:#555}header{break-after:page}section{break-before:auto;break-after:avoid;border-bottom:2px solid #111;margin-bottom:5mm}
  article{border-top:1px solid #999;padding-top:4mm;margin-bottom:7mm}section+article{border-top:0}
  .numero{display:inline-block;min-width:7mm;padding:0 1.5mm;background:#111;color:#fff;text-align:center;border-radius:1mm}
  code{font-size:8pt;color:#555;font-weight:400;overflow-wrap:anywhere}
  .enonce{display:flex;gap:4mm;align-items:center;break-inside:avoid;margin-bottom:2mm}.enonce img{width:30mm;border:1px solid #ccc;flex:none}
  .question{font-weight:700}li.bon,li.acceptable,li.mauvais,li.danger{list-style:none;margin-left:-5mm;padding-left:3mm;border-left:3px solid #aaa;break-inside:avoid}
  li p{margin:0}li.bon{border-color:#111}li.danger{border-left-style:double;border-left-width:5px;border-color:#111}
  .verdict{font-size:8pt;font-weight:700;border:1px solid #111;border-radius:1mm;padding:0 1mm;white-space:nowrap}li.bon .verdict{background:#111;color:#fff}
  .points{background:#eee;padding:2.5mm 3mm .5mm;margin:3mm 0;break-inside:avoid}.memo-regle{border-left:3px solid #111;padding-left:3mm}
  .avis{border:1.5px solid #111;padding:2.5mm 3mm 3mm;margin-top:3mm;break-inside:avoid}.case{display:inline-block;width:3.6mm;height:3.6mm;border:1.2px solid #111;vertical-align:-.5mm;margin-left:2.5mm}
  .trait{border-bottom:1px solid #888;height:7mm;margin-bottom:1mm}.fin{break-before:page;border:0}.fin .case{margin-left:0}`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [sortie, ...ids] = process.argv.slice(2);
  if (!sortie || !ids.length) { console.error('Usage : node outils/dossier-relecture.mjs <dossier de sortie> S02 S03'); process.exit(1); }
  const { html, contenus } = construire(ids);
  fs.mkdirSync(sortie, { recursive: true });
  const { createRequire } = await import('node:module');
  const { chromium } = createRequire(import.meta.url)('playwright');
  const navigateur = await chromium.launch();
  const page = await navigateur.newPage();
  await page.setContent(html);
  const pied = '<div style="font-size:8px;width:100%;text-align:center;color:#555"><span class="pageNumber"></span> / <span class="totalPages"></span></div>';
  for (const [nom, format] of [['imprimer', { format: 'A4' }], ['telephone', { width: '105mm', height: '210mm', margin: { top: '7mm', bottom: '12mm', left: '6mm', right: '6mm' } }]]) {
    if (nom === 'telephone') await page.addStyleTag({ content: '@page{margin:7mm 6mm 12mm}.enonce{display:block}h1{font-size:16pt}' });
    const f = path.join(sortie, `relecture-${ids.join('-')}-${nom}.pdf`);
    await page.pdf({ path: f, ...format, printBackground: true, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: pied });
    console.log(f);
  }
  await navigateur.close();
  console.log(`${contenus.length} contenus, ${html.replace(/<style>.*?<\/style>|<[^>]+>/gs, ' ').split(/\s+/).length} mots.`);
}
