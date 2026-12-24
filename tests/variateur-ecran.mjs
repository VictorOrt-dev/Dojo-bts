// P21 A, à l'écran : « Coupé n'est pas déchargé » (js/variateur-ecran.js). Les règles sont vérifiées par tests/variateur.mjs ;
// ici, ce que l'apprenant voit et ce qui est enregistré : un tirage que rien n'annonce, une tension jamais donnée pendant
// l'exercice (texte, étiquettes pour lecteur d'écran, attributs), l'erreur de sécurité dans « Mes erreurs », le refaire.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE } from './outils.mjs';

const ID = 'variateur-ventilateur';
const CLE = 'elec-learning:v1';

export default async function ({ t, url: U, navigateur }) {
  const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
  const s = JSON.parse(lire('data/depannage.json')).find(x => x.id === ID);
  const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'formation' });
  // Le hasard sous contrôle : la page tire l'état de l'appareil en premier, puis la durée de l'étiquette (0.3 → 10 min).
  await p.addInitScript(() => { window.__suite = []; const vrai = Math.random; Math.random = () => (window.__suite.length ? window.__suite.shift() : vrai()); });
  await p.clock.install();
  const lu = async () => JSON.parse(await p.evaluate(c => localStorage.getItem(c), CLE) ?? '{}');
  const suivi = async () => (await lu()).stats?.depannage?.elements?.[ID];
  const texte = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  const PANNE = 0.1, SAIN = 0.9;
  // Navigation par hash : l'écran d'avant est quitté d'abord, l'exercice est attendu neuf (montre à 09:40).
  const neuf = () => p.waitForFunction(() => document.querySelector('.var-montre strong')?.textContent === '09:40');
  const ouvrir = async etat => {
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes');
    await p.evaluate(v => { window.__suite = [v, 0.3]; }, etat);
    await p.goto(U + `#/entrainement/depannage?s=${ID}`); await neuf();
  };
  // Tout ce que l'écran donne à lire, à voir ou à entendre : textes, et tous les attributs.
  const tout = () => p.evaluate(() => [...document.querySelectorAll('#vue, #vue *')]
    .concat([...document.querySelectorAll('body > :not(#vue) [role="status"], body > [role="status"], [aria-live]')].filter(x => !x.matches('.felicitation, .insigne-obtenu')))   // un insigne obtenu avant s'efface tout seul
    .flatMap(el => [...[...el.childNodes].filter(n => n.nodeType === 3).map(n => n.nodeValue), ...[...el.attributes].filter(a => a.name !== 'd').map(a => a.value)]).join('\n').replace(/[^\S\n]/g, ' '));   // d : le tracé d'un dessin SVG
  const vus = [];
  const noter = async () => { vus.push(await tout()); };
  const LIEU = { arreter: 'armoire', separer: 'armoire', condamner: 'armoire', identifier: 'armoire', tester: 'mesure', arrivee: 'mesure', bus: 'mesure' };
  const toucher = sel => p.$eval(sel, b => b.click());   // sans attendre l'immobilité à chaque geste ; vrais touchers ailleurs
  const lieu = async l => { if (await p.getAttribute(`[data-lieu="${l}"]`, 'aria-pressed') !== 'true') await toucher(`[data-lieu="${l}"]`); };
  const faire = async (...gestes) => {
    for (const g of gestes) {
      if (typeof g === 'number') {
        await lieu('variateur'); await p.click('[data-geste="attendre"]'); await noter();
        await p.clock.runFor(g * 500); await noter(); await p.clock.runFor(g * 500); await p.click('#var-stop');
      } else if (/^(vat-|stylo)/.test(g)) {
        await lieu('mesure'); if (await p.locator('#var-changer').count()) await toucher('#var-changer'); await toucher(`[data-app="${g}"]`);
      } else { await lieu(LIEU[g] ?? 'variateur'); await toucher(`[data-geste="${g}"]`); }
      if (!await p.locator('.bilan').count()) await noter();
    }
  };
  const PREPARER = ['etiquette', 'arreter', 'separer', 'condamner', 'identifier'], VAT = ['vat-cc', 'tester', 'arrivee', 'bus', 'tester'];

  t.section('P21 · ouverture depuis la liste');
  await p.goto(U + '#/entrainement/depannage'); await p.waitForSelector('.ligne-depannage');
  const ligne = p.locator(`.ligne-depannage[href*="${ID}"]`);
  t.ok((await ligne.textContent()).includes('Le ventilateur du variateur est bloqué') && !/panne|sain|défaill|décharg/i.test(await ligne.textContent()), 'dans la liste des dépannages, un titre qui n\'annonce rien');
  t.ok(['js/variateur.js', 'js/variateur-ecran.js'].every(f => lire('sw.js').includes(`'${f}'`)), 'hors ligne : l\'écran et ses règles sont dans FICHIERS de sw.js');

  t.section('P21 · appareil sain, de l\'arrêt au remplacement');
  await ouvrir(SAIN);
  t.ok(await p.locator('.tabbar').isHidden() && !await p.locator('[data-commence]').count() && (await texte('.frontispice')).includes('En relecture') && (await texte('.frontispice')).includes('Simulation pédagogique'),
    'barre du bas cachée, « En relecture », mention de simulation ; rien n\'est commencé, « Retour » ne demande rien');
  await faire(...PREPARER);
  t.ok(await p.locator('[data-commence]').count() === 1 && (await texte('.var-etiquette')).includes('10 min') && (await p.getAttribute('.var-scene svg', 'aria-label')).includes('cadenassé'),
    'commencé, l\'exercice demande avant de quitter ; l\'étiquette lue reste affichée ; la scène dit Q1 cadenassé');
  await lieu('variateur'); await p.click('[data-geste="attendre"]'); await p.clock.runFor(3000);
  const attente = await texte('.var-attente');
  t.ok(attente.includes('Temps accéléré : 1 seconde ici = 1 minute sur le terrain.') && attente.includes('En vrai, on attend tout le temps écrit sur l\'étiquette') && attente.includes('09:49') && await p.evaluate(() => document.activeElement?.id) === 'var-stop',
    `l'attente est accélérée et le dit ; 3 secondes, 3 minutes sur la montre ; « Arrêter d'attendre » a le focus`);
  t.ok((await p.getAttribute('.var-scene svg', 'aria-label')).includes('éteints'), 'l\'écran et le voyant du variateur s\'éteignent pendant l\'attente, bien avant la fin du temps');
  await p.click('#var-stop');
  await faire(7, 'ouvrir', ...VAT);
  t.ok(await p.evaluate(() => document.activeElement?.id) === 'dep-retour' && (await texte('.journal')).includes('Vérifier le bus continu : rien ne s\'allume.'), 'chaque résultat prend le focus, et le journal le garde');
  const xpAvant = (await lu()).xp ?? 0;
  await faire('toucher'); await p.waitForSelector('.bilan');
  const fini = await texte('#vue'), st = await suivi();
  t.ok(fini.includes('Intervention sûre.') && fini.includes('+50 XP') && (await lu()).xp - xpAvant >= 50 && st.reussites === 1 && !st.critique && !(await lu()).journal?.length,
    'réussi : « Intervention sûre. », 50 XP, noté réussi, aucune erreur au journal');
  t.ok((await texte('.var-courbe')).includes('L\'écran et le voyant s\'éteignent') && /Bus continu vérifié.*moins de 12 V/.test(await texte('.var-courbe')) && (await texte('.var-courbe')).includes('tirés au hasard à chaque partie'),
    'au bilan seulement : la courbe, avec l\'extinction de l\'écran et la vérification repérées');
  t.ok((await texte('.en-savoir-plus')).includes('Un moteur encore entraîné par sa charge') && (await texte('.en-savoir-plus')).includes('On attend l\'arrêt complet.'), '« En savoir plus » : un moteur entraîné par sa charge peut réalimenter le variateur');

  t.section('P21 · décharge en panne : même écran jusqu\'à la VAT, puis l\'arrêt');
  await ouvrir(PANNE);
  await faire(...PREPARER, 10, 'ouvrir', ...VAT);
  t.ok((await texte('.journal')).includes('l\'appareil s\'allume et sonne. Tension présente.'), 'le temps est écoulé, l\'écran éteint : c\'est la VAT qui révèle la tension');
  await faire('signaler'); await p.waitForSelector('.bilan');
  t.ok((await texte('.bilan')).includes('Bonne décision : tu n\'as pas touché.') && (await suivi()).reussites === 2 && (await texte('.essentiel')).includes('seulement si la notice et ton responsable la prévoient'),
    'signaler après une VAT valable : réussite');
  // Mêmes gestes dans les deux cas : l'écran entier, attributs compris, est le même jusqu'à la VAT du bus.
  const ecrans = [];
  for (const etat of [SAIN, PANNE]) {
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes');
    await p.evaluate(v => { window.__suite = [v, ...Array(20).fill(0.3)]; }, etat);   // même mélange des boutons
    await p.goto(U + `#/entrainement/depannage?s=${ID}`); await neuf();
    const debut = vus.length;
    await faire('etiquette', 'arreter', 'separer', 1, 'condamner', 'identifier', 10, 'ouvrir', 'vat-ca', 'tester', 'arrivee', 'bus', 'vat-cc', 'tester', 'arrivee');
    ecrans.push(vus.slice(debut));
  }
  const ecart = ecrans[0].findIndex((x, i) => x !== ecrans[1][i]);
  t.ok(ecrans[0].length > 15 && ecrans[0].length === ecrans[1].length && ecart === -1, `appareil sain ou en panne : ${ecrans[0].length} écrans identiques, attributs compris, jusqu'à la VAT du bus continu${ecart >= 0 ? ` — premier écart à l'écran ${ecart} : ${ecrans[0][ecart].split('\n').filter((l, i) => l !== ecrans[1][ecart].split('\n')[i]).slice(0, 3).join(' | ')}` : ''}`);

  t.section('P21 · la tension n\'est jamais donnée pendant l\'exercice');
  await faire('bus', 'tester');   // partie en cours, en panne : la tension est là, seul le VAT le dit
  const fuites = vus.flatMap(x => x.replace(/90 à 1 000 V|12 à (?:690|1 000) V/g, '').match(/[^\n]*(?:\d\s*V\b|\bvolts?\b|défaill|décharge en panne)[^\n]*/gi) ?? []);
  t.ok(vus.length > 60 && fuites.length === 0, `${vus.length} écrans relus (textes, étiquettes pour lecteur d'écran, attributs, zone d'annonce) : ni tension, ni état de l'appareil${fuites.length ? ` — ${[...new Set(fuites)].slice(0, 3).join(' | ')}` : ''}`);
  t.ok(vus.some(x => x.includes('VAT bipolaire') && x.includes('12 à 1 000 V')), 'contrôle : seules les plages gravées sur les appareils de mesure portent des volts');

  t.section('P21 · toucher sans VAT concluante : « Mes erreurs », puis refaire');
  await faire('signaler'); await p.waitForSelector('.bilan');
  await ouvrir(PANNE);
  await faire('toucher'); await p.waitForSelector('.bilan');
  const rate = await texte('#vue'), j = (await lu()).journal;
  t.ok(rate.includes('Une erreur de sécurité : intervention ratée.') && rate.includes('Le bus continu était encore à environ 540 V. Un contact peut tuer.') && rate.includes('Pas d\'XP cette fois'),
    'toucher tout de suite : intervention ratée, et la tension qu\'il y avait à ce moment-là');
  t.ok((await suivi()).critique > 0 && j.length === 1 && j[0].mode === 'depannage' && j[0].id === ID && j[0].secu === true && j[0].geste === 'Intervenir sans VAT concluante' && rate.includes('module « Moteur asynchrone, départ moteur et variateur »'),
    'erreur de sécurité inscrite dans la progression du module I02 et dans le journal');
  await p.goto(U + '#/entrainement/erreurs'); await p.waitForSelector('.erreur-carte');
  const carte = p.locator(`.journal-groupe.secu [data-erreur="depannage:${ID}"]`);
  t.ok((await carte.textContent()).replace(/\s+/g, ' ').includes('intervenir sans VAT concluante'), '« Mes erreurs » : rangée dans les erreurs de sécurité, avec le geste');
  const tirages = [];
  for (const etat of [SAIN, PANNE]) {   // refaire deux fois depuis « Mes erreurs » : l'appareil change
    await p.goto(U + '#/entrainement/erreurs'); await p.waitForSelector('.erreur-carte');
    await p.evaluate(v => { window.__suite = [v, 0.3]; }, etat);
    await p.click(`[data-erreur="depannage:${ID}"] a[href*="${ID}"]`); await neuf();
    await faire(...PREPARER, 10, 'ouvrir', 'vat-cc', 'tester', 'arrivee', 'bus');
    tirages.push((await texte('.journal')).includes('Tension présente'));
    if (etat === PANNE) break;
    await faire('toucher'); await p.waitForSelector('.bilan');   // VAT non testé après : encore raté
    t.ok((await texte('.alerte-securite >> nth=0')).includes('tu n\'en avais pas la preuve') && (await texte('#vue')).includes('non testé de nouveau après la mesure'), 'appareil déchargé, touché sans preuve : la chance n\'est pas une vérification');
  }
  t.ok(tirages.join() === 'false,true', 'refaire depuis « Mes erreurs » : l\'appareil est tiré de nouveau (sain, puis en panne)');
  const xpRefait = (await lu()).xp;
  await faire('tester', 'signaler'); await p.waitForSelector('.bilan');
  t.ok((await lu()).xp === xpRefait && (await texte('#vue')).includes('Erreur corrigée') && (await lu()).journal.every(x => x.corrige) && !(await suivi()).critique, 'refait et réussi : erreur corrigée, sans XP, l\'erreur de sécurité est levée');
  // Le bouton « Refaire » du bilan tire aussi un nouvel appareil, après un échec comme après une réussite.
  await ouvrir(SAIN); await faire('toucher'); await p.waitForSelector('.bilan');
  await p.evaluate(() => { window.__suite = [0.1, 0.9]; });
  await p.click('.actions a[href*="&r="]'); await neuf(); await faire('etiquette');
  const etiquette2 = await texte('.var-etiquette');
  await faire('arreter', 'separer', 'condamner', 'identifier', 20, 'ouvrir', ...VAT);
  t.ok(etiquette2.includes('20 min') && (await texte('.journal')).includes('Tension présente'), '« Refaire cet exercice » après un échec : autre étiquette (20 min), autre état (en panne)');

  t.section('P21 · s\'arrêter dans le doute');
  await faire('signaler'); await p.waitForSelector('.bilan');
  const avant = await lu();
  await ouvrir(PANNE); await faire(...PREPARER, 10, 'ouvrir', 'signaler'); await p.waitForSelector('.bilan');
  const doute = await texte('#vue'), apres = await lu();
  t.ok(doute.includes('Tu t\'es arrêté dans le doute : ce n\'est jamais une faute.') && doute.includes('Aucune VAT sur le bus continu') && doute.includes('Pas d\'XP cette fois') && !await p.locator('.alerte-securite').count(),
    'signaler sans VAT : jamais une réussite, jamais une faute, et ce qui manquait est dit');
  t.ok(JSON.stringify([apres.stats.depannage, apres.journal, apres.xp]) === JSON.stringify([avant.stats.depannage, avant.journal, avant.xp]) && doute.includes('Rien n\'est noté dans ta progression'),
    'rien n\'est enregistré : ni réussite, ni erreur, ni XP');
  await ouvrir(SAIN); await faire(...PREPARER, 10, 'ouvrir', ...VAT, 'signaler'); await p.waitForSelector('.bilan');
  t.ok((await texte('#vue')).includes('Ta VAT était concluante, sans aucune tension : tu pouvais remplacer le ventilateur.') && JSON.stringify((await lu()).stats.depannage) === JSON.stringify(avant.stats.depannage), 'appareil sain signalé après une VAT concluante : pas une réussite non plus');

  t.section('P21 · quitter, lire, toucher');
  await ouvrir(SAIN); await faire('arreter');
  await lieu('variateur'); await p.click('[data-geste="attendre"]');
  const montre = await p.$('.var-attente .heure');   // l'élément survit à l'écran quitté : sa montre doit s'être arrêtée
  let question = ''; p.once('dialog', d => { question = d.message(); d.accept(); });
  await p.click('#retour'); await p.waitForSelector('.modes');
  const quittee = await montre.textContent(); await p.clock.runFor(3000);
  t.ok(question.includes('Quitter cet exercice ?') && await montre.textContent() === quittee && p.erreurs.length === 0, `« Retour » demande confirmation, et la montre s'arrête avec l'écran${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
  await ouvrir(SAIN); await faire(...PREPARER, 10, 'ouvrir', 'vat-cc');
  const mesures = await p.evaluate(() => ({ large: document.documentElement.scrollWidth <= innerWidth, bas: Math.round(document.querySelector('.var-gestes').getBoundingClientRect().bottom), h: innerHeight,
    petits: [...document.querySelectorAll('.var-gestes button, .var-lieux button')].filter(b => b.getBoundingClientRect().height < 44).length }));
  t.ok(mesures.large && mesures.bas <= mesures.h && mesures.petits === 0, `téléphone : aucun débordement, les gestes de mesure entiers à l'écran (${mesures.bas} px sur ${mesures.h}), boutons de 44 px au moins`);
  await ouvrir(SAIN); await faire(...PREPARER, 10, 'ouvrir');
  const bornes = await p.evaluate(() => { const r = document.querySelector('.var-scene svg').getBoundingClientRect(), h = document.querySelector('.topbar').getBoundingClientRect().bottom, m = document.querySelector('#dep-retour').getBoundingClientRect(); return r.top >= h && r.bottom <= innerHeight && m.bottom <= innerHeight; });
  t.ok(bornes, 'capot ouvert : le dessin des bornes et le résultat sont entiers à l\'écran');

  t.section('P21 · retours des relectures (relecteur-technique, avocat-debutant)');
  const essais = async () => (await suivi())?.essais ?? 0;
  const n0 = await essais();
  await ouvrir(SAIN); await faire('ouvrir', 'ouvrir');
  const pendant = await lu();
  t.ok(await essais() === n0 + 1 && pendant.journal.at(-1).id === ID && pendant.journal.at(-1).geste === 'Ouvrir le capot sans préparation complète' && !pendant.journal.at(-1).corrige && (await suivi()).critique > 0,
    'capot ouvert en service : l\'erreur est enregistrée au moment du geste, une seule fois');
  p.once('dialog', d => d.accept()); await p.click('#retour'); await p.waitForSelector('.modes');
  t.ok((await suivi()).critique > 0 && await essais() === n0 + 1, 'quitter l\'exercice ne l\'efface pas');
  await ouvrir(SAIN); await faire('ouvrir', 'signaler'); await p.waitForSelector('.bilan');
  t.ok(await essais() === n0 + 2 && (await texte('.bilan')).includes('Une erreur de sécurité : intervention ratée.'), 'puis « Arrêter et signaler » : ratée, comptée une seule fois au bilan');
  await ouvrir(SAIN); await faire(...PREPARER, 10, 'ouvrir', 'vat-cc', 'tester', 'bus', 'tester', 'toucher'); await p.waitForSelector('.bilan');
  t.ok((await texte('#vue')).includes('Le bus continu était vide, et tu l\'avais prouvé. Mais rien ne prouvait que l\'arrivée était coupée.'), 'bus prouvé, arrivée oubliée : le bilan ne dit pas que la preuve du bus ne valait rien');
  await ouvrir(SAIN); await faire('etiquette', 'separer', 'condamner', 'identifier', 10, 'ouvrir', ...VAT, 'toucher'); await p.waitForSelector('.bilan');
  t.ok((await texte('.bilan')).includes('Intervention sûre, méthode à revoir.') && (await texte('.diagnostic')).includes('Q1 ouvert moteur en marche'), 'Q1 ouvert moteur en marche : réussi, et le titre dit que la méthode est à revoir');
  await ouvrir(PANNE); await faire(...PREPARER, 10, 'ouvrir', 'vat-cc', 'arrivee', 'bus', 'signaler'); await p.waitForSelector('.bilan');
  const vue = await texte('#vue');
  t.ok(vue.includes('Tu t\'es arrêté devant une tension : ce n\'est jamais une faute.') && vue.includes('Une tension signalée se croit toujours, même sans test.') && !vue.includes('son silence ne veut rien dire'),
    'tension vue par un VAT non testé : s\'arrêter est juste, et le bilan ne fait pas douter de cette tension');
  await ouvrir(SAIN); await faire(...PREPARER, 10, 'ouvrir', ...VAT, ...Array(6).fill('bus'), 'tester', 'toucher'); await p.waitForSelector('.bilan');
  const reperes = await p.locator('.var-courbe li').allTextContents();
  t.ok(reperes.filter(x => x.includes('Bus continu vérifié')).length === 2 && await p.locator('.var-courbe .num').count() === reperes.length && (await texte('.bilan')).includes('Intervention sûre.'),
    'bus vérifié sept fois : réussi, et la courbe ne repère que la première et la dernière');
  await ouvrir(SAIN); await lieu('variateur'); await p.click('[data-geste="attendre"]'); await p.clock.runFor(2000);
  let sortie = ''; p.once('dialog', d => { sortie = d.message(); d.accept(); }); await p.click('#retour'); await p.waitForSelector('.modes');
  t.ok(sortie !== '', 'attendre en premier, puis « Retour » : la sortie est confirmée aussi');
  await contexte.close();
  const src = lire('js/variateur-ecran.js'), ordre = ['modulesMaitrises()', 'enregistrer(ok)', 'feterMaitrisesPratique(maitrisesAvant)'].map(x => src.lastIndexOf(x));
  t.ok(ordre[0] > 0 && ordre[0] < ordre[1] && ordre[1] < ordre[2], 'module achevé par cet exercice : maîtrises relevées avant d\'enregistrer le résultat, annoncées après, comme les autres écrans de pratique');
  t.ok(s.type === 'variateur' && s.relecture === true, 'contenu marqué « relecture »');
}
