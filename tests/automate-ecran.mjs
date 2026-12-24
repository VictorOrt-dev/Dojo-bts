// P20 A, à l'écran : « Du capteur à la sortie » (js/automate-ecran.js). Les règles sont vérifiées par tests/automate.mjs ;
// ici, ce que l'apprenant voit et ce qui est enregistré, dont : aucun choix n'est une « erreur de sécurité » (D15).

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE, guetterObjectif, AVEC_BRAVO, attendreAnimations } from './outils.mjs';

const ID = 'logique-automate-capteur';

export default async function ({ t, url: U, navigateur }) {
  const ex = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/logique-automate.json'), 'utf8')).exercices[0];
  const { contexte, page: p } = await nouvellePage(navigateur);
  const net = x => String(x ?? '').replace(/\s+/g, ' ').trim();
  const texte = async sel => net(await p.textContent(sel));
  const lu = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('elec-learning:v1')) ?? '{}');
  const suivi = async () => (await lu()).stats?.schema?.elements?.[ID];
  const ouvrir = async () => { await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes'); await p.goto(U + `#/entrainement/logique?e=${ID}`); await p.waitForSelector('.auto-plan'); };
  const choisir = async libelle => { await p.locator('.choix-btn:not([disabled])', { hasText: libelle }).click(); await p.waitForSelector('.explication'); return texte('.explication'); };
  const suite = async attendu => { await p.click('#suivant'); await p.waitForSelector(attendu); };
  const allumes = () => p.$$eval('.auto-voyants li', l => l.map(x => (x.classList.contains('on') ? 1 : 0)).join(''));
  const vus = [];
  const noter = async () => vus.push(await p.evaluate(() => document.getElementById('vue').innerHTML));
  const PREDIRE = ex.predire.options[0].libelle, ENTREE = ex.comprendre.options[0].libelle;
  const [[PNP, , PNP_NF], [A_ENTREE, AU_24, AU_0]] = ex.completer.map(c => c.choix.map(x => x.libelle));
  const jusquaCompleter = async () => { await choisir(PREDIRE); await suite('#piece'); await p.click('#pourquoi'); await p.waitForSelector('.auto-chemin'); await choisir(ENTREE); await suite('.absent'); };

  t.section('P20 · accès et étape 1, prédire');
  await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.actions-module');
  t.ok(await p.locator(`a[href="#/entrainement/logique?e=${ID}"]`).count() === 1, 'fiche du module I01 : un lien vers l\'exercice');
  await p.goto(U + '#/entrainement/logique'); await p.click(`.ligne[href*="${ID}"]`); await p.waitForSelector('.auto-plan');
  t.ok(/Étape 1 sur 4 · Prédire/.test(await texte('.logique-etape-nom')) && (await texte('#vue')).includes('En relecture') && await p.locator('.tabbar').isHidden()
    && (await texte('.auto-programme')).includes(ex.programme.slice(0, 15)) && !await p.locator('.auto-voyants').count() && !await p.locator('[data-commence]').count(),
    'depuis la liste : étape 1, en relecture, la règle du programme affichée, aucun voyant donné avant la réponse');
  const alt = await p.getAttribute('.auto-plan svg', 'aria-label');
  t.ok(!/allumée|éteinte/.test(alt), `étape 1 : le lecteur d'écran ne souffle pas la réponse (« ${alt} »)`);
  await noter();
  const faux = await choisir(ex.predire.options[1].libelle);
  t.ok(faux.startsWith('Pas encore.') && faux.includes('Il éteint la sortie') && await p.locator('.choix-btn.juste').count() === 1 && await p.locator('.choix-btn.faux').count() === 1
    && await p.evaluate(() => document.activeElement?.className === 'verdict') && await p.locator('[data-commence]').count() === 1,
    'réponse fausse : expliquée, la bonne montrée, le verdict reçoit le focus, la sortie sera confirmée');
  t.ok(!await suivi(), 'prédire ne note rien dans « Mes erreurs » : seule l\'étape « Compléter » compte');

  t.section('P20 · étape 2, observer');
  await suite('#piece');
  const etats = [[await allumes(), await texte('#etat-circuit')]];
  for (const b of ['#piece', '#fil', '#piece']) { await p.click(b); etats.push([await allumes(), await texte('#etat-circuit')]); }
  t.ok(etats.map(e => e[0]).join() === '001,110,101,001' && /convoyeur tourne/.test(etats[0][1]) && /convoyeur s'arrête\./.test(etats[1][1]) && /ne s'arrête plus/.test(etats[2][1]) && /Rien n'annonce que le fil est cassé/.test(etats[3][1]),
    `pièce, puis fil cassé, puis pièce retirée : voyants ${etats.map(e => e[0]).join(' → ')}, phrases accordées`);
  t.ok(await p.getAttribute('#fil', 'aria-pressed') === 'true' && await p.getAttribute('#piece', 'aria-pressed') === 'false' && await p.getAttribute('#etat-circuit', 'role') === 'status', 'boutons à bascule (aria-pressed), état annoncé');
  const anime = () => p.$eval('.auto-scene .tapis', x => getComputedStyle(x).animationName);
  const tourne = await anime(); await p.click('#fil'); await p.click('#piece'); const arrete = await anime();
  await p.click('#piece'); await p.emulateMedia({ reducedMotion: 'reduce' }); const reduit = await anime(); await p.emulateMedia({ reducedMotion: 'no-preference' });
  t.ok(tourne === 'auto-roule' && arrete === 'none' && reduit === 'none', 'le tapis n\'avance que si le convoyeur tourne, et jamais en mouvement réduit');
  const alerte = await texte('.alerte-securite');
  const visible = await p.$eval('.alerte-securite', a => !!(a.compareDocumentPosition(document.getElementById('pourquoi')) & Node.DOCUMENT_POSITION_FOLLOWING));
  t.ok(/repart aussitôt/.test(alerte) && /consigne/.test(alerte) && visible, 'le redémarrage seul et la consignation sont dits avant le bouton qui continue');
  await noter();

  t.section('P20 · étape 3, comprendre');
  await p.click('#pourquoi'); await p.waitForSelector('.auto-chemin');
  t.ok(await p.evaluate(() => document.activeElement?.className === 'logique-etape-nom' && scrollY === 0), 'nouvelle étape : en haut de l\'écran, le nom de l\'étape reçoit le focus');
  const ordre = await choisir(ENTREE);
  t.ok(ordre.startsWith('Juste.') && ordre.includes('+10 XP') && /L'arrêt d'urgence ne remplace pas la consignation/.test(ordre) && /Éteint : le signal se perd avant, ou l'entrée ne le lit pas/.test(ordre) && /Mesure réservée à une personne habilitée/.test(ordre),
    'le voyant de l\'entrée vient ensuite ; l\'arrêt par B1 n\'est pas une sécurité ; mesure réservée à une personne habilitée');
  t.ok(await p.evaluate(() => document.activeElement?.className === 'verdict'), 'comprendre : le verdict de la question reçoit le focus lui aussi');
  await p.click('#explication summary'); await attendreAnimations(p);
  await p.waitForFunction(() => { const d = document.querySelector('#explication details'), b = document.querySelector('#suivant'); return d.open && d.querySelector('p').getBoundingClientRect().top + 40 < b.getBoundingClientRect().top; }, null, { timeout: 3000 }).then(() => true, () => false)
    .then(ok => t.ok(ok, 'le volet « Confirmer au multimètre » s\'ouvre au-dessus du bouton collé, pas derrière'));
  await noter(); await suite('.absent');

  t.section('P20 · étape 4, compléter : jamais une erreur de sécurité');
  const nf = await choisir(PNP_NF);
  t.ok(nf.startsWith('Pas encore.') && /Convoyeur ArrêtéTourne/.test(nf.replace(/ (?=Arrêté|Tourne)/g, '').replace('Convoyeur', 'Convoyeur ')) && /Le risque, en vrai/.test(nf) && !await p.locator('.choix-btn.juste').count(),
    'PNP, NF : tout marche à l\'envers, montré avec et sans pièce ; la bonne réponse n\'est pas donnée, elle est à refaire');
  const apresNf = await suivi();
  t.ok(apresNf?.essais === 1 && apresNf.reussites === 0 && apresNf.critique === undefined, 'l\'erreur est notée au moment du choix, comme une erreur ordinaire');
  await noter(); await suite('.absent'); const bon = await choisir(PNP);
  t.ok(bon.startsWith('Juste.') && !bon.includes('XP') && /seule la référence/.test(bon), 'refait juste : pas d\'XP au deuxième essai');
  await suite('.absent');
  t.ok(/toujours consigné, commande 24 V protégée/.test(await texte('.question')), 'fil noir : installation dite consignée et commande protégée');
  const cc = await choisir(AU_0);
  t.ok(cc.startsWith('Pas encore.') && !/Danger/.test(cc) && !await p.locator('.est-danger').count() && await p.locator('.explication.est-faux').count() === 1 && /Court-circuit/.test(cc) && /protection coupe le 24 V/.test(cc) && /chauffer les fils/.test(cc) && /ConvoyeurTourneArrêté \(24 V coupé\)/.test(cc.replace(/Convoyeur ?Tourne ?/, 'ConvoyeurTourne'))
    && /court-circuit/.test(await texte('.auto-legende')) && await allumes() === '000' && /Court-circuit/.test(await p.getAttribute('.auto-plan svg', 'aria-label')),
    'fil noir au 0 V : erreur ordinaire, jamais « Erreur de sécurité » ; court-circuit et conséquences expliqués, montrés sur le schéma, tout éteint');
  await noter(); await suite('.absent');
  t.ok((await choisir(AU_24)).startsWith('Pas encore.') && await allumes() === '101', 'fil noir au 24 V : l\'entrée ne voit rien, le convoyeur tourne');
  await suite('.absent'); await choisir(A_ENTREE); await noter();
  const bandeau = await guetterObjectif(p);
  await suite('.bilan'); const fin = net(await bandeau());
  const e1 = await lu(), el1 = e1.stats.schema.elements[ID], b1 = await texte('#vue');
  t.ok(el1.essais === 1 && el1.critique === undefined && e1.stats.schema.sessions === 1 && !JSON.stringify(e1.journal ?? []).includes('"critique":true') && /01\/04/.test(b1) && e1.xp === 10,
    'bilan : 1 sur 4, 10 XP, un seul essai noté, aucune erreur critique');
  t.ok(/Et si le fil casse/.test(b1) && /ce n'est pas une sécurité/.test(b1) && /Avant de dégager, une personne habilitée consigne/.test(b1) && /IEC 60947-5-2/.test(b1), 'bilan : la leçon, le fil cassé, la consignation, la norme');
  t.ok(/Le score compte les réponses justes du premier coup/.test(b1) && /Tu as fini par trouver le bon câblage\. L'exercice t'attend dans « Mes erreurs »/.test(b1), 'bilan imparfait : ce qui compte et où l\'exercice se refait');
  t.ok(fin === AVEC_BRAVO, `objectif du jour : une erreur ordinaire garde les félicitations (« ${fin} »)`);
  await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.actions-module');
  t.ok(!await p.locator('.securite-attente').count(), 'fiche du module I01 : aucune erreur de sécurité en attente');

  t.section('P20 · « Mes erreurs », refaire');
  await p.goto(U + '#/entrainement/erreurs'); await p.waitForSelector(`a[href*="${ID}"]`);
  t.ok((await texte('#vue')).includes(ex.titre) && !/sécurité à revoir|Erreurs? de sécurité/.test(await texte('#vue')), '« Mes erreurs » : l\'exercice y est, par son titre, sans erreur de sécurité');
  await p.click(`a[href*="${ID}"]`); await p.waitForSelector('.auto-plan');
  await jusquaCompleter(); await choisir(PNP); await suite('.absent'); await choisir(A_ENTREE); await suite('.bilan');
  const e2 = await lu();
  t.ok(e2.xp === 10 && e2.stats.schema.elements[ID].reussites === 1 && (await texte('#vue')).includes('Erreur corrigée') && !/du premier coup|Tu as fini par trouver/.test(await texte('#vue')) && /04\/04/.test(await texte('#vue')), 'refait sans faute : erreur corrigée, sans XP (D12)');
  await p.click('#rejouer'); await p.waitForSelector('.auto-plan'); await choisir(ex.predire.options[1].libelle); await suite('#piece'); await p.click('#pourquoi'); await p.waitForSelector('.auto-chemin');
  await choisir(ENTREE); await suite('.absent'); await choisir(PNP); await suite('.absent'); await choisir(A_ENTREE); await suite('.bilan');
  const b3 = await texte('#vue');
  t.ok(/03\/04/.test(b3) && /Le score compte les réponses justes du premier coup/.test(b3) && !/Tu as fini par trouver|t'attend dans/.test(b3), 'erreur à « Prédire » seulement : le bilan ne prétend pas que le câblage était raté');
  await p.click('#rejouer'); await p.waitForSelector('.auto-plan'); await jusquaCompleter(); await choisir(PNP);
  t.ok((await suivi()).essais === 3, 'premier choix juste : rien n\'est noté avant le dernier');
  await suite('.absent'); await choisir(A_ENTREE); await suite('.bilan');
  t.ok((await suivi()).reussites === 3 && (await lu()).xp === 80, '« Refaire cet exercice » : une partie neuve, 4 bonnes réponses, 40 XP');
  t.ok(/04\/04/.test(await texte('#vue')) && !/du premier coup|Tu as fini par trouver/.test(await texte('#vue')), 'sans faute : le bilan ne parle pas d\'erreur');

  t.section('P20 · lisible, sans débordement');
  t.ok(!vus.some(h => /Erreur de sécurité<|est-danger/.test(h)) && vus.length === 6, 'sur tous les écrans de l\'exercice, aucun verdict « Erreur de sécurité »');
  await ouvrir();
  await p.setViewportSize({ width: 320, height: 640 });
  const large = await p.evaluate(() => document.documentElement.scrollWidth);
  await jusquaCompleter(); await choisir(PNP_NF);
  const large2 = await p.evaluate(() => document.documentElement.scrollWidth);
  t.ok(large <= 320 && large2 <= 320, `écran de 320 px : rien ne déborde (${large}, ${large2})`);
  t.ok(p.erreurs.length === 0, `aucune erreur dans la console${p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''}`);
  await contexte.close();
}
