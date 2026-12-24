// P19 (choix du porteur, 2026-12-23 : forme B, « Je connais déjà, passer », « Revoir l'exemple » sans perdre la saisie) :
// avant le premier calcul d'un type, un exemple résolu avec d'autres valeurs, en trois étapes (règle, calcul posé,
// piège). Montré automatiquement une seule fois par type, jamais pour un type déjà pratiqué ; il ne compte ni dans le
// score, ni en XP, ni dans les statistiques.

import { nouvellePage, IDS_CALCUL } from './outils.mjs';

// Un toucher sur « Étape suivante », puis le temps d'un regard : l'écran ignore un second toucher dans les 400 ms.
const suivant = async page => { await page.click('#exemple-suivant'); await page.waitForTimeout(450); };
// Ouvre une série dont le premier calcul a son exemple automatique. L'exemple est tiré contre les autres calculs de la
// série (tirerExemple) : un type à peu de valeurs peut ne pas en avoir dans une série donnée ; on en tire alors une autre.
const ouvrirAvecExemple = async (page, U, hash) => {
  for (let i = 0; i < 30; i++) {
    await page.goto(U + '#/entrainement'); await page.waitForSelector('.modes', { state: 'attached' });
    await page.goto(U + hash); await page.waitForSelector('.exercice', { state: 'attached' });
    if (await page.locator('.exemple-guide').count()) return true;
  }
  return false;
};
const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();

