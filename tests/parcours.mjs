// J. Premier lancement et parcours guidé, dans l'interface : « Où en es-tu ? », « Ta prochaine séance »,
// déblocage souple (mentions, jamais de verrou), test de positionnement, réglage du profil dans le Carnet.

import { nouvellePage, attendreAnimations, imageQuestion } from './outils.mjs';

export default async function ({ t, url: U, navigateur }) {
  t.section('J. Premier lancement et parcours guidé');
  const { contexte, page: p } = await nouvellePage(navigateur, { profil: null });
  const etat = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1') || '{}'));
  const qs = await (await fetch(U + 'data/reconnaissance.json')).json();

  // Premier lancement : stockage vide → « Où en es-tu ? »
  await p.goto(U); await p.waitForSelector('#sas [data-profil]');
  t.ok(await p.locator('#sas .mode-profil[data-profil]').count() === 3 && (await p.textContent('#sas')).includes('Grand débutant') && (await p.textContent('#sas')).includes('Confirmé / Pro'),
    'premier lancement : sas « Choisis ton point de départ » à 3 choix (Grand débutant, En formation, Confirmé / Pro)');
  await p.click('[data-profil="debutant"]'); await p.waitForSelector('.socle-jeu');
  t.ok((await etat()).profil === 'debutant' && p.url().endsWith('#/entrainement/socle'), 'choix « Grand débutant » enregistré, direction le socle des 4 piliers');
  await p.goto(U + '#/entrainement'); await p.click('.tout-voir > summary'); await p.waitForSelector('.prochaine');

  // Accueil débutant : carte prioritaire en tête, ordre des modes
  const prochaine = await p.evaluate(() => { const a = document.querySelector('.prochaine'); const m = document.querySelector('.modes'); return { href: a.getAttribute('href'), avant: !!(a.compareDocumentPosition(m) & Node.DOCUMENT_POSITION_FOLLOWING), texte: a.textContent }; });
  t.ok(prochaine.href === '#/entrainement/reco?m=S01' && prochaine.avant && prochaine.texte.includes('Bases de l\'électricité') && prochaine.texte.includes('S01'), '« Ta prochaine séance » en tête : module S01 « Bases de l\'électricité », séance de questions');
  const ordre = await p.$$eval('.modes .mode', l => l.map(a => a.getAttribute('href').split('/').pop()));
  t.ok(ordre.join() === 'reco,schema,logique,calcul,panne,banc,isolement,depannage,examen', `accueil débutant : ${ordre.join(' → ')}`);
  t.ok((await p.textContent('.mode-banc')).includes('Conseillé après'), 'carte Banc : « Conseillé après un premier cas de panne réussi »');
  await attendreAnimations(p);
  const boite = await p.locator('.prochaine').boundingBox();
  t.ok(boite.height >= 64 && (await p.locator('.prochaine-go').boundingBox()).height >= 44, 'carte « Ta prochaine séance » et son bouton : cibles larges (≥ 44 px)');

  // Déblocage souple : mentions, liens toujours actifs
  await p.click('.prochaine'); await p.waitForSelector('.choix-btn');
  t.ok(p.url().endsWith('#/entrainement/reco?m=S01') && (await p.textContent('.niveau-seance')).includes('Module S01'), 'la carte ouvre directement la séance du module, en un toucher');
  await p.goto(U + '#/entrainement/reco'); await p.waitForSelector('.mode');
  const niveaux = await p.$$eval('.modes .mode', l => l.map(m => ({ lien: m.tagName === 'A', conseil: m.querySelector('.conseil')?.textContent ?? '' })));
  const r1 = qs.filter(q => q.niveau === 1);
  const progressions = await p.$$eval('.modes .mode .progression-niveau', l => l.map(x => x.textContent.trim()));
  t.ok(progressions[0] === `0/${r1.length} questions vues · 0 séance réussie sur 2` && progressions.length === 3,
    `cartes de niveau : ce qui manque pour valider (« ${progressions[0]} »)`);
  t.ok(!niveaux[0].conseil && niveaux[1].conseil.includes('validation du niveau I') && niveaux[2].conseil.includes('niveau II') && niveaux.every(n => n.lien),
    'reconnaissance : niveaux II et III « Conseillé après… », mais tous ouvrables (aucun verrou)');
  await p.click('.modes a.mode >> nth=2'); await p.waitForSelector('.choix-btn');
  t.ok(p.url().includes('n=3'), 'niveau III ouvert d\'un toucher malgré la mention');
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/panne'); await p.waitForSelector('.ligne-panne');
  const lignes = await p.$$eval('.ligne-panne', l => l.map(a => ({ niv: a.querySelector('.niv')?.className ?? '', hta: a.textContent.includes('HTA'), conseil: a.querySelector('.conseil')?.textContent ?? '' })));
  t.ok(lignes.filter(l => !l.niv.includes('niv-1')).every(l => l.conseil) && lignes.filter(l => l.hta).every(l => l.conseil.includes('HTA')),
    'cas de panne : niveaux II, III et HTA portent leur mention');

  // Maîtrise d'un module de bout en bout : tout vu + 2 séances réussies à plus de 24 h d'écart + une mise en pratique
  // (S01 a ses cas de panne depuis le 2026-12-11 : un cas réussi d'avance). Une question jamais vue, et une séance du
  // module réussie il y a 30 h : la séance tire d'abord la question jamais vue, la réussite fait basculer S01, une
  // célébration s'affiche, et la prochaine séance passe à un nouveau module.
  const { MODULES } = await import('../js/modules-donnees.js');
  const S01 = MODULES.find(m => m.id === 'S01');
  const jamaisVue = S01.reco.at(-1);
  await p.evaluate(({ reco, calcul, panne }) => {
    const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
    const vus = ids => Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1 }]));
    e.stats.reco = { sessions: 1, meilleurScore: 9, derniereSession: 1, elements: vus(reco) };
    e.stats.calcul = { sessions: 1, meilleurScore: 9, derniereSession: 1, elements: vus(calcul) };
    e.stats.panne = { sessions: 1, meilleurScore: 3, derniereSession: 1, elements: vus(panne) };
    e.modules = { S01: { seances: [{ t: Date.now() - 30 * 3_600_000, score: 9, total: 10, mode: 'calcul' }] } };
    localStorage.setItem('elec-learning:v1', JSON.stringify(e));
  }, { reco: S01.reco.slice(0, -1), calcul: S01.calcul, panne: S01.panne.slice(0, 1) });
  // D9 (porteur, 2026-12-16) : socle sauté, il garde la tête ; la séance se lit sous « Tout voir ».
  await p.reload(); await p.goto(U + '#/entrainement'); await p.click('.tout-voir > summary'); await p.waitForSelector('.prochaine');
  const manque = (await p.textContent('.prochaine-manque')).trim();
  t.ok((await p.getAttribute('.prochaine', 'href')) === '#/entrainement/reco?m=S01' && manque === `Pour maîtriser : ${S01.reco.length + S01.calcul.length - 1}/${S01.reco.length + S01.calcul.length} questions vues · 1/2 séances réussies`,
    `module en cours : la prochaine séance reste S01 (« ${manque} »)`);
  await p.goto(U + '#/entrainement/reco?m=S01');
  const vuesSeance = [];
  for (let i = 0; i < S01.reco.length; i++) {
    await p.waitForSelector('.choix-btn:not([disabled])');
    const src = await imageQuestion(p);
    const question = (await p.textContent('.question')).replace(/\s/g, '');
    const q = qs.find(x => x.image === src && x.question.replace(/\s/g, '') === question);
    vuesSeance.push(q.id);
    const textes = (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
    await p.locator('.choix-btn').nth(textes.indexOf(q.nom.replace(/\s/g, ''))).click();
    await p.click('#suivant');
  }
  await p.waitForSelector('.bilan');
  t.ok(vuesSeance[0] === jamaisVue && vuesSeance.every(id => S01.reco.includes(id)), 'séance du module : seulement ses questions, la jamais vue en premier');
  t.ok((await p.textContent('.tampon-valide'))?.trim() === 'Module maîtrisé' && (await p.textContent('.bilan-module')).includes('S01'), 'deuxième séance réussie 30 h après la première, tout vu : tampon « Module maîtrisé »');
  await p.waitForSelector('.celebration');
  t.ok((await p.textContent('.celebration-titre')).includes('S01') && (await p.locator('.celebration .etoiles svg.pleine').count()) === 3 && (await etat()).celebres?.['module-S01'] > 0,
    'célébration plein écran : module S01, trois étoiles, enregistrée pour ne jamais revenir');
  await p.keyboard.press('Escape'); await p.waitForSelector('.celebration', { state: 'detached' });
  await p.goto(U + '#/entrainement'); await p.click('.tout-voir > summary'); await p.waitForSelector('.prochaine');
  const suite = await p.getAttribute('.prochaine', 'href');
  t.ok(['#/entrainement/reco?m=S02', '#/entrainement/reco?m=S04', '#/entrainement/reco?m=S06'].includes(suite) && (await etat()).xp >= 100, `S01 maîtrisé : +100 XP, la prochaine séance ouvre un module débloqué (${suite})`);
  await p.goto(U + '#/entrainement/carte'); await p.waitForSelector('.noeud');
  t.ok(await p.locator('.noeud-maitrise[data-module="S01"] .etoiles svg.pleine').count() === 3 && await p.locator('.noeud-verrouille[data-module="S02"]').count() === 0,
    'carte : S01 maîtrisé (trois étoiles), S02 débloqué');

  // Profil confirmé : test de positionnement
  await p.goto(U + '#/profil'); await p.waitForSelector('.selecteur-profil');
  await p.click('.selecteur-profil [data-profil="confirme"]'); await p.waitForTimeout(200);
  t.ok((await etat()).profil === 'confirme' && (await p.getAttribute('.selecteur-profil [data-profil="confirme"]', 'aria-pressed')) === 'true', 'Carnet : profil changé en « Confirmé »');
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
  t.ok((await p.getAttribute('.prochaine', 'href')) === '#/entrainement/positionnement' && (await p.$$eval('.modes .mode', l => l[0].getAttribute('href'))) === '#/entrainement/banc',
    'confirmé : prochaine séance = test de positionnement ; le banc passe en tête');
  const xpAvant = (await etat()).xp ?? 0;
  await p.click('.prochaine');
  let vues = 0;
  const modesVus = new Set();
  for (let i = 0; i < 12; i++) {
    await p.waitForSelector('.choix-btn:not([disabled])');
    // La bonne réponse est lue dans l'état du test (exposé pour les tests), jamais dans le DOM.
    const q = await p.evaluate(async () => { const m = await import('/js/positionnement.js'); const x = m.positionnementEnCours(); const q = x.questions[x.index]; return { bonne: q.choix.indexOf(q.bonne), mode: q.mode, n: q.choix.length }; });
    modesVus.add(q.mode);
    if (q.mode === 'calcul' && (q.bonne < 0 || q.n < 2)) throw new Error('calcul du positionnement sans bonne réponse ou avec moins de 2 choix'); // couplage : QCM natif étoile / triangle
    await p.locator('.choix-btn').nth(q.bonne).click();
    vues++;
    await p.click('#suivant');
  }
  await p.waitForSelector('.bilan');
  const pos = (await etat()).positionnement;
  t.ok(vues === 12 && modesVus.size === 3 && pos?.score === 12 && pos.niveau === 3 && pos.niveaux.calcul === 3 && pos.niveaux.panne === 3 && (await p.textContent('.bilan')).includes('Point de départ : niveau III partout') && (await p.textContent('main')).includes('ne valide aucun niveau'),
    'test de positionnement : 12 questions (reconnaissance, calcul, cas de panne), 12/12 → point de départ au niveau III dans les trois modes (sans rien valider)');
  t.ok(((await etat()).xp ?? 0) === xpAvant, 'le test ne rapporte pas d\'XP (pas de farm d\'XP)');
  await p.goto(U + '#/entrainement/panne'); await p.waitForSelector('.ligne-panne');
  t.ok(await p.locator('.ligne-panne .conseil').count() === 0, 'après positionnement : plus aucune mention « Conseillé après… » sur les cas');
  await p.goto(U + '#/entrainement/carte'); await p.waitForSelector('.noeud');
  t.ok(await p.locator('.noeud-verrouille').count() === 0, 'positionnement au niveau III : tous les modules sont ouverts (aucun « conseillé plus tard »)');
  await p.goto(U + '#/profil'); await p.waitForSelector('.selecteur-profil');
  t.ok((await p.textContent('main')).includes('Positionnement : 12/12'), 'Carnet : résultat du positionnement affiché, mode par mode');
  t.ok(p.erreurs.length === 0, 'parcours guidé : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();

  // Un utilisateur qui a déjà de la progression mais pas de profil choisit une fois son profil ; sa progression reste.
  const { contexte: c2, page: p2 } = await nouvellePage(navigateur, { profil: null });
  await c2.addInitScript(() => { if (!localStorage.getItem('elec-learning:v1')) localStorage.setItem('elec-learning:v1', JSON.stringify({ version: 1, xp: 350, stats: {} })); });
  await p2.goto(U); await p2.waitForSelector('#sas');
  await p2.click('#sas [data-profil="formation"]'); await p2.waitForSelector('.carte-rang');
  t.ok(await p2.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')).xp) === 350, 'utilisateur existant (350 XP, pas de profil) : le sas une seule fois, progression gardée');
  await c2.close();

  // ---------- À réviser : une erreur revient, puis s'espace ----------
  const { contexte: c3, page: p3 } = await nouvellePage(navigateur);
  const lireEtat = () => p3.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  const mesErreurs = async () => { await p3.goto(U + '#/profil'); await p3.waitForSelector('.bloc-erreurs'); await p3.click('.bloc-erreurs .btn'); await p3.waitForSelector('.revision-carnet'); };
  await mesErreurs();
  t.ok((await p3.textContent('.revision-carnet')).includes('aucune erreur'), 'Carnet › Mes erreurs : « À réviser » vide au départ');
  await p3.goto(U + '#/entrainement/reco?n=1'); await p3.waitForSelector('.choix-btn');
  const src = await imageQuestion(p3);
  const question = (await p3.textContent('.question')).replace(/\s/g, '');
  const rate = qs.find(x => x.image === src && x.question.replace(/\s/g, '') === question);
  const textes = (await p3.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
  await p3.locator('.choix-btn').nth(textes.findIndex(x => x !== rate.nom.replace(/\s/g, ''))).click();
  t.ok((await lireEtat()).stats.reco.elements[rate.id].boite === 1, `question ratée (${rate.id}) : boîte 1 de révision`);
  await p3.goto(U + '#/entrainement'); await p3.waitForSelector('.prochaine');
  // Selon la question tirée : une erreur de sécurité prend la carte de tête (D17), une autre reste un rappel sous la séance.
  const secu = !!(await lireEtat()).stats.reco.elements[rate.id].critique, place = secu ? '.prochaine' : '.rappel-revision';
  const annonce = (await p3.textContent(place)).replace(/[\s\u00a0\u202f]+/g, ' ');
  t.ok(/Révision du jour : 1 question/.test(annonce) && /erreur de sécurité/.test(annonce) === secu && await p3.locator('.rappel-revision').count() === (secu ? 0 : 1), 'accueil : rappel « Révision du jour : 1 question »');
  await p3.click(place); await p3.waitForSelector('.choix-btn'); await p3.goto(U + '#/entrainement/revision'); await p3.waitForSelector('.bloc-revision');
  t.ok((await p3.textContent('.bloc-revision[data-mode="reco"]')).includes('boîte 1/5'), 'écran « À réviser » : la question, en boîte 1/5, à revoir maintenant');
  await p3.click('.bloc-revision[data-mode="reco"] .btn.principal'); await p3.waitForSelector('.choix-btn');
  t.ok((await p3.textContent('.niveau-seance')).includes('Révision') && (await p3.textContent('.entete-session, .session-entete, main')).includes('/01'),
    'séance de révision : une seule question, celle qui a été ratée');
  const textes2 = (await p3.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1));
  await p3.locator('.choix-btn').nth(textes2.findIndex(x => x === rate.nom.replace(/\s/g, ''))).click();
  const el = (await lireEtat()).stats.reco.elements[rate.id];
  t.ok(el.boite === 2 && el.revoir - Date.now() > 20 * 3600 * 1000, 'réussie en révision : boîte 2, revue dans un jour');
  await mesErreurs();
  t.ok((await p3.textContent('.revision-carnet')).includes('rien pour aujourd'), 'Carnet › Mes erreurs : plus rien à revoir aujourd\'hui, 1 élément en révision');
  t.ok(p3.erreurs.length === 0, 'révision : aucune erreur dans la console' + (p3.erreurs.length ? ' — ' + p3.erreurs.join(' | ') : ''));
  await c3.close();
}
