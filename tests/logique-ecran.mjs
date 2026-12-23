// V1 présentable · 1 : écran « Logique câblée » (js/logique-ecran.js), bâtiment. L'écran affiche ce que calcule le moteur
// (tests/logique.mjs) : on vérifie ici qu'il le montre au doigt, sur iPhone 13.
// H1 : accès (mode Schéma électrique, fiche du module H02), liste des exercices.
// H2 : simple allumage en 4 étapes : prédire, observer (interrupteur), comprendre (sécurité), compléter (danger puis juste).
// H3 : mémoire et temps à l'écran (télérupteur, minuterie), libellés sûrs, thème sombre, console propre.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, RACINE } from './outils.mjs';

export default async function ({ t, url: U, navigateur }) {
  const { exercices } = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/logique-batiment.json'), 'utf8'));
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
  await p.goto(U + '#/entrainement/schema'); await p.waitForSelector('.choix-schema');
  await p.click('.choix-schema a[href="#/entrainement/logique"]'); await p.waitForSelector('.liste-pratique .ligne');
  t.ok(await p.locator('.liste-pratique .ligne').count() === exercices.length && (await texte('#vue')).includes('Minuterie') && (await texte('#vue')).includes('en relecture'),
    `mode Schéma électrique → onglet « Logique câblée » : les ${exercices.length} exercices du bâtiment, signalés en relecture`);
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

  const { contexte: sombre, page: ps } = await nouvellePage(navigateur, { colorScheme: 'dark' });
  await ps.goto(U + '#/entrainement'); await ps.waitForSelector('.modes');
  await ps.goto(U + '#/entrainement/logique?e=logique-va-et-vient'); await ps.waitForSelector('.logique-cadre');
  t.ok(await ps.evaluate(() => getComputedStyle(document.querySelector('.logique-cadre')).backgroundColor) === 'rgb(255, 255, 255)', 'thème sombre : le schéma reste noir sur blanc');
  await sombre.close();
  t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
