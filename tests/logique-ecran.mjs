// V1 présentable · 1 : écran « Logique câblée » (js/logique-ecran.js), bâtiment. L'écran affiche ce que calcule le moteur
// (tests/logique.mjs) : on vérifie ici qu'il le montre au doigt, sur iPhone 13.
// H1 : accès (mode Schéma électrique, fiche du module H02), liste des exercices.
// H2 : simple allumage en 4 étapes : prédire, observer (interrupteur), comprendre (sécurité), compléter (danger puis juste).
// H3 : mémoire et temps à l'écran (télérupteur, minuterie), libellés sûrs, thème sombre, console propre.
// H4 : industrie : liste par famille, onglets Commande / Puissance, moteur (sens, couplage), temporisation au travail,
// relais thermique, erreur de sécurité d'un moteur bloqué comptée sur le module I02.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE } from './outils.mjs';

export default async function ({ t, url: U, navigateur }) {
  const { exercices } = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/logique-batiment.json'), 'utf8'));
  const industrie = ['industrie', 'automate'].flatMap(f => JSON.parse(fs.readFileSync(path.join(RACINE, `data/logique-${f}.json`), 'utf8')).exercices);
  const { contexte, page: p } = await nouvellePage(navigateur);
  const texte = async sel => (await p.textContent(sel)).replace(/\s+/g, ' ').trim();
  const lu = async () => JSON.parse(await p.evaluate(() => localStorage.getItem('elec-learning:v1')) ?? '{}');
  const etape = async () => texte('.logique-etape-nom');
  const ouvrir = async id => { await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes'); await p.goto(U + `#/entrainement/logique?e=${id}`); await p.waitForSelector('.logique-cadre'); };
  const choisir = async libelle => { await p.locator('.choix-btn', { hasText: libelle }).click(); await p.waitForSelector('.explication'); };
  const vus = [];
  const noter = async () => vus.push(await texte('#vue'));

  t.section('H1. Accès');
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes');
  // Finition (V1 présentable · 2) : la logique câblée est aussi un mode de l'accueil, juste après « Schéma électrique ».
  const ordre = await p.$$eval('.modes .mode', l => l.map(a => a.getAttribute('href').split('/').pop()));
  const recordAvant = await texte('.mode-logique .mode-record');
  await p.click('.modes .mode-logique'); await p.waitForSelector('.liste-pratique .ligne');
  t.ok(ordre.indexOf('logique') === ordre.indexOf('schema') + 1 && recordAvant === '' && p.url().endsWith('#/entrainement/logique'),
    `accueil : mode « Logique câblée » après « Schéma électrique », sans record avant le premier exercice, qui ouvre la liste (${ordre.join(', ')})`);
  await p.goto(U + '#/entrainement/schema'); await p.waitForSelector('.choix-schema');
  await p.click('.choix-schema a[href="#/entrainement/logique"]'); await p.waitForSelector('.liste-pratique .ligne');
  const listes = await p.locator('.liste-pratique').evaluateAll(ls => ls.map(l => l.querySelectorAll('.ligne').length));
  t.ok(JSON.stringify(listes) === JSON.stringify([exercices.length, industrie.length]) && (await texte('#vue')).includes('Minuterie') && (await texte('#vue')).includes('en relecture') &&
    (await texte('#vue')).includes('Démarrage étoile-triangle'),
    `mode Schéma électrique → onglet « Logique câblée » : les ${exercices.length} exercices du bâtiment, puis les ${industrie.length} de l'industrie, signalés en relecture`);
  await p.goto(U + '#/entrainement/module?m=H02'); await p.waitForSelector('.actions-module');
  t.ok(await p.locator('a[href^="#/entrainement/logique?e="]').count() === exercices.length, 'fiche du module H02 : un lien par exercice de logique câblée');

  t.section('H2. Simple allumage, en 4 étapes');
  const xp0 = (await lu()).xp ?? 0;
  await ouvrir('logique-simple-allumage');
  t.ok(/Étape 1 sur 4 · Prédire/.test(await etape()) && await p.locator('.logique-cadre .halo').count() === 1 && await p.locator('.logique-cadre .courant').count() === 0 &&
    await p.locator('.logique-cadre .tension').count() > 0 && (await texte('.legende-logique')).includes('sous tension, sans courant'),
    'prédire : S1 encadré, au repos aucun courant, l\'amont de S1 en tirets, légende courant / tension');
  const couleurs = await p.evaluate(() => ({
    trait: getComputedStyle(document.querySelector('.logique-cadre .tension')).stroke,
    legende: document.querySelector('.legende-logique line[stroke-dasharray]').getAttribute('stroke')
  }));
  t.ok(couleurs.trait === 'rgb(194, 65, 12)' && couleurs.legende === '#C2410C', `prédire : tension sans courant en orange foncé, à l'écran (${couleurs.trait}) comme dans la légende`);
  t.ok(await p.locator('.logique-cadre + .badge-statut, .badge-statut').count() >= 1, 'prédire : pastille de statut de l\'exercice (en relecture)');
  await choisir('Elle s\'allume.');
  t.ok((await texte('.explication')).startsWith('Juste.') && await p.locator('.choix-btn.juste').count() === 1, 'prédire : la bonne réponse calculée par le moteur est acceptée');
  await noter();
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S1"]');
  t.ok(/Étape 2 sur 4 · Observer/.test(await etape()) && await texte('#etat-circuit') === 'E1 éteinte.', 'observer : au repos, « E1 éteinte. » (jamais « hors tension »)');
  await p.click('.commande[data-rep="S1"]');
  t.ok(await p.getAttribute('.commande[data-rep="S1"]', 'aria-pressed') === 'true' && await texte('#etat-circuit') === 'E1 allumée.' &&
    await p.locator('.logique-cadre .courant[marker-mid]').count() > 0 && await p.locator('.logique-cadre .sym.actif[data-symbole="lampe"]').count() === 1,
    'observer : S1 basculé (aria-pressed), lampe allumée, le courant circule avec ses chevrons');
  await noter();
  await p.click('.commande[data-rep="S1"]');
  t.ok(await p.getAttribute('.commande[data-rep="S1"]', 'aria-pressed') === 'false' && await texte('#etat-circuit') === 'E1 éteinte.', 'observer : S1 rebasculé, la lampe s\'éteint');
  await p.click('#pourquoi'); await p.waitForSelector('.explication.est-juste');
  t.ok(/Étape 3 sur 4 · Comprendre/.test(await etape()) && /VAT/.test(await texte('.explication')) && /habilitation/.test(await texte('.explication')),
    'comprendre : le chemin du courant, et la consigne de sécurité (couper, condamner, VAT, habilitation)');
  t.ok(await p.locator('.logique-cadre .courant[marker-mid]').count() > 0 && await p.locator('.logique-cadre .sym.actif[data-symbole="lampe"]').count() === 1,
    'comprendre : S1 laissé ouvert à l\'étape précédente, le schéma montre quand même le chemin du courant (lampe allumée)');
  await noter();
  await p.click('#suivant'); await p.waitForSelector('.choix-btn');
  t.ok(/Étape 4 sur 4 · Compléter/.test(await etape()), 'compléter : quatrième étape');
  await choisir('Sur le neutre');
  const danger = await texte('.explication');
  t.ok(await p.locator('.explication.est-danger').count() === 1 && danger.startsWith('Erreur de sécurité') && /coupe le neutre/.test(danger) &&
    await p.locator('.explication .risque').count() === 1 && /NF C 15-100/.test(danger) && await p.locator('.logique-cadre .tension').count() > 0,
    'compléter : l\'interrupteur sur le neutre fonctionne mais est une erreur de sécurité, dite en clair, schéma en tirets (lampe encore sous tension)');
  await noter();
  await p.click('#suivant'); await p.waitForSelector('.choix-btn:not([disabled])');
  await choisir('Sur la phase');
  t.ok((await texte('.explication')).startsWith('Juste.') && !(await texte('.explication')).includes('XP'), 'compléter : refait juste, sans XP (pas du premier coup)');
  await p.click('#suivant'); await p.waitForSelector('.bilan');
  const apres = await lu();
  t.ok((apres.xp ?? 0) - xp0 === 10 && apres.stats?.schema?.sessions >= 1 && /01\/02/.test(await texte('.bilan')) && (await texte('#vue')).includes('Exercice suivant : Va-et-vient'),
    `fin : +10 XP (la prédiction ; ici +${(apres.xp ?? 0) - xp0}), 1 point sur 2, séance comptée, lien vers l'exercice suivant (Va-et-vient)`);
  // La logique câblée se note sur 2, le quiz « Schéma électrique » sur 10 : l'un n'écrit jamais dans le record de l'autre.
  const carteSchema = async () => { await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes .mode-schema', { state: 'attached' }); return texte('.modes .mode-schema'); };
  const sansQuiz = await carteSchema();
  t.ok(!sansQuiz.includes('/10') && (apres.stats?.schema?.meilleurScore ?? 0) === 0,
    `accueil : un exercice de logique câblée ne donne pas de record au quiz « Schéma électrique » (« ${sansQuiz.slice(0, 40)}… »)`);
  const recordQuiz = async score => { await p.evaluate(s => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); e.stats.schema.meilleurScore = s; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); }, score); await p.reload(); return carteSchema(); };
  const pollue = await recordQuiz(2), vrai = await recordQuiz(7);
  t.ok(!pollue.includes('/10') && vrai.includes('07/10'),
    'accueil : une sauvegarde qui porte déjà ce faux record (2) ne l\'affiche plus ; le vrai record du quiz (7) reste affiché');
  await recordQuiz(0);
  const noteSA = apres.stats?.schema?.elements?.['logique-simple-allumage'];
  t.ok(Number.isFinite(noteSA?.critique) && noteSA.essais === 1 && noteSA.reussites === 0,
    'sécurité non compensable : le câblage dangereux du premier essai est noté (erreur de sécurité en attente) ; le nouvel essai juste ne l\'efface pas');
  await p.goto(U + '#/entrainement/module?m=H02'); await p.waitForSelector('.actions-module');
  const fiche = await texte('#vue');
  t.ok(await p.locator('.securite-attente a[href="#/entrainement/logique?e=logique-simple-allumage"]').count() === 1 && /Logique câblée/.test(await texte('.securite-attente')) &&
    /Erreur de sécurité/.test(fiche) && /1 erreur de sécurité à corriger/.test(fiche),
    'fiche du module H02 : l\'erreur de sécurité attend, avec le lien vers l\'exercice de logique câblée à refaire');
  await ouvrir('logique-simple-allumage');
  await choisir('Elle s\'allume.');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S1"]');
  await p.click('#pourquoi'); await p.waitForSelector('.explication.est-juste');
  await p.click('#suivant'); await p.waitForSelector('.choix-btn');
  await choisir('Sur la phase');
  const refait = (await lu()).stats?.schema?.elements?.['logique-simple-allumage'];
  await p.goto(U + '#/entrainement/module?m=H02'); await p.waitForSelector('.actions-module');
  t.ok(refait && !('critique' in refait) && refait.reussites === 1 && await p.locator('.securite-attente').count() === 0,
    'refait juste du premier coup, plus tard : l\'erreur de sécurité est effacée, la fiche du module ne la montre plus');

  await ouvrir('logique-va-et-vient');
  await p.locator('.choix-btn').first().click(); await p.waitForSelector('.explication');
  await p.click('#suivant'); await p.waitForSelector('.commande');
  await p.click('#pourquoi'); await p.waitForSelector('.explication.est-juste');
  await p.click('#suivant'); await p.waitForSelector('.choix-btn');
  await choisir('Au point B');
  const vvFaux = (await lu()).stats?.schema?.elements?.['logique-va-et-vient'];
  const fauxTexte = await texte('.explication');
  await p.goto(U + '#/entrainement/module?m=H02'); await p.waitForSelector('.actions-module');
  t.ok(fauxTexte.startsWith('Pas encore.') && vvFaux?.essais === 1 && vvFaux.reussites === 0 && !('critique' in vvFaux) &&
    await p.locator('.securite-attente').count() === 0,
    'compléter : une réponse fausse sans danger (va-et-vient, navette sur la lampe) est notée comme une erreur ordinaire, sans erreur de sécurité');

  t.section('H3. Mémoire, temps, libellés');
  await ouvrir('logique-telerupteur');
  await choisir('reste allumée');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S2"]');
  await p.click('.commande[data-rep="S2"]');
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="S2"]').classList.contains('enfoncee'));
  t.ok(await texte('#etat-circuit') === 'E1 allumée. Bobine KL1 au repos.', 'télérupteur : poussoir relâché, la lampe reste allumée, la bobine ne l\'est plus');
  await noter();
  await ouvrir('logique-minuterie');
  await choisir('puis s\'éteint seule');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S1"]');
  t.ok(await p.isHidden('#temps'), 'minuterie : pas de bouton « temps » tant qu\'aucune temporisation ne court');
  await p.click('.commande[data-rep="S1"]');
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="S1"]').classList.contains('enfoncee'));
  const encours = await texte('#etat-circuit');
  await p.click('#temps');
  t.ok(/E1 allumée/.test(encours) && /temporisation en cours/.test(encours) && await texte('#etat-circuit') === 'E1 éteinte. Bobine KA1 au repos.' && await p.isHidden('#temps'),
    'minuterie : relâchée, la lampe reste allumée (temporisation en cours) ; le temps passé, elle s\'éteint');
  await noter();
  t.ok(vus.every(v => !/hors tension|sans danger/i.test(v)), 'jamais « hors tension » ni « sans danger » à l\'écran');

  t.section('H4. Industrie : onglets, moteur, temps');
  const vueBox = async () => p.getAttribute('.logique-cadre svg', 'viewBox');
  await ouvrir('logique-simple-allumage');
  t.ok(await p.locator('[data-partie]').count() === 0, 'bâtiment (sans moteur) : pas d\'onglets Commande / Puissance');
  await ouvrir('logique-etoile-triangle');
  const vbCommande = await vueBox();
  const haloCommande = await p.locator('.logique-cadre .halo').count();
  await p.click('[data-partie="puissance"]');
  await p.waitForFunction(v => document.querySelector('.logique-cadre svg').getAttribute('viewBox') !== v, vbCommande);
  const vbPuissance = await vueBox();
  const xC = Number(vbCommande.split(' ')[0]), xP = Number(vbPuissance.split(' ')[0]), lP = Number(vbPuissance.split(' ')[2]);
  t.ok(await p.locator('[data-partie="commande"][aria-current]').count() === 0 && await p.locator('[data-partie="puissance"][aria-current]').count() === 1 &&
    haloCommande === 1 && xP < xC && xP + lP <= xC + 1 && xP + lP <= 230 && await p.locator('.logique-cadre text', { hasText: 'M1' }).count() >= 1,
    `étoile-triangle, prédire : deux onglets ; Commande montre S2 encadré (viewBox ${vbCommande}), Puissance le moteur M1, à gauche, sans recouvrement ni l'étiquette 24V de la commande (viewBox ${vbPuissance})`);
  await choisir('En étoile, puis en triangle');
  t.ok((await texte('.explication')).startsWith('Juste.'), 'étoile-triangle, prédire : la bonne réponse est « En étoile, puis en triangle »');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S2"]');
  const etapeObserver = await vueBox();
  const libelles = await texte('.commandes');
  t.ok(etapeObserver === vbPuissance && /F1\s*Relais thermique · simuler une surcharge/.test(libelles) && await p.isHidden('#temps') && await texte('#etat-circuit') === "M1 à l'arrêt. Bobine KA1 au repos. Bobine KM2 au repos. Bobine KM1 au repos. Bobine KM3 au repos.",
    `observer : l'onglet choisi est gardé, F1 se déclenche à la main (${libelles}) ; à l'arrêt, pas de bouton « temps » (${await texte('#etat-circuit')})`);
  await p.click('.commande[data-rep="S2"]');
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="S2"]').classList.contains('enfoncee'));
  const enEtoile = await texte('#etat-circuit');
  const tempsVisible = await p.isVisible('#temps');
  const chevronsPuissance = await p.locator('.logique-cadre .courant').count();
  await p.click('#temps');
  const enTriangle = await texte('#etat-circuit');
  t.ok(/^M1 tourne, sens direct, couplé en étoile\./.test(enEtoile) && tempsVisible && chevronsPuissance > 0 &&
    /^M1 tourne, sens direct, couplé en triangle\./.test(enTriangle) && /Bobine KM2 au repos\. Bobine KM1 alimentée\. Bobine KM3 alimentée\./.test(enTriangle) && await p.isHidden('#temps'),
    `observer : S2 relâché, « ${enEtoile} » (bouton « temps » proposé, courant dessiné dans la puissance) ; le temps passé, « ${enTriangle} »`);
  await p.click('.commande[data-rep="F1"]');
  await p.waitForFunction(() => document.querySelector('#etat-circuit').textContent.includes("M1 à l'arrêt"));
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="F1"]').classList.contains('enfoncee'));
  t.ok(/^M1 à l'arrêt\./.test(await texte('#etat-circuit')) && await p.getAttribute('.commande[data-rep="F1"]', 'aria-pressed') === null,
    'observer : le relais thermique F1 déclenche, le moteur s\'arrête ; F1 réarmé, il ne redémarre pas seul (auto-maintien perdu)');
  await p.click('#pourquoi'); await p.waitForSelector('#schema-comprendre');
  const comprendre = await texte('#vue');
  await p.click('#suivant'); await p.waitForSelector('#schema-complet');
  t.ok(/√3 fois plus faible/.test(comprendre) && await p.locator('[data-partie="puissance"][aria-current]').count() === 1 &&
    await p.locator('.logique-cadre circle + text', { hasText: '1' }).count() === 1,
    'comprendre : l\'étoile sous tension réduite ; compléter : le fil manquant est dans la puissance, l\'onglet Puissance s\'ouvre seul, point 1 visible');
  await choisir('Nulle part : laissée libre');
  const bloque = await texte('.explication');
  const etBloque = (await lu()).stats?.schema?.elements?.['logique-etoile-triangle'];
  await p.goto(U + '#/entrainement/module?m=I02'); await p.waitForSelector('.actions-module');
  t.ok(bloque.startsWith('Erreur de sécurité') && /sous tension mais ne tourne pas/.test(bloque) && /incendie/.test(bloque) && /isolant brûlé/.test(bloque) && !/conducteur de protection/.test(bloque) &&
    Number.isFinite(etBloque?.critique) && etBloque.essais === 1 && await p.locator('.securite-attente').count() === 1,
    `compléter : étoile ouverte → erreur de sécurité (moteur bloqué, il chauffe), avec le risque de ce choix (pas celui du PE), comptée sur la fiche du module I02`);
  await ouvrir('logique-demarrage-direct');
  await choisir('Il démarre et continue de tourner');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S2"]');
  await p.click('.commande[data-rep="S2"]');
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="S2"]').classList.contains('enfoncee'));
  const auto = await texte('#etat-circuit');
  await p.click('.commande[data-rep="S1"]');
  await p.waitForFunction(() => document.querySelector('#etat-circuit').textContent.includes("M1 à l'arrêt"));
  t.ok(/^M1 tourne, sens direct\. Bobine KM1 alimentée\.$/.test(auto) && await p.locator('.commande[data-rep="Q1"]').count() === 0,
    `démarrage direct : S2 relâché, « ${auto} » (auto-maintien), S1 arrête ; la précoupure Q1 n'est pas une commande`);
  await noter();
  // D15 : une erreur de sécurité d'avant la règle n'attend plus ; refaite, l'erreur est ordinaire et le court-circuit reste expliqué.
  await p.evaluate(() => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); e.stats.schema.elements['logique-temporisations'] = { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1790000000000, critique: 1790000000000 };
    localStorage.setItem('elec-learning:v1', JSON.stringify(e)); });
  await p.reload(); await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.actions-module');
  const attenteI01 = await p.locator('.securite-attente').count();
  await ouvrir('logique-temporisations');
  await choisir('après la durée réglée');
  await p.click('#suivant'); await p.waitForSelector('.commande');
  await p.click('#pourquoi'); await p.waitForSelector('#schema-comprendre');
  await p.click('#suivant'); await p.waitForSelector('#schema-complet');
  const enonce = await texte('.question');
  await choisir('Au 0 V de la commande');
  const cc24 = await texte('.explication'), note24 = (await lu()).stats.schema.elements['logique-temporisations'];
  t.ok(/^Commande 24 V protégée, installation consignée par une personne habilitée\./.test(enonce) && cc24.startsWith('Pas encore.') && !/Danger|C'est un danger/.test(cc24) && !await p.locator('.explication.est-danger').count()
    && /relie le 24 V au 0 V : court-circuit/.test(cc24) && /reliés sans récepteur entre eux/.test(cc24) && /En 230 V ou en 400 V, un court-circuit est toujours une erreur de sécurité/.test(cc24) && /NF EN 60204-1/.test(cc24),
    'temporisations, 24 V relié au 0 V : « Pas encore. », jamais « Erreur de sécurité » ; court-circuit, risque et norme toujours expliqués ; énoncé : commande protégée, installation consignée');
  await p.goto(U + '#/entrainement/erreurs'); await p.waitForSelector('a[href*="logique-temporisations"]');
  const ligne24 = await p.locator('a[href*="logique-temporisations"]').first().evaluate(a => (a.closest('li, .carte, section') ?? a).textContent);
  await p.goto(U + '#/entrainement/module?m=I01'); await p.waitForSelector('.actions-module');
  t.ok(attenteI01 === 0 && !await p.locator('.securite-attente').count() && note24.essais === 2 && note24.critique === undefined && !/sécurité/i.test(ligne24),
    'ancienne erreur de sécurité sur cet exercice : la fiche du module I01 ne bloque plus ; elle reste dans « Mes erreurs », en erreur ordinaire');
  await ouvrir('logique-inversion-sens');
  await p.click('[data-partie="puissance"]'); await p.waitForSelector('[data-partie="puissance"][aria-current]');
  await choisir('Rien : il garde son sens');
  await p.click('#suivant'); await p.waitForSelector('.commande[data-rep="S3"]');
  await p.click('.commande[data-rep="S3"]');
  await p.waitForFunction(() => !document.querySelector('.commande[data-rep="S3"]').classList.contains('enfoncee'));
  t.ok(/^M1 tourne, sens inverse\./.test(await texte('#etat-circuit')), 'inversion : S3 seul, le moteur tourne en sens inverse');
  await p.click('#pourquoi'); await p.waitForSelector('#schema-comprendre');
  await p.click('#suivant'); await p.waitForSelector('#schema-complet');
  t.ok(await p.locator('[data-partie="commande"][aria-current]').count() === 1, 'inversion, compléter : le fil manquant est dans la commande, l\'onglet Commande s\'ouvre seul');
  await choisir('Juste après le bouton S2');
  const cc = await texte('.explication');
  t.ok(cc.startsWith('Erreur de sécurité') && /verrouillage mécanique/.test(cc) && /deux phases/.test(cc),
    'inversion, compléter : verrouillage électrique contourné → erreur de sécurité, le verrouillage mécanique dit comme dernier rempart');
  // Finition (V1 présentable · 2) : « Erreur de sécurité » se touche et se dit en clair, comme les mots de l'industrie.
  await p.click('.explication .tampon .terme[data-terme="erreur-securite"]'); await p.waitForSelector('.bulle-lexique[open]');
  const enClair = await texte('.bulle-def');
  await p.click('.bulle-lexique [data-fermer]');
  const motsEcran = await p.$$eval('#vue .terme', l => l.map(e => e.dataset.terme));
  t.ok(/blesser ou tuer/.test(enClair) && /refait sans erreur/.test(enClair) && ['reperes', 'verrouillage'].every(id => motsEcran.includes(id)),
    `erreur de sécurité touchable, dite en clair (« ${enClair} ») ; repères et verrouillage expliqués sur l'écran`);
  // Le mot d'avant reste lisible (code-reviewer, PR #56) : « contacteur » et « KM2 », termes eux-mêmes, ne cachent pas « colle » / « retombe ».
  await p.evaluate(() => document.getElementById('vue').insertAdjacentHTML('beforeend', '<p id="t-colle">Le contacteur colle, puis KM2 retombe.</p>'));
  await p.waitForSelector('#t-colle .terme[data-terme="coller"]', { timeout: 5000 }).catch(() => {});
  const colle = await p.$$eval('#t-colle .terme', l => l.map(e => `${e.dataset.terme}:${e.textContent}`));
  t.ok(colle.includes('coller:colle'), `à l'écran, « colle » après « contacteur » devient touchable (${colle.join(', ') || 'aucun'})`);
  await p.evaluate(() => document.getElementById('t-colle').remove());
  await p.click('[data-partie="puissance"]'); await p.waitForSelector('[data-partie="puissance"][aria-current]');
  await p.click('#suivant'); await p.waitForFunction(() => !document.querySelector('.explication'));
  t.ok(await p.locator('[data-partie="puissance"][aria-current]').count() === 1 && await p.locator('.choix-btn:not([disabled])').count() === 3,
    'compléter, « Refaire » : l\'onglet choisi par l\'apprenant (Puissance) est gardé, les trois câblages sont de nouveau proposés');
  await noter();
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.mode-logique');
  const recordApres = await texte('.mode-logique .mode-record');
  t.ok(/^[1-9]\d* réussis?$/.test(recordApres), `accueil : le mode « Logique câblée » compte les exercices réussis (« ${recordApres} »)`);

  const { contexte: sombre, page: ps } = await nouvellePage(navigateur, { colorScheme: 'dark' });
  await ps.goto(U + '#/entrainement'); await ps.waitForSelector('.modes');
  await ps.goto(U + '#/entrainement/logique?e=logique-va-et-vient'); await ps.waitForSelector('.logique-cadre');
  t.ok(await ps.evaluate(() => getComputedStyle(document.querySelector('.logique-cadre')).backgroundColor) === 'rgb(255, 255, 255)', 'thème sombre : le schéma reste noir sur blanc');
  await sombre.close();
  t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
