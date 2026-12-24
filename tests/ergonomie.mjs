// L. Ergonomie de terrain (iPhone 13, 390 × 844) : banc sous le pouce, guide « Première intervention », aides du multimètre, aucun texte sous 12 px,
// thème qui suit le téléphone.

import { nouvellePage, attendreAnimations } from './outils.mjs';

const H = 844;
const NAV = 76;  // barre d'onglets

export default async function ({ t, url: U, navigateur }) {
  t.section('L. Ergonomie de terrain : banc sous le pouce, lisibilité, thème');
  const { contexte, page: p } = await nouvellePage(navigateur);
  const boite = async sel => { await attendreAnimations(p); return p.locator(sel).first().boundingBox(); };
  const dansLePouce = b => b && b.y >= H * 0.45 && b.y + b.height <= H - NAV;

  // ---------- Banc : console fixée sous le pouce, sans défilement ----------
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?panne=cable-pupitre'); await p.waitForSelector('.poignee-console');
  const barre = await boite('.console-banc');
  t.ok(barre.y + barre.height <= H - NAV && barre.height <= 170, `à l'arrivée : appareil de mesure replié en barre (${Math.round(barre.height)} px), visible sans défiler`);
  await p.click('.poignee-console');
  const cibles = { Mesurer: '#mesurer', 'V~': '[data-fonction="hz"]', LoZ: '[data-fonction="loz"]', 'Ω': '[data-fonction="ohm"]', 'pointe rouge': '#rouge', 'pointe COM': '#noir', afficheur: '.console-banc .nixie' };
  const positions = {};
  for (const [nom, sel] of Object.entries(cibles)) positions[nom] = await boite(sel);
  t.ok(Object.values(positions).every(b => b && b.y >= 0 && b.y + b.height <= H - NAV),
    'appareil déplié, sans défiler : fonctions, pointes, afficheur et « Mesurer » tous à l\'écran');
  const haut = Math.min(...Object.values(positions).map(b => b.y));
  t.ok(dansLePouce(positions.Mesurer) && haut >= H * 0.4,
    `« Mesurer » dans la moitié basse (${Math.round(positions.Mesurer.y)} px) ; toutes les commandes dans les 60 % bas de l'écran (la plus haute à ${Math.round(haut)} px)`);
  const basses = Object.entries(positions).filter(([, b]) => b.height < 44).map(([n, b]) => `${n} ${b.height.toFixed(1)} px`);
  t.ok(!basses.length, 'commandes de la console : toutes ≥ 44 px de haut' + (basses.length ? ' — ' + basses.join(', ') : ''));
  await p.evaluate(() => scrollTo(0, document.body.scrollHeight));
  t.ok(dansLePouce(await boite('#mesurer')), 'console toujours au même endroit après défilement du contenu');

  // ---------- Bon d'intervention repliable ----------
  t.ok(await p.evaluate(() => document.querySelector('.bon-details').open) && await p.isVisible('.signale-court'), 'à l\'arrivée : bon d\'intervention ouvert, symptôme signalé visible');
  await p.selectOption('#rouge', 'x3'); await p.click('#mesurer');
  t.ok(!(await p.evaluate(() => document.querySelector('.bon-details').open)) && await p.isVisible('.signale-court'), 'dès la première mesure : bon replié, le symptôme reste affiché en une ligne');

  // ---------- Aides du multimètre : légende sous chaque fonction, aide de la fonction choisie ----------
  const legendes = await p.$$eval('.fonctions .fonction-legende', l => l.map(e => e.textContent));
  t.ok(legendes.join() === 'Tension ?,Anti-fantôme,Hors tension', `sous le sélecteur : une légende par fonction (${legendes.join(' · ')})`);
  t.ok((await p.textContent('#aide-fonction')).includes('fantôme') && (await p.getAttribute('[data-fonction="loz"]', 'aria-describedby')) === 'aide-fonction',
    'aide de la fonction choisie, reliée aux boutons (aria-describedby)');
  await p.click('[data-fonction="ohm"]');
  t.ok(await p.evaluate(() => document.querySelector('#aide-fonction').classList.contains('alerte')) && /non consigné/i.test(await p.textContent('#aide-fonction')),
    'Ω choisi sans consigner : l\'aide passe en alerte avant même la mesure');
  await p.click('[data-fonction="hz"]');

  // ---------- Volets en accordéon : un seul ouvert à la fois ----------
  await p.click('.poignee-console');   // appareil replié : le contenu reprend la place
  await p.click('.bon-details summary'); await p.click('.schema-details summary');
  t.ok(await p.evaluate(() => document.querySelector('.schema-details').open && !document.querySelector('.bon-details').open),
    'schéma de l\'armoire ouvert : le bon d\'intervention se replie (un seul volet ouvert)');
  await p.click('.poignee-console');

  // ---------- L'appareil garde l'état choisi d'une intervention à l'autre ----------
  await p.goto(U + '#/entrainement'); await p.goto(U + '#/entrainement/banc?panne=fu1-fondu'); await p.waitForSelector('.poignee-console');
  t.ok(await p.isVisible('#mesurer'), 'appareil laissé ouvert : il revient ouvert à l\'intervention suivante, « Mesurer » à portée de pouce');

  // ---------- Tutoriel « Première intervention » ----------
  {
    const { contexte: c, page: q } = await nouvellePage(navigateur);
    const carte = async () => (await q.textContent('.tuto-carte')).replace(/\s+/g, ' ');
    const cible = sel => q.locator(`${sel}.tuto-cible`).count();
    await q.goto(U + '#/entrainement'); await q.click('.tabbar a[data-onglet="banc"]'); await q.waitForSelector('.tuto-carte');
    t.ok((await carte()).includes('Étape 1/4 · Lis le symptôme') && await cible('.bloc-symptome') === 1 && await q.isVisible('.bon-details[open]'),
      'premier accès au banc : le guide « Première intervention » démarre seul, étape 1 = le symptôme du bon, mis en surbrillance');
    await attendreAnimations(q);
    const symptome = await q.locator('.bloc-symptome').boundingBox(), fiche = await q.locator('.tuto-carte').boundingBox();
    t.ok(symptome.y < fiche.y && symptome.y >= 0, 'étape 1 : le bon d\'intervention est à l\'écran, au-dessus de la fiche du guide');
    await q.click('#tuto-suivant');
    t.ok((await carte()).includes('Étape 2/4 · Pose les pointes') && await cible('.pointe.rouge') === 1 && await q.isVisible('#mesurer'),
      'étape 2 : l\'appareil s\'ouvre, la pointe rouge est mise en surbrillance');
    await q.click('#tuto-schema'); await q.waitForSelector('.bulle-schema[open]');
    t.ok(await q.evaluate(() => new Promise(r => { const i = document.querySelector('.bulle-schema img'); i.complete ? r(i.naturalWidth > 0) : (i.onload = () => r(i.naturalWidth > 0), i.onerror = () => r(false)); })) && await q.isVisible('.bulle-schema [data-fermer]'),
      'étape 2 : « Voir le schéma de l\'armoire » ouvre le schéma en grand, sans quitter l\'appareil');
    await q.click('.bulle-schema [data-fermer]');
    await q.selectOption('#rouge', 'x1');
    t.ok(await cible('#mesurer') === 1, 'pointe posée : la surbrillance passe sur « Mesurer »');
    await attendreAnimations(q);
    const m = await q.locator('#mesurer').boundingBox();
    t.ok(m.y >= H * 0.45 && m.y + m.height <= H - NAV, `pendant le guide, « Mesurer » reste sous le pouce (${Math.round(m.y)} px)`);
    await q.click('#mesurer');
    t.ok((await carte()).includes('Suis le courant') && (await q.textContent('#lecture')).trim() === '229', 'X1 : 1 → 0 V : 229 V, le guide fait suivre le courant jusqu\'au pupitre');
    await q.selectOption('#rouge', 's11'); await q.click('#mesurer');
    t.ok((await carte()).includes('Étape 3/4 · V~ ou LoZ') && await cible('[data-fonction="loz"]') === 1 && (await q.textContent('.note-mesure')).includes('hésite'),
      'étape 3 : 91 V qui hésitent au pupitre, le guide désigne V~ LoZ');
    await q.click('[data-fonction="loz"]'); await q.click('#mesurer');
    t.ok((await carte()).includes('Où est le défaut') && await q.locator('.tuto-choix [data-prediction]').count() === 3 && !(await q.isVisible('#mesurer')),
      'étape 4 : avant d\'agir, « Où est le défaut ? » en 3 choix (l\'appareil se replie pour lui laisser la place)');
    await q.click('[data-prediction="0"]');
    t.ok((await carte()).includes('Où est le défaut') && (await q.textContent('.tuto-carte .tuto-remarque')).includes('230'), 'mauvaise prédiction : explication en clair, la question reste posée');
    await q.click('[data-prediction="1"]');
    const lecture = () => q.evaluate(async () => (await import('/js/banc.js')).interventionEnCours().mesure.lecture?.valeur);
    t.ok((await carte()).includes('Étape 4/4 · Trouve et valide') && await lecture() === '0' && await cible('[data-action="consigner"]') === 1,
      'bonne prédiction (le câble) : 0 V en LoZ confirmé, le guide ouvre Actions et désigne « Consigner »');
    await q.click('[data-action="consigner"]');
    t.ok(await cible('[data-fonction="ohm"]') === 1, 'consigné : le guide revient au multimètre et désigne Ω');
    await q.click('[data-fonction="ohm"]'); await q.selectOption('#rouge', 'x1'); await q.selectOption('#noir', 's11'); await q.click('#mesurer');
    t.ok(await lecture() === 'OL' && await cible('[data-action="remplacer"]') === 1 && (await q.inputValue('#piece')) === 'cable',
      'OL à l\'ohmmètre : diagnostic confirmé, « Remplacer » désigné avec le câble déjà choisi');
    await q.click('[data-action="remplacer"]');
    t.ok(await q.locator('.confiance').count() === 0, 'guide du banc : jamais de question de confiance');
    await q.click('[data-action="consigner"]');
    t.ok((await carte()).includes('Valide par un essai') && await cible('[data-action="essai"]') === 1, 'pièce changée, départ rendu : dernier geste, l\'essai');
    await q.click('[data-action="essai"]'); await q.waitForSelector('.bilan-tuto');
    const fin = (await q.textContent('main')).replace(/\s+/g, ' ');
    const e = await q.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    t.ok(fin.includes('Diagnostic validé') && fin.includes('Les 4 réflexes') && await q.isVisible('text=Ma première vraie panne'),
      'fin du guide : « Diagnostic validé », les 4 réflexes, puis « Ma première vraie panne »');
    t.ok(e.preferences.tutoBanc === true && !e.stats?.banc && !(e.xp > 0), 'guide mémorisé comme fait ; la démonstration ne compte ni en statistiques ni en XP');
    await q.goto(U + '#/entrainement'); await q.goto(U + '#/entrainement/banc'); await q.waitForSelector('.poignee-console');
    t.ok(!(await q.$('.tuto-carte')) && await q.isVisible('.btn-guide'), 'retour au banc : une vraie panne, le guide ne s\'impose plus ; bouton « ? Guide du banc » toujours là');
    await attendreAnimations(q);
    const g = await q.locator('.btn-guide').boundingBox();
    t.ok(g.height >= 44, `bouton « ? Guide du banc » : ${Math.round(g.height)} px de haut`);
    await q.click('.btn-guide'); await q.waitForSelector('.tuto-carte');
    t.ok((await carte()).includes('Étape 1/4'), '« ? Guide du banc » relance le guide depuis l\'étape 1');
    await q.click('#tuto-quitter'); await q.waitForSelector('.choix-circuit');
    t.ok(!(await q.$('.tuto-carte')) && q.url().includes('circuit=depart-moteur'), '« Quitter le guide » : retour à une intervention normale');
    t.ok(q.erreurs.length === 0, 'guide du banc : aucune erreur dans la console' + (q.erreurs.length ? ' — ' + q.erreurs.join(' | ') : ''));
    await c.close();
  }
  {
    const { contexte: c, page: q } = await nouvellePage(navigateur);
    await q.addInitScript(() => { const e = JSON.parse(localStorage.getItem('elec-learning:v1')); e.preferences = { visiteBanc: true }; localStorage.setItem('elec-learning:v1', JSON.stringify(e)); });
    await q.goto(U + '#/entrainement/banc'); await q.waitForSelector('.poignee-console');
    t.ok(!(await q.$('.tuto-carte')), 'ancienne visite déjà faite : le guide ne s\'impose pas (il reste au bouton « ? Guide du banc »)');
    await c.close();
  }

  // ---------- « ? Guide du banc » réellement touchable dans tous les états ----------
  {
    const { contexte: c, page: q } = await nouvellePage(navigateur);
    q.on('dialog', d => d.accept());
    // Un lanceur du guide ([data-guide]) est touchable s'il est à l'écran et que rien ne le recouvre au point touché.
    // S'il n'y en a aucun à l'écran, on accepte de défiler jusqu'à l'un d'eux (rapports longs), toujours sans recouvrement.
    const touchable = async () => (await attendreAnimations(q), q.evaluate(() => {
      const libre = el => { const r = el.getBoundingClientRect(); if (!r.width || r.top < 0 || r.bottom > innerHeight) return false;
        const x = r.left + r.width / 2, y = r.top + r.height / 2; return !!document.elementFromPoint(x, y)?.closest('[data-guide]') && document.elementFromPoint(x, y).closest('[data-guide]') === el; };
      const tous = [...document.querySelectorAll('[data-guide]')].filter(el => el.getClientRects().length);
      let ok = tous.find(libre);
      if (!ok) for (const el of tous) { el.scrollIntoView({ block: 'center' }); if (libre(el)) { ok = el; break; } }
      return ok ? `${ok.className || ok.textContent.trim()} (${Math.round(ok.getBoundingClientRect().height)} px)` : null;
    }));
    const etats = [];
    const noter = async nom => { etats.push([nom, await touchable()]); };
    await q.goto(U + '#/entrainement'); await q.goto(U + '#/entrainement/banc?circuit=eclairage'); await q.waitForSelector('.tuto-carte');
    t.ok(true, 'nouvel utilisateur arrivé par « Banc · éclairage » : le guide démarre aussi (déclenchement quel que soit le point d\'entrée)');
    await noter('guide, étape 1');
    await q.click('#tuto-suivant'); await noter('guide, étape 2 (appareil déplié)');
    await q.selectOption('#rouge', 'x1'); await q.click('#mesurer'); await q.selectOption('#rouge', 's11'); await q.click('#mesurer'); await noter('guide, étape 3');
    await q.click('[data-fonction="loz"]'); await q.click('#mesurer'); await noter('guide, étape 4 (question)');
    await q.click('[data-prediction="1"]'); await noter('guide, étape 4 (consigner, onglet Actions)');
    await q.click('[data-action="consigner"]'); await q.click('[data-fonction="ohm"]'); await q.selectOption('#rouge', 'x1'); await q.selectOption('#noir', 's11'); await q.click('#mesurer');
    await q.click('[data-action="remplacer"]'); await q.click('[data-action="consigner"]'); await q.click('[data-action="essai"]'); await q.waitForSelector('.bilan-tuto');
    await noter('fin du guide');
    const suite = await q.getAttribute('a.btn.principal:has-text("Ma première vraie panne")', 'href');
    t.ok(suite.includes('circuit=eclairage'), `« Ma première vraie panne » ramène au circuit choisi (${suite})`);
    await q.click('a.btn.principal:has-text("Ma première vraie panne")'); await q.waitForSelector('.tableau-bord');
    if (await q.isVisible('#mesurer')) await q.click('.poignee-console');
    await noter('vraie panne, appareil replié');
    await q.click('.poignee-console'); await noter('vraie panne, appareil déplié');
    await q.click('#mesurer'); await noter('vraie panne, après une mesure');
    await q.click('[data-onglet-banc="actions"]'); await q.click('[data-action="consigner"]'); await noter('vraie panne, consignée, onglet Actions');
    await q.click('[data-onglet-banc="pince"]'); await noter('vraie panne, onglet Pince');
    await q.goto(U + '#/entrainement/banc?libre=1'); await q.waitForSelector('.poignee-console'); await noter('banc libre');
    await q.goto(U + '#/entrainement/banc?circuit=etoile-triangle'); await q.waitForSelector('.tableau-bord');
    if (!(await q.isVisible('#mesurer'))) await q.click('.poignee-console');
    await q.click('[data-onglet-banc="actions"]'); await q.click('[data-action="abandonner"]'); await q.waitForSelector('.bilan');
    await noter('rapport d\'intervention');
    const rates = etats.filter(([, ok]) => !ok).map(([n]) => n);
    t.ok(!rates.length, `« ? Guide du banc » touchable, sans rien qui le recouvre, dans les ${etats.length} états : ${etats.map(([n]) => n).join(' · ')}` + (rates.length ? ' — RECOUVERT : ' + rates.join(', ') : ''));
    // Toucher le « ? » de la barre, appareil déplié, en pleine intervention : le guide repart de l'étape 1.
    await q.goto(U + '#/entrainement/banc?circuit=depart-moteur'); await q.waitForSelector('.tableau-bord');
    if (!(await q.isVisible('#mesurer'))) await q.click('.poignee-console');
    await attendreAnimations(q);
    const b = await q.locator('.poignee-ligne .guide-console').boundingBox();
    t.ok(b.width >= 44 && b.height >= 44, `« ? » de la barre de l'appareil : ${Math.round(b.width)} × ${Math.round(b.height)} px`);
    await q.click('.poignee-ligne .guide-console'); await q.waitForSelector('.tuto-carte');
    t.ok((await q.textContent('.tuto-etape')).includes('Étape 1/4'), '« ? » de la barre, appareil déplié en pleine intervention : le guide repart de l\'étape 1');
    t.ok(q.erreurs.length === 0, 'guide toujours à portée : aucune erreur dans la console' + (q.erreurs.length ? ' — ' + q.erreurs.join(' | ') : ''));
    await c.close();
  }
  for (const [entree, attendu] of [['#/entrainement/banc?panne=fu1-fondu', false], ['#/entrainement/banc?libre=1', false], ['#/entrainement/banc?circuit=depart-moteur', true]]) {
    const { contexte: c, page: q } = await nouvellePage(navigateur);
    await q.goto(U + '#/entrainement'); await q.goto(U + entree); await q.waitForSelector('.poignee-console');
    t.ok(!!(await q.$('.tuto-carte')) === attendu, `nouvel utilisateur, entrée ${entree.split('#')[1]} : guide ${attendu ? 'lancé' : 'non imposé (lien direct ou banc libre)'}`);
    await c.close();
  }

  // ---------- Aucun texte sous 12 px, sur 12 écrans (HTML et graduations du cadran) ----------
  const ecrans = ['#/entrainement', '#/entrainement/reco', '#/entrainement/reco?n=2', '#/entrainement/calcul?n=2', '#/entrainement/panne',
    '#/entrainement/panne?c=moteur-grogne', '#/entrainement/banc?panne=fu1-fondu', '#/profil', '#/entrainement/positionnement',
    '#/entrainement/calcul?d=hta', '#/entrainement/panne?d=securite', '#/entrainement/reco?n=3&d=hta', '#/entrainement/memos?m=slt', '#/entrainement/memos?m=chute-tension'];
  const trop = new Map();
  for (const h of ecrans) {
    await p.goto(U + '#/x'); await p.goto(U + h); await p.waitForTimeout(350); await attendreAnimations(p);
    const petits = await p.evaluate(() => {
      const r = [];
      for (const e of document.querySelectorAll('body *')) {
        if (![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
        const st = getComputedStyle(e);
        if (st.display === 'none' || st.visibility === 'hidden' || !e.getClientRects().length) continue;
        let taille = parseFloat(st.fontSize);
        const svg = e.closest('svg');
        if (svg) { const vb = svg.viewBox.baseVal; if (vb?.width) taille *= svg.getBoundingClientRect().width / vb.width; }
        if (taille < 11.95) r.push(`${e.textContent.trim().slice(0, 24)} (${taille.toFixed(1)} px)`);
      }
      return r;
    });
    petits.forEach(x => trop.set(x, h));
  }
  t.ok(trop.size === 0, `aucun texte sous 12 px sur ${ecrans.length} écrans (fiches mémo comprises)` + (trop.size ? ' — ' + [...trop].slice(0, 6).map(([x, h]) => `${x} ${h}`).join(' | ') : ''));

  // ---------- Thème : « Auto » suit le téléphone ; le choix manuel reste prioritaire ----------
  for (const [schema, attendu] of [['light', 'porcelaine'], ['dark', undefined]]) {
    const { contexte: c, page: q } = await nouvellePage(navigateur, { colorScheme: schema });
    await q.goto(U); await q.waitForSelector('.carte-rang');
    const theme = await q.evaluate(() => document.documentElement.dataset.theme);
    t.ok(theme === attendu, `nouveau téléphone en mode ${schema === 'light' ? 'clair' : 'sombre'} : thème ${attendu ? 'clair' : 'sombre'} appliqué automatiquement`);
    if (schema === 'light') {
      await q.emulateMedia({ colorScheme: 'dark' }); await q.waitForTimeout(100);
      t.ok(await q.evaluate(() => !document.documentElement.dataset.theme), 'le téléphone passe en sombre : l\'app suit en direct');
      await q.goto(U + '#/profil'); await q.waitForSelector('.selecteur-theme');
      await q.click('.selecteur-theme [data-theme="porcelaine"]'); await q.emulateMedia({ colorScheme: 'dark' }); await q.waitForTimeout(100);
      t.ok(await q.evaluate(() => document.documentElement.dataset.theme === 'porcelaine') && (await q.getAttribute('.selecteur-theme [data-theme="porcelaine"]', 'aria-pressed')) === 'true',
        'choix manuel « Clair » dans le Carnet : prioritaire sur le réglage du téléphone');
    }
    await c.close();
  }
  // ---------- Accessibilité : annonce du verdict, focus, touches A-D, petit écran ----------
  {
    const { chargerPlaywright } = await import('./outils.mjs');
    const { devices } = chargerPlaywright();
    const { contexte: c2, page: q } = await nouvellePage(navigateur);
    await q.goto(U + '#/entrainement/reco?n=1'); await q.waitForSelector('.choix-btn:not([disabled])');
    t.ok(!(await q.getAttribute('#vue', 'aria-live')) && await q.locator('#annonce[aria-live="polite"]').count() === 1,
      'lecteur d\'écran : l\'écran entier n\'est plus relu à chaque réponse ; une zone d\'annonce dédiée');
    await q.keyboard.press('b'); await q.waitForSelector('.explication .verdict');
    await q.waitForTimeout(150);
    const apres = await q.evaluate(() => ({ choisi: [...document.querySelectorAll('.choix-btn')].findIndex(b => b.classList.contains('juste') || b.classList.contains('faux')), focus: document.activeElement.classList.contains('verdict'), annonce: document.getElementById('annonce').textContent }));
    t.ok(apres.focus && /^(Bien vu|Pas encore|Erreur de sécurité)/.test(apres.annonce), `après une réponse : focus sur le verdict, annonce « ${apres.annonce.slice(0, 60)} »`);
    t.ok(apres.choisi >= 0, 'touche B : le deuxième choix est joué au clavier');
    await c2.close();

    const { contexte: c3, page: s } = await nouvellePage(navigateur, { ...devices['iPhone SE'] });
    await s.goto(U + '#/entrainement/banc'); await s.waitForSelector('.console-banc');
    const fixes = await s.evaluate(() => ({ onglets: getComputedStyle(document.querySelector('.tabbar')).display, part: (document.querySelector('.topbar').offsetHeight + document.querySelector('.console-banc').offsetHeight) / innerHeight }));
    t.ok(fixes.onglets === 'none' && fixes.part < 0.62, `iPhone SE, banc : barre d'onglets masquée, éléments fixes ${Math.round(fixes.part * 100)} % de l'écran (72 % avant)`);
    // L'accroche a quitté l'accueil (maquette du porteur, 2026-12-16) : elle reste dans le Carnet, « À propos ».
    await s.goto(U + '#/entrainement'); await s.waitForSelector('.prochaine');
    const accueilSansPromesse = !/éprouvé/.test(await s.textContent('body'));
    await s.goto(U + '#/profil'); await s.waitForSelector('.a-propos');
    const accroche = await s.textContent('.a-propos p:nth-of-type(2)');
    t.ok(/bâtiment et de l'industrie/.test(accroche) && accueilSansPromesse && !/éprouvé/.test(await s.textContent('body')), `accroche : « ${accroche.trim()} » (plus de promesse « éprouvé », ni à l'accueil ni dans le Carnet)`);
    await c3.close();
  }

  t.ok(p.erreurs.length === 0, 'ergonomie : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();

  // Accueil d'un élève qui a commencé tous les modules : les titres longs (« Mesure d'isolement et vérifications
  // d'installation ») ne doivent pas élargir la page. Constaté en production le 5/12 : page de 451 px sur un écran de
  // 390, carte « Ta prochaine séance » coupée, bouton « Recharger » de la mise à jour masqué. La largeur de référence est
  // celle de l'écran (clientWidth) : sur mobile, innerWidth s'élargit avec le débordement et ne le voit donc pas.
  const { MODULES } = await import('../js/modules-donnees.js');
  for (const profil of ['debutant', 'formation']) {
    const { contexte: c4, page: q } = await nouvellePage(navigateur, { profil });
    await q.addInitScript(ids => {
      if (sessionStorage.getItem('debord-prepare')) return;
      sessionStorage.setItem('debord-prepare', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.stats = { reco: { sessions: 1, meilleurScore: 5, derniereSession: 1, elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1 }])) } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    }, MODULES.filter(m => m.reco.length).map(m => m.reco[0]));
    await q.goto(U + '#/entrainement');
    // Débutant (D5 bis) : la révision du jour en tête, la séance et les modules en cours sous « Tout voir » ; on l'ouvre
    // pour mesurer aussi tout ce qui y est replié.
    if (profil === 'debutant') await q.click('#vue .tout-voir summary');
    await q.waitForSelector('.prochaine'); await q.waitForTimeout(300); await attendreAnimations(q);
    const mesure = await q.evaluate(() => {
      const largeur = document.documentElement.clientWidth;
      const debordent = [...document.querySelectorAll('#vue *')].filter(n => n.getBoundingClientRect().right > largeur + 0.5)
        .map(n => `${n.tagName.toLowerCase()}.${String(n.className).split(' ')[0]}`);
      // « Ton parcours » (maquette du porteur, 2026-12-16) remplace la liste des modules en cours : les modules commencés y
      // sont des nœuds du circuit, et le titre le plus long est celui de la carte vedette.
      const titres = [...document.querySelectorAll('.progression-accueil .parcours-noeud.statut-en-cours, .prochaine-titre')];
      return { largeur, page: document.documentElement.scrollWidth, debordent: [...new Set(debordent)].slice(0, 6),
        modules: document.querySelectorAll('.progression-accueil .parcours-noeud.statut-en-cours').length, coupes: titres.filter(x => x.scrollWidth > x.clientWidth).length };
    });
    t.ok(mesure.page <= mesure.largeur && mesure.debordent.length === 0 && mesure.modules > 0,
      `accueil (${profil}), ${mesure.modules} modules en cours : page de ${mesure.page} px pour un écran de ${mesure.largeur} px, aucun élément au-delà du bord droit${mesure.coupes ? ` (${mesure.coupes} titre(s) longs abrégés par « … »)` : ''}${mesure.debordent.length ? ` — débordent : ${mesure.debordent.join(', ')}` : ''}`);
    t.ok(q.erreurs.length === 0, `accueil (${profil}) : aucune erreur${q.erreurs.length ? ` — ${q.erreurs.join(' | ')}` : ''}`);
    await c4.close();
  }
}