export default async function ({ t, url: U, navigateur }) {
  t.section('P19. Exemple guidé au premier calcul d\'un type');
  const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant', exemplesVus: false });
  const etat = () => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  const courant = () => p.evaluate(async () => { const s = (await import('/js/calcul.js')).sessionEnCours(); const e = s.exercices[s.index]; return { id: e.generateur.id, enonce: e.enonce, choix: !!e.choix }; });
  const visible = sel => p.isVisible(sel);

  t.ok(IDS_CALCUL.join() === (await (async () => { await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes', { state: 'attached' }); return p.evaluate(async () => (await import('/js/calcul.js')).GENERATEURS.map(g => g.id).join()); })()),
    `outil de test : les ${IDS_CALCUL.length} types de calcul lus dans le source sont exactement ceux de GENERATEURS`);

  // Premier calcul d'un module : l'exemple d'abord, l'exercice caché derrière.
  await ouvrirAvecExemple(p, U, '#/entrainement/calcul?m=S01'); await p.waitForSelector('.exemple-guide');
  const ex = await courant();
  const titre = net(await p.textContent('.exemple-guide .surtitre'));
  const enonceExemple = net(await p.textContent('.exemple-guide .enonce'));
  t.ok(!ex.choix && await visible('.exemple-guide .tampon') && net(await p.textContent('.exemple-guide .tampon')) === 'Je te montre.'
      && !(await visible('.clavier')) && !(await visible('.exercice')) && await p.locator('.session-entete').count() === 1 && !(await visible('.session-entete'))
      && await p.locator('.clavier').count() === 1,
    `premier calcul « ${titre} » : écran « Je te montre. », l'exercice prêt mais caché derrière`);
  t.ok(enonceExemple !== net(ex.enonce) && enonceExemple.length > 20, `l'exemple a d'autres valeurs que l'exercice (« ${enonceExemple} »)`);
  const etapes = async () => p.$$eval('.exemple-etapes .lecon-titre, .exemple-etapes .surtitre', l => l.map(e => e.textContent.trim()));
  t.ok((await etapes()).join() === '1 · La règle' && net(await p.textContent('#exemple-suivant')) === 'Étape suivante'
      && net(await p.textContent('#exemple-passer')) === 'Je connais déjà, passer',
    'une étape à la fois : d\'abord la règle seule, « Étape suivante » et « Je connais déjà, passer »');

  const tailles = await p.$$eval('#exemple-suivant, #exemple-passer', l => l.map(b => Math.round(b.getBoundingClientRect().height)));
  t.ok(tailles.length === 2 && tailles.every(h => h >= 44) && await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    `boutons de l'exemple d'au moins 44 px de haut (${tailles.join(', ')} px), aucun débordement horizontal`);

  // Le clavier physique ne tape rien derrière l'exemple.
  await p.keyboard.press('7');
  await suivant(p);
  t.ok((await etapes()).join() === '1 · La règle,2 · Le calcul posé' && /=/.test(await p.textContent('.exemple-etapes .solution')), 'puis le calcul posé, sous la règle');
  await suivant(p);
  t.ok((await etapes()).join() === '1 · La règle,2 · Le calcul posé,3 · Le piège' && net(await p.textContent('#exemple-suivant')) === 'À toi : d\'autres valeurs'
      && await p.locator('#exemple-passer').count() === 0,
    'puis le piège ; « À toi : d\'autres valeurs », sans « passer » à la dernière étape');
  await suivant(p);
  await p.waitForSelector('.clavier');
  t.ok(await p.evaluate(() => document.activeElement?.matches('.exercice .enonce')), '« À toi » : le focus passe sur l\'énoncé de l\'exercice');
  const e1 = await etat();
  t.ok(await p.locator('.exemple-guide').count() === 0 && await visible('.exercice') && net(await p.textContent('.exercice .enonce')) === net(ex.enonce)
      && net(await p.textContent('#reponse')) === '' && net(await p.textContent('.session-score')) === 'Score 00',
    '« À toi » : l\'exercice, tel qu\'il était, sans rien de tapé derrière l\'exemple, score inchangé');
  t.ok(e1.exemples?.[ex.id] > 0 && !e1.stats?.calcul?.elements?.[ex.id] && !(e1.xp > 0),
    `exemple noté comme vu pour « ${ex.id} », hors statistiques et sans XP`);

  // « Revoir l'exemple » : mêmes valeurs, et la saisie en cours ne se perd pas.
  for (const k of ['1', '2', ',', '5']) await p.click(`[data-touche="${k}"]`);
  const lien = await p.locator('#revoir-exemple').boundingBox();
  t.ok(net(await p.textContent('#revoir-exemple')) === 'Revoir l\'exemple' && lien.height >= 44,
    `pendant le calcul : le lien discret « Revoir l'exemple » (${Math.round(lien.height)} px de haut)`);
  await p.click('#revoir-exemple'); await p.waitForSelector('.exemple-guide');
  t.ok(net(await p.textContent('.exemple-guide .enonce')) === enonceExemple && !(await visible('.clavier'))
      && net(await p.textContent('#exemple-passer')) === 'Retour à mon calcul',
    'revu : le même exemple, depuis la première étape, « Retour à mon calcul »');
  await p.keyboard.press('9');
  await p.click('#exemple-passer'); await p.waitForSelector('.clavier');
  t.ok(net(await p.textContent('#reponse')) === '12,5' && await p.evaluate(() => document.activeElement?.id) === 'revoir-exemple',
    `retour : la saisie en cours est intacte (« ${net(await p.textContent('#reponse'))} »), le focus revient sur le lien`);
  await p.click('#revoir-exemple'); await p.waitForSelector('.exemple-guide');
  await suivant(p); await suivant(p);
  t.ok(net(await p.textContent('#exemple-suivant')) === 'Retour à mon calcul', 'revu jusqu\'au bout : « Retour à mon calcul » à la dernière étape');
  await suivant(p); await p.waitForSelector('.clavier');
  t.ok(net(await p.textContent('#reponse')) === '12,5', 'saisie toujours intacte après les trois étapes');

  // Après la réponse : plus de lien, la correction prend la place.
  await p.click('.clavier .valider'); await p.waitForSelector('#suivant');
  t.ok(await p.locator('#revoir-exemple').count() === 0, 'réponse donnée : « Revoir l\'exemple » disparaît, la correction suit');

  // Une seule fois par type : la même série rouverte ne remontre pas l'exemple de ce type.
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes', { state: 'attached' });
  await p.evaluate(id => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); e.stats.calcul.elements[id] = undefined; delete e.stats.calcul.elements[id]; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); }, ex.id);
  await p.reload(); await p.waitForSelector('.modes', { state: 'attached' });
  const premierType = async () => {
    for (let i = 0; i < 40; i++) {
      await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes', { state: 'attached' });
      await p.goto(U + '#/entrainement/calcul?m=S01'); await p.waitForSelector('.exercice', { state: 'attached' });
      // ce type en premier, et un exemple possible dans cette série (le lien « Revoir l'exemple » est là)
      if ((await courant()).id === ex.id && await p.locator('#revoir-exemple').count()) return true;
    }
    return false;
  };
  t.ok(await premierType() && await visible('.clavier') && await p.locator('.exemple-guide').count() === 0,
    `« ${ex.id} » de nouveau en premier, sans réponse enregistrée : l'exemple, déjà vu, ne revient pas tout seul`);

  // Série en cours : son bandeau reste au-dessus de l'exemple automatique, pour la reprendre d'ici. Sauvegarde modifiée
  // depuis l'accueil : rechargé sur l'écran des calculs, le premier calcul tiré pourrait remontrer l'exemple et le noter.
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes', { state: 'attached' });
  await p.evaluate(id => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); delete e.exemples[id]; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); }, ex.id);
  await p.reload(); await p.waitForSelector('#vue > *');
  const bandeau = [await premierType(), await visible('.exemple-guide'), await visible('.bandeau-reprise #reprendre-serie'),
    await p.evaluate(() => !!document.querySelector('.bandeau-reprise + .exemple-guide'))];
  t.ok(bandeau.every(Boolean),
    `série en cours : le bandeau « Reprendre » reste visible au-dessus de l'exemple automatique (${bandeau.join(', ')})`);

  // Quitter pendant l'exemple : l'écran suivant s'affiche normalement.
  await p.goto(U + '#/entrainement'); await p.waitForSelector('.modes', { state: 'attached' });
  t.ok(await p.evaluate(() => !document.getElementById('vue').classList.contains('avec-exemple')) && await visible('#vue > *'),
    'accueil ouvert pendant l\'exemple : l\'accueil s\'affiche, rien n\'y reste caché');

  // Double toucher sur « Étape suivante » : l'étape qui s'ouvre reste à l'écran (le piège n'est pas sauté).
  const { contexte: c4, page: p4 } = await nouvellePage(navigateur, { profil: 'debutant', exemplesVus: false });
  await ouvrirAvecExemple(p4, U, '#/entrainement/calcul?m=S01'); await p4.waitForSelector('.exemple-guide');
  await suivant(p4);
  await p4.dblclick('#exemple-suivant');
  t.ok(await p4.isVisible('.exemple-guide') && (await p4.$$('.exemple-etapes > *')).length === 3, 'double toucher à l\'étape 2 : le piège s\'ouvre et reste à l\'écran');

  // Calcul à choix (couplage, module I02) : les touches A / B du clavier ne répondent pas derrière l'exemple.
  let choix = false;
  for (let i = 0; i < 60 && !choix; i++) {
    await p4.goto(U + '#/entrainement'); await p4.waitForSelector('.modes', { state: 'attached' });
    await p4.goto(U + '#/entrainement/calcul?m=I02'); await p4.waitForSelector('.exercice', { state: 'attached' });
    choix = await p4.evaluate(async () => { const s = (await import('/js/calcul.js')).sessionEnCours(); return s.exercices[s.index].generateur.id === 'couplage'; })
      && await p4.locator('#revoir-exemple').count() === 1;
  }
  if (!(await p4.isVisible('.exemple-guide'))) { await p4.click('#revoir-exemple'); await p4.waitForSelector('.exemple-guide'); }
  await p4.keyboard.press('a'); await p4.keyboard.press('b'); await p4.waitForTimeout(200);
  const e4 = await p4.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  t.ok(choix && !e4.stats?.calcul?.elements?.couplage && await p4.locator('.choix-btn:disabled').count() === 0 && await p4.locator('#correction .explication').count() === 0,
    'calcul à choix (couplage) : A et B au clavier ne répondent pas derrière l\'exemple');
  await c4.close();

  // L'exemple ne donne jamais une réponse de la série : ni un de ses énoncés, ni la réponse d'un calcul de ce type.
  const tirages = await p.evaluate(async () => {
    const C = await import('/js/calcul.js');
    const g = id => C.GENERATEURS.find(x => x.id === id);
    let fautes = 0, sans = 0;
    for (const id of ['courant-corps', 'ohm', 'puissance', 'kilovolts', 'tensions-reseau', 'tensions-industrie', 'couplage']) {
      for (let k = 0; k < 40; k++) {
        const exercices = Array.from({ length: 10 }, () => ({ generateur: g(id), ...g(id).creer() }));
        const e = C.tirerExemple(g(id), exercices);
        if (!e) { sans++; continue; }
        // vérification indépendante du tri de tirerExemple : la réponse attendue, écrite telle quelle (« 400 V ») dans l'énoncé
        // (précédée d'une espace : « 0,2 A » n'écrit pas « 2 A » ; milliers recollés : « 1 500 W » n'écrit pas « 500 W »)
        const ecrite = x => `${x.reponse.toLocaleString('fr-FR', { maximumFractionDigits: 3, useGrouping: false })} ${x.unite}`;
        const plat = t => ` ${t}`.replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, '$1').replace(/[\u00a0\u202f]/g, ' ');   // « 1 500 W » → « 1500 W »
        if (exercices.some(x => x.enonce === e.enonce || (!x.choix && (C.estJuste(e.reponse, x.reponse, x.tolerance) || plat(e.enonce).includes(` ${ecrite(x)}`))))) fautes++;
      }
    }
    const reseau = C.tirerExemple(g('tensions-reseau'), Array.from({ length: 10 }, () => ({ generateur: g('tensions-reseau'), ...g('tensions-reseau').creer() })));
    const valeurs = [C.valeursEn('Bus de 2 200 µF à 540 V, 0,2 A, réseau 230/400 V, 4,7 kΩ', 'V'), C.valeursEn('400 V et 0,2 A', 'mA'), C.valeursEn((2200).toLocaleString('fr-FR') + '\u00a0µF', 'µF'), C.valeursEn(`radiateur de ${(2000).toLocaleString('fr-FR')} W`, 'W')];
    return { fautes, sans, reseau, valeurs: JSON.stringify(valeurs) };
  });
  t.ok(tirages.valeurs === '[[540,230,400],[],[2200],[2000]]', `valeurs écrites dans une unité : « 540 V », « 230/400 V » (pas « kΩ » ni « mA » pris pour des volts), milliers à l'espace fine insécable de l'app (« 2 200 µF », « 2 000 W ») (${tirages.valeurs})`);
  t.ok(tirages.fautes === 0 && tirages.reseau === null,
    `10 calculs du même type : l'exemple n'en reprend jamais l'énoncé ni la réponse, pas même écrite dans son énoncé (${tirages.fautes} faute), et n'existe pas quand le type a trop peu de valeurs (tensions-reseau ; ${tirages.sans} séries sans exemple sur 280, calcul à choix compris)`);

  // « Je connais déjà, passer » : l'exercice tout de suite, et l'exemple compte comme vu.
  const { contexte: c2, page: p2 } = await nouvellePage(navigateur, { profil: 'formation', exemplesVus: false });
  await ouvrirAvecExemple(p2, U, '#/entrainement/calcul?n=1'); await p2.waitForSelector('.exemple-guide');
  const id2 = await p2.evaluate(async () => { const s = (await import('/js/calcul.js')).sessionEnCours(); return s.exercices[s.index].generateur.id; });
  await p2.click('#exemple-passer'); await p2.waitForSelector('.clavier');
  const e2 = await p2.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  t.ok(await p2.locator('.exemple-guide').count() === 0 && e2.exemples?.[id2] > 0, `« Je connais déjà, passer » : l'exercice tout de suite, exemple de « ${id2} » compté comme vu`);
  await c2.close();

  // Un type déjà pratiqué (réponse enregistrée avant cette version) : pas d'exemple automatique, le lien reste.
  const { contexte: c3, page: p3 } = await nouvellePage(navigateur, { profil: null });
  await c3.addInitScript(ids => {
    if (sessionStorage.getItem('fait')) return;
    sessionStorage.setItem('fait', '1');
    const elements = Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1 }]));
    localStorage.setItem('elec-learning:v1', JSON.stringify({ version: 1, profil: 'formation', stats: { calcul: { elements } } }));
  }, IDS_CALCUL);
  for (let i = 0; i < 30; i++) {   // un premier calcul qui a un exemple dans sa série (tensions-reseau n'en a jamais)
    await p3.goto(U + '#/entrainement'); await p3.waitForSelector('.modes', { state: 'attached' });
    await p3.goto(U + '#/entrainement/calcul?n=1'); await p3.waitForSelector('.exercice', { state: 'attached' });
    if (await p3.locator('#revoir-exemple').count()) break;
  }
  await p3.waitForTimeout(300);
  t.ok(await p3.isVisible('.clavier') && await p3.locator('.exemple-guide').count() === 0 && await p3.isVisible('#revoir-exemple'),
    'type déjà pratiqué avant cette version : l\'exercice directement, « Revoir l\'exemple » à portée');
  await c3.close();

  // « Reprendre » une série : l'exemple se tire de nouveau, contre les calculs de CETTE série. Tirages imposés (le type ne
  // rend que ces valeurs, dans cet ordre), pour que l'exemple tiré avant la reprise soit justement un calcul de la série.
  const { contexte: c5, page: p5 } = await nouvellePage(navigateur, { profil: 'formation' });
  await p5.goto(U + '#/entrainement'); await p5.waitForSelector('.modes', { state: 'attached' });
  await p5.evaluate(async id => {
    const g = (await import('/js/calcul.js')).GENERATEURS.find(x => x.id === id), modele = g.creer();
    const calcul = n => ({ ...modele, choix: undefined, enonce: `Calcul imposé ${n}`, reponse: 1000 * n, solution: `Solution imposée ${n}` });
    const suite = [1, 2, 2, 3];   // séance neuve, son exemple ; puis, après la reprise, deux essais d'exemple
    window.__tirages = 0;
    g.creer = () => calcul(suite[Math.min(window.__tirages++, suite.length - 1)]);
    (await import('/js/xp.js')).noterReponse('calcul', id, false);
    (await import('/js/reprise.js')).enregistrer('calcul', { cle: 'calcul?revision=1', href: '#/entrainement/calcul?revision=1&reprendre=1', libelle: 'Révision · calculs', total: 2,
      exercices: [{ gid: id, ...calcul(9) }, { gid: id, ...calcul(2) }], resultats: [true], score: 1, xp: 0, rappelsReussis: 0, rappels: [] });
    location.hash = '#/entrainement/calcul?revision=1';
  }, 'ohm');
  await p5.waitForSelector('#reprendre-serie');
  const avantReprise = await p5.textContent('.enonce');
  await p5.click('#reprendre-serie'); await p5.waitForFunction(() => document.querySelector('.enonce')?.textContent.includes('imposé 2'));
  await p5.click('#revoir-exemple'); await suivant(p5);
  const exempleRepris = net(await p5.textContent('.exemple-guide'));
  t.ok(net(avantReprise) === 'Calcul imposé 1' && exempleRepris.includes('Solution imposée 3') && !exempleRepris.includes('imposée 2'),
    'série reprise : l\'exemple tiré pour la séance neuve est oublié, celui de la série reprise ne donne jamais un de ses calculs');
  await c5.close();

  t.ok(p.erreurs.length === 0, 'exemple guidé : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
