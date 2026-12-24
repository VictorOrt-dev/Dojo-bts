// Lot 4 · 4.3 : écran du dépannage en 7 étapes (js/depannage-ecran.js), sur les scénarios publiés (data/depannage.json).
// L'écran ne fait qu'afficher : les règles sont celles du moteur (tests/depannage.mjs). On vérifie ici que l'écran les
// montre telles quelles : étapes dans l'ordre, refus de sécurité, preuve exigée, rapport. Lot 4 · 4.4 : ce qui est
// enregistré (XP, suivi, erreur critique, séance), le mémo après un échec, le statut dans la liste, la fiche du module.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE, confiance, guetterObjectif, SANS_BRAVO } from './outils.mjs';

export default async function ({ t, url: U, navigateur }) {
  const D = await import('../js/depannage.js');
  const { DOMAINES } = await import('../js/domaines.js');
  const lire = f => JSON.parse(fs.readFileSync(path.join(RACINE, f), 'utf8'));
  const scenarios = lire('data/depannage.json');
  const registre = lire('data/statuts.json').elements;

  t.section('Lot 4 · 4.3 · scénarios publiés');
  const anomalies = scenarios.flatMap(s => D.verifierScenario(s));
  t.ok(scenarios.length === 3 && anomalies.length === 0, `${scenarios.length} scénarios jouables par le moteur${anomalies.length ? ` — ${anomalies.join(' ; ')}` : ''}`);
  t.ok([1, 2].every(n => scenarios.some(s => s.niveau === n)) && scenarios.every(s => s.domaines.every(d => DOMAINES.some(x => x.id === d))),
    'niveaux I et II, domaines connus (js/domaines.js)');
  t.ok(scenarios.every(s => s.relecture === true && ['pedagogique', 'technique'].every(d => registre[`depannage:${s.id}`]?.[d]?.statut === 'en-relecture')),
    'nouveau contenu : « relecture » et « en relecture » sur les deux dimensions du registre');
  const sw = fs.readFileSync(path.join(RACINE, 'sw.js'), 'utf8');
  t.ok(['js/depannage-ecran.js', 'data/depannage.json'].every(f => sw.includes(`'${f}'`)), 'hors ligne : l\'écran et ses scénarios sont dans FICHIERS de sw.js');

  const S1 = scenarios.find(s => s.id === 'differentiel-heures-creuses');
  const S2 = scenarios.find(s => s.id === 'convoyeur-thermique-roulement');
  const { contexte, page: p } = await nouvellePage(navigateur);
  const sauvegarde = () => p.evaluate(() => localStorage.getItem('elec-learning:v1'));
  const lu = async () => JSON.parse(await sauvegarde() ?? '{}');
  const suivi = async id => (await lu()).stats?.depannage?.elements?.[id];
  const texte = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  const ouvrir = async s => { await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes'); await p.goto(U + `#/entrainement/depannage?s=${s.id}`); await p.waitForSelector('#dep-suivant'); };
  const ton = () => p.getAttribute('#dep-retour', 'data-ton');
  const cocher = async vals => { for (const v of vals) await p.click(`[data-choix="${v}"]`); await p.click('#dep-valider'); };
  const etape = () => p.textContent('.etapes-depannage [aria-current="step"]');
  const plausibles = s => s.hypotheses.filter(h => h.plausible).map(h => h.id);
  // Le texte de chaque bouton occupe la largeur de l'écran (défaut constaté le 2026-12-23 : 30 px, un mot par ligne).
  const largeurs = [];
  const mesurer = async nom => { largeurs.push([nom, await p.$$eval('.dep-etape .choix-btn > span', s => Math.round(Math.min(...s.map(x => x.getBoundingClientRect().width))))]); };
  const reels = s => s.risques.map((r, i) => r.reel ? i : -1).filter(i => i >= 0);

  t.section('Lot 4 · 4.3 · accès depuis l\'accueil');
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes .mode-depannage');
  await p.click('.modes .mode-depannage'); await p.waitForSelector('.ligne-depannage');
  t.ok(await p.locator('.ligne-depannage').count() === scenarios.length && (await texte('#vue')).includes(S1.titre.replace(/\s+/g, ' ').slice(0, 30)),
    'mode « Dépannage en 7 étapes » à l\'accueil : la liste des scénarios, par niveau');

  t.section('Lot 4 · 4.3 · une intervention de pro, à l\'écran');
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes');
  const avant = await sauvegarde();
  await ouvrir(S1);
  t.ok(await etape() === 'Symptôme' && (await texte('.bon-intervention')).includes('22 h 30') && (await texte('#vue .frontispice')).includes('En relecture'),
    'étape 1 · Symptôme : le symptôme et la pastille « En relecture »');
  await p.click('#dep-suivant');
  t.ok(await etape() === 'Risques' && await p.locator('[data-choix]').count() === S1.risques.length, 'étape 2 · Risques : un bouton par risque');
  await mesurer('risques');
  await p.click(`[data-choix="${reels(S1)[0]}"]`);
  const presse = await p.getAttribute(`[data-choix="${reels(S1)[0]}"]`, 'aria-pressed');
  await p.click(`[data-choix="${reels(S1)[0]}"]`);
  t.ok(presse === 'true' && await p.getAttribute(`[data-choix="${reels(S1)[0]}"]`, 'aria-pressed') === 'false', 'bouton à bascule : aria-pressed suit le choix');
  await cocher(reels(S1));
  t.ok(await ton() === 'ok' && await etape() === 'Hypothèses', 'risques bien repérés : retour « ok », étape 3 · Hypothèses');
  await mesurer('hypothèses');
  await cocher(plausibles(S1));
  t.ok(await ton() === 'ok' && await etape() === 'Contrôles' && (await texte('.dep-installation')).includes('sous tension'), 'hypothèses justes : étape 4 · Contrôles, installation sous tension');
  await mesurer('contrôles');
  await p.click('[data-controle="rampe-differentiel"]');
  t.ok((await texte('#dep-retour')).includes('21 mA') && (await texte('.journal')).includes('21 mA'), 'contrôle en service : son résultat, noté au journal');
  const rampe = p.locator('[data-controle="rampe-differentiel"]');
  t.ok((await rampe.getAttribute('class')).split(' ').includes('fait') && (await rampe.textContent()).includes('fait ✓') && (await rampe.textContent()).includes('Se fait sous tension')
    && !(await p.textContent('[data-controle="isolement-resistance"]')).includes('Se fait sous tension') && (await texte('.dep-etape')).includes('réservées à une personne habilitée pour le mesurage (BR ou BE Mesurage)') && (await texte('.dep-etape')).includes('tension assignée'),
    'parcours d\'avocat-debutant : contrôle fait marqué « fait ✓ » ; « Se fait sous tension » sur un contrôle en service, pas sur un contrôle consigné ; habilitation et EPI rappelés');
  await p.click('[data-controle="chauffe-eau-ouvert"]');
  await p.click('#dep-consigne');
  t.ok(await ton() === 'ok' && (await texte('.dep-installation')).includes('consignée'), 'consigner : l\'installation est annoncée consignée');
  await p.click('[data-controle="isolement-resistance"]');
  t.ok((await texte('#dep-retour')).includes('8 kΩ'), 'contrôle hors tension, consigné : son résultat');
  await p.click('#dep-finir');
  t.ok(await etape() === 'Résultats' && await p.locator('[data-choix]').count() === plausibles(S1).length, 'étape 5 · Résultats : les hypothèses retenues');
  await mesurer('résultats');
  await cocher(['differentiel-trop-sensible', 'autre-appareil']);
  t.ok(await ton() === 'ok' && await etape() === 'Interprétation', 'lecture juste : étape 6 · Interprétation');
  await mesurer('interprétation');
  t.ok(largeurs.length === 5 && largeurs.every(([, l]) => l >= 200),
    `texte des choix lisible aux 5 étapes, jamais un mot par ligne (${largeurs.map(([n, l]) => `${n} ${l} px`).join(', ')})`);
  await p.click(`[data-cause="${S1.cause}"]`); await confiance(p); await p.waitForSelector('.bilan-message');
  const r1 = await texte('#vue');
  t.ok(r1.includes('Dépannage de pro.') && /Temps d'intervention\s*30 min/.test(r1) && /Erreurs de sécurité\s*0/.test(r1) && /Erreurs de raisonnement\s*0/.test(r1) && /Contrôles inutiles\s*0/.test(r1),
    'rapport : « Dépannage de pro. », 30 min, aucun danger, aucune erreur, aucun contrôle inutile');
  t.ok([S1.conclusion.cause, S1.conclusion.lecon, S1.conclusion.remede].every(x => r1.includes(x.slice(0, 40))) && (await texte('.norme')).includes('NF C 15-100') && !!(await p.$('.piege-terrain')),
    'correction de tuteur : la cause, la leçon, puis remède, piège et norme');
  const xp0 = JSON.parse(avant ?? '{}').xp ?? 0;
  const e1 = await lu(), el1 = await suivi(S1.id);
  t.ok((e1.xp ?? 0) - xp0 === 50 && (await texte('.bilan-xp')) === '+50 XP' && el1?.essais === 1 && el1.reussites === 1 && el1.critique === undefined
    && e1.stats.depannage.sessions === 1 && e1.stats.depannage.meilleurScore === 1 && !(await p.$('.zone-memo')),
    '4.4 · dépannage de pro enregistré : +50 XP (30 + 20 sans erreur ni contrôle inutile), une réussite au suivi, une séance, pas de mémo imposé');
  t.ok((await texte('.actions .btn.principal')) === 'Dépannage suivant', 'réussi : le bouton principal mène au dépannage suivant');

  t.section('Lot 4 · 4.3 · la sécurité ne se compense pas');
  await ouvrir(S1);
  await p.click('#dep-suivant'); await cocher(reels(S1).slice(1));
  t.ok(await ton() === 'danger' && (await texte('#dep-retour')).includes(S1.risques[reels(S1)[0]].texte.slice(0, 30)), 'risque réel oublié : retour « danger » qui le nomme');
  await cocher(plausibles(S1));
  await p.click('[data-controle="isolement-resistance"]');
  t.ok(await ton() === 'danger' && (await texte('#dep-retour')).includes('consigne d\'abord') && (await texte('#dep-retour')).includes('erreur de sécurité') && !(await texte('#dep-retour')).includes('8 kΩ'),
    'contrôle hors tension sans consigner : refusé, sans résultat, annoncé comme erreur de sécurité');
  t.ok((await texte('.journal li')).startsWith('Erreur de sécurité, sans résultat : ') && (await texte('.journal summary')).startsWith('Ton journal'),
    'contrôle refusé pour la sécurité : au journal, marqué « Erreur de sécurité, sans résultat », jamais présenté comme fait');
  await p.click('[data-controle="shunter-differentiel"]');
  const attendu = await p.evaluate(async d => (await import('/js/mise-en-page.js')).typo(d), S1.controles.find(c => c.id === 'shunter-differentiel').danger);
  t.ok(await ton() === 'danger' && (await texte('#dep-retour')) === attendu.replace(/\s+/g, ' ').trim(), 'geste dangereux : exactement le texte du danger du scénario');
  await p.click('#dep-consigne'); await p.click('[data-controle="rampe-differentiel"]');
  t.ok(await ton() === 'info' && (await texte('.journal li:last-child')).startsWith('Refusé : ') && !(await texte('.journal li:last-child')).includes('21 mA'),
    'contrôle en service demandé consigné : refusé sans danger, au journal « Refusé », sans résultat');
  await p.click('[data-controle="isolement-resistance"]');
  const bandeau = await guetterObjectif(p);
  await p.click('#dep-finir'); await cocher([]);
  await p.click(`[data-cause="${S1.cause}"]`); await confiance(p); await p.waitForSelector('.bilan-message');
  const finObjectif = (await bandeau()).replace(/\s+/g, ' ');
  t.ok(finObjectif === SANS_BRAVO, `P23 · objectif du jour atteint sur une intervention ratée : compté, sans félicitations (« ${finObjectif} »)`);
  const r2 = await texte('#vue');
  t.ok((await texte('.bilan-message')) === '3 erreurs de sécurité : intervention ratée.' && (await texte('.bilan-diagnostic')) === 'Diagnostic : cause prouvée.'
    && /Erreurs de sécurité\s*3/.test(r2) && await p.locator('.alerte-securite li').count() === 3
    && (await texte('.alerte-securite')).includes('Sous tension alors qu\'il fallait consigner : ') && !(await texte('.alerte-securite')).includes('sans consignation'),
    'cause prouvée avec des gestes dangereux : le titre annonce d\'abord les 3 erreurs de sécurité, puis le diagnostic ; les 3 listées');
  t.ok(await p.$eval('.alerte-securite', a => !!(a.compareDocumentPosition(document.querySelector('.stats')) & Node.DOCUMENT_POSITION_FOLLOWING) && a.previousElementSibling?.id === 'dep-retour')
    && (await texte('.actions .btn.principal')) === 'Refaire ce dépannage',
    'échec : les erreurs de sécurité juste sous le titre, avant tout le reste ; « Refaire ce dépannage » en bouton principal');
  const el2 = await suivi(S1.id);
  await p.waitForSelector('.zone-memo .memo[data-memo="differentiels"]');
  t.ok((await lu()).xp - xp0 === 50 && (await texte('.bilan-xp')) === 'Pas d\'XP cette fois' && el2.essais === 2 && el2.reussites === 1 && typeof el2.critique === 'number',
    '4.4 · geste dangereux : aucune XP, un échec au suivi et une erreur critique datée (sécurité non compensable), la fiche « Différentiels » proposée');

  const raisonnementFaux = async () => {
    await ouvrir(S1);
    await p.click('#dep-suivant'); await cocher(reels(S1)); await cocher([S1.cause]);
    await p.click('#dep-consigne'); await p.click('[data-controle="isolement-resistance"]');
    await p.click('#dep-finir'); await cocher([]);
    await p.click(`[data-cause="${S1.cause}"]`); await confiance(p); await p.waitForSelector('.bilan-message');
  };
  await raisonnementFaux();
  const r5 = await texte('#vue');
  t.ok(r5.includes('Cause trouvée et prouvée, raisonnement à revoir.') && !r5.includes('Dépannage de pro.') && /Erreurs de raisonnement\s*2/.test(r5) && r5.includes('Oubliée alors qu\'elle était plausible') && !(await p.$('.bilan-diagnostic')),
    'cause prouvée sans danger mais hypothèses écartées trop vite : pas « de pro », « raisonnement à revoir »');
  t.ok((await lu()).xp - xp0 === 50 && (await texte('.bilan-xp')) === 'Exercice refait : il ne rapporte pas d\'XP.' && (await suivi(S1.id)).reussites === 2,
    '2.4 · refait après l\'erreur de sécurité : compté réussi, sans XP (D12)');

  t.section('Lot 4 · 4.3 · une cause sans preuve, une mauvaise cause');
  await ouvrir(S2);
  await p.click('#dep-suivant'); await cocher(reels(S2)); await cocher(plausibles(S2));
  await p.click('[data-controle="tensions-depart"]'); await p.click('#dep-finir'); await cocher(['tension-basse']);
  await p.click(`[data-cause="${S2.cause}"]`); await confiance(p); await p.waitForSelector('.bilan-message');
  const r3 = await texte('#vue');
  t.ok(r3.includes('Bonne cause, pas encore prouvée.') && r3.includes('Rien n\'a écarté') && r3.includes(S2.hypotheses.find(h => h.id === 'manque-phase').texte.slice(0, 20)),
    'bonne cause sans preuve : « pas encore prouvée », les hypothèses jamais écartées sont nommées');
  await ouvrir(S2);
  await p.click('#dep-suivant'); await cocher(reels(S2)); await cocher(plausibles(S2));
  await p.click('[data-controle="tensions-depart"]'); await p.click('#dep-finir'); await cocher([]);
  t.ok(await ton() === 'erreur' && (await texte('#dep-retour')).includes('écartent déjà'), 'lecture des résultats fausse : retour « erreur » qui dit ce qui était déjà écarté');
  await p.click('[data-cause="reglage-relais"]'); await confiance(p); await p.waitForSelector('.bilan-message');
  const r4 = await texte('#vue');
  t.ok(r4.includes('Cause à revoir.') && /Erreurs de raisonnement\s*1/.test(r4) && r4.includes(S2.conclusion.cause.slice(0, 30)), 'mauvaise cause : « Cause à revoir. », et la vraie cause expliquée');
  await p.waitForSelector('.zone-memo .memo[data-memo="depart-moteur"]');
  const el4 = await suivi(S2.id);
  t.ok(el4?.essais === 2 && el4.reussites === 0 && el4.critique === undefined && (await lu()).stats.depannage.sessions === 5,
    '4.4 · échecs sans danger : au suivi (2 essais, 0 réussite), sans erreur critique ; fiche « Départ moteur » proposée ; 5 séances');

  t.section('Lot 4 · 4.4 · suivi visible : liste, accueil, fiche du module, Carnet');
  await p.goto(U + '#/entrainement/depannage'); await p.waitForSelector('.ligne-depannage');
  const fins = await p.$$eval('.ligne-depannage', l => l.map(a => [a.getAttribute('href'), a.querySelector('.ligne-fin')?.textContent.trim()]));
  t.ok(fins.find(([h]) => h.endsWith(S1.id))?.[1] === 'Réussi' && fins.find(([h]) => h.endsWith(S2.id))?.[1] === 'Fait',
    `liste : « Réussi » pour le dépannage réussi, « Fait » pour celui tenté (${fins.map(f => f[1]).join(', ')})`);
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes .mode-depannage');
  t.ok((await texte('.modes .mode-depannage .mode-record')) === '1 réussi', 'accueil : le mode affiche « 1 réussi »');
  await p.goto(U + '#/entrainement/module?m=S05'); await p.waitForSelector('.liste-pratique');
  const lien = p.locator(`.liste-pratique a[href="#/entrainement/depannage?s=${S1.id}"]`);
  t.ok(await lien.count() === 1 && (await lien.textContent()).includes('Dépannage') && (await lien.textContent()).includes(S1.titre.slice(0, 20)),
    'fiche du module S05 : le dépannage dans sa mise en pratique, avec son lien');
  const metas = await p.$$eval('.liste-pratique .ligne-meta', l => l.map(x => x.textContent.replace(/\s+/g, ' ').trim()));
  const rangs = metas.map(x => (x.match(/niveau (I+)/)?.[1] ?? '').length);
  t.ok(metas.includes('Dépannage · niveau I') && rangs.every(n => n > 0) && rangs.every((n, i) => i === 0 || n >= rangs[i - 1]),
    `fiche du module S05 : mises en pratique par niveau croissant, le dépannage avec son niveau (${metas.join(' ; ')})`);
  // Renvois (I01, I02) : liens vers les mesures d'isolement de S07, dites comme telles ; S07 ne renvoie pas à lui-même.
  const renvoisDe = async m => {
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes');   // quitter la fiche précédente avant de lire la suivante
    await p.goto(U + `#/entrainement/module?m=${m}`); await p.waitForSelector('.module-etat');
    return p.$$eval('a.ligne[href^="#/entrainement/isolement?s="]', l => l.map(a => [a.getAttribute('href').split('=')[1], a.querySelector('.ligne-meta').textContent.trim(), a.querySelector('.ligne-titre').textContent.trim()]));
  };
  const [liens1, liens2, liens7] = [await renvoisDe('I01'), await renvoisDe('I02'), await renvoisDe('S07')];
  t.ok(liens1.map(x => x[0]).join() === 'iso-commande-24v' && liens2.map(x => x[0]).join() === 'iso-moteur-variateur,iso-alternateur-humide,iso-moteur-vernis'
    && [...liens1, ...liens2].every(x => x[1] === 'Mesure d\'isolement · module S07' && x[2].length > 10) && liens7.length === 8 && liens7.every(x => !x[1].includes('S07')),
    `fiches I01 et I02 : renvoi vers les mesures d'isolement de S07 (${[...liens1, ...liens2].map(x => x[2]).join(' ; ')})`);
  await p.goto(U + '#/profil'); await p.waitForSelector('.dimensions-liste');
  t.ok(/Dépannage\s*1 réussi · 5 interv\./.test(await texte('#vue')), 'Carnet : ligne « Dépannage », 1 dépannage réussi, 5 interventions');
  // Révision espacée : le dépannage raté y entre ; une fois dû (date de révision passée), il renvoie à l'intervention.
  await p.evaluate(id => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); e.stats.depannage.elements[id].revoir = 1; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); }, S2.id);
  await p.goto(U + '#/entrainement'); await p.reload(); await p.goto(U + '#/entrainement/revision'); await p.waitForSelector('.bloc-revision[data-mode="depannage"]');
  const bloc = await texte('.bloc-revision[data-mode="depannage"]');
  t.ok(bloc.includes('Dépannage') && bloc.includes(S2.titre.slice(0, 20)) && bloc.includes('boîte')
    && await p.locator(`.bloc-revision[data-mode="depannage"] a.ligne-revision.du[href="#/entrainement/depannage?s=${S2.id}"]`).count() === 1,
    `révision : bloc « Dépannage » avec le dépannage raté et sa boîte ; dû, il renvoie à l'intervention (« ${bloc.slice(0, 60)}… »)`);

  t.section('Lot 4 · 4.4 · XP d\'une réussite sans erreur en attente');
  await raisonnementFaux();
  t.ok((await lu()).xp - xp0 === 80 && (await texte('.bilan-xp')) === '+30 XP' && (await suivi(S1.id)).reussites === 3,
    '4.4 · réussi avec des erreurs de raisonnement : +30 XP, sans le bonus de 20, compté réussi (D7)');
  t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
