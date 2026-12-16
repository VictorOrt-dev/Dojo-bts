// Navigateur iPhone 13. Charte « Étincelle », étape 2 : composants et page interne « Charte » (#/charte).
// P1 : la page affiche les deux thèmes, hors de la navigation, sans erreur ; l'app entière est sous la charte (étape 3).
// P2 : les jetons rendus dans chaque bloc sont ceux de son thème, quel que soit le thème du téléphone.
// P3 : contraste mesuré sur le rendu : chaque texte de la page atteint 4,5:1 sur son fond réel (3:1 pour un grand texte),
//      et aucun texte n'est sous 12 px.
// P4 : composants : boutons tactiles (≥ 48 px, bord inférieur 3 px, s'enfoncent de 2 px au toucher), vrais <button>,
//      réponses aux 5 états (icône et mot, jamais la couleur seule), barre « circuit », feuille de correction (danger
//      annoncé d'abord, « Refaire »), pastilles, carte d'accueil, polices de la charte, aucun emoji.

import { nouvellePage, attendreAnimations } from './outils.mjs';

const CLAIR = { '--fond': '#F7F7F4', '--surface': '#FFFFFF', '--texte': '#14171F', '--danger': '#C42B2B', '--bouton': '#14171F', '--etincelle-fond': '#FFF1D6' };
const SOMBRE = { '--fond': '#0E0F13', '--surface': '#191B21', '--texte': '#F4F4F2', '--danger': '#FF6B61', '--bouton': '#FFB020', '--etincelle-fond': 'rgba(255, 176, 32, 0.14)' };

// Contraste et fonds réels, calculés dans la page : couleur du texte contre le premier fond opaque des ancêtres, les fonds
// translucides composés au passage (formule de luminance relative du WCAG 2.2).
export function mesurerTextes(racines = '.charte-theme') {
  const rgba = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r, g, b, a }; };
  const sur = (h, b) => ({ r: h.r * h.a + b.r * (1 - h.a), g: h.g * h.a + b.g * (1 - h.a), b: h.b * h.a + b.b * (1 - h.a), a: 1 });
  const lin = c => { const s = c / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
  const lum = c => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b);
  const fondDe = el => {
    const couches = [];
    for (let n = el; n; n = n.parentElement) {
      const f = rgba(getComputedStyle(n).backgroundColor);
      if (f && f.a > 0) { couches.push(f); if (f.a >= 1) break; }
    }
    return couches.reverse().reduce((dessous, c) => sur(c, dessous), { r: 255, g: 255, b: 255, a: 1 });
  };
  const resultats = [];
  for (const theme of document.querySelectorAll(racines)) {
    const marcheur = document.createTreeWalker(theme, NodeFilter.SHOW_TEXT, { acceptNode: n => n.textContent.trim() ? 1 : 2 });
    for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) {
      const el = n.parentElement;
      const st = getComputedStyle(el);
      if (st.visibility === 'hidden' || st.display === 'none') continue;
      const coul = sur(rgba(st.color), fondDe(el));
      const fond = fondDe(el);
      const [a, b] = [lum(coul), lum(fond)].sort((x, y) => y - x);
      const taille = parseFloat(st.fontSize);
      const grand = taille >= 24 || (taille >= 18.66 && Number(st.fontWeight) >= 700);
      resultats.push({ theme: theme.dataset.theme ?? theme.id, texte: n.textContent.trim().slice(0, 40), ratio: (a + 0.05) / (b + 0.05), seuil: grand ? 3 : 4.5, taille });
    }
  }
  return resultats;
}

export default async function ({ t, url: U, navigateur }) {
  for (const schema of ['dark', 'light']) {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: schema });
    await p.goto(U + '#/charte');
    await p.waitForSelector('.charte-theme');
    await p.evaluate(() => document.fonts.ready);
    await attendreAnimations(p);
    const nom = schema === 'dark' ? 'téléphone en sombre' : 'téléphone en clair';

    t.section(`P1-P2 · Page « Charte », ${nom}`);
    const blocs = await p.$$eval('.charte-theme', els => els.map(e => e.dataset.theme));
    t.ok(blocs.join() === 'porcelaine,bakelite' && (await p.textContent('#titre')) === 'Charte',
      `${nom} : #/charte affiche le thème clair puis le thème sombre, titre « Charte »`);
    t.ok(!(await p.$('.tabbar a[href*="charte"]')) && !(await p.$('a[href="#/charte"]:not(.charte-theme a)')),
      `${nom} : la page n'est pas dans la navigation (aucun lien vers #/charte hors de la page)`);
    const jetons = await p.$$eval('.charte-theme', (els, noms) => els.map(e => Object.fromEntries(noms.map(n => [n, getComputedStyle(e).getPropertyValue(n).trim()]))), Object.keys(CLAIR));
    const egal = (lu, attendu) => Object.entries(attendu).every(([k, v]) => lu[k].toLowerCase() === v.toLowerCase());
    t.ok(egal(jetons[0], CLAIR) && egal(jetons[1], SOMBRE),
      `${nom} : jetons rendus = ceux de la charte dans chaque bloc (clair : fond ${jetons[0]['--fond']}, bouton ${jetons[0]['--bouton']} ; sombre : fond ${jetons[1]['--fond']}, bouton ${jetons[1]['--bouton']})`);

    t.section(`P3 · Contraste mesuré sur le rendu, ${nom}`);
    const textes = await p.evaluate(mesurerTextes);
    const faibles = textes.filter(x => x.ratio < x.seuil);
    t.ok(textes.length > 80 && !faibles.length,
      `${nom} : ${textes.length} textes, tous au contraste voulu sur leur fond réel${faibles.length ? ` ; trop faibles : ${faibles.slice(0, 5).map(x => `${x.theme} « ${x.texte} » ${x.ratio.toFixed(2)}:1`).join(', ')}` : ` (le plus faible : ${Math.min(...textes.map(x => x.ratio)).toFixed(2)}:1)`}`);
    const petits = textes.filter(x => x.taille < 12);
    t.ok(!petits.length, `${nom} : aucun texte sous 12 px${petits.length ? ` (${petits.slice(0, 3).map(x => `« ${x.texte} » ${x.taille} px`).join(', ')})` : ''}`);
    t.ok(!p.erreurs.length, `${nom} : aucune erreur dans la console`);
    await contexte.close();
  }

  // Composants : thème du téléphone sombre, mesures sur le bloc clair et le bloc sombre.
  const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark' });
  await p.goto(U + '#/charte');
  await p.waitForSelector('.charte-theme');
  await p.evaluate(() => document.fonts.ready);
  await attendreAnimations(p);

  t.section('P4 · Composants de la charte');
  const boutons = await p.$$eval('.charte-theme button, .charte-theme .prochaine-go', els => els.map(e => {
    const s = getComputedStyle(e);
    return { h: e.getBoundingClientRect().height, bas: parseFloat(s.borderBottomWidth), haut: parseFloat(s.borderTopWidth), balise: e.tagName, rayon: parseFloat(s.borderTopLeftRadius) };
  }));
  t.ok(boutons.length >= 20 && boutons.every(b => b.h >= 48), `boutons tactiles : ${boutons.length} boutons, tous d'au moins 48 px de haut (le plus petit : ${Math.min(...boutons.map(b => b.h)).toFixed(1)} px)`);
  t.ok(boutons.every(b => b.haut === 2 && b.bas === 3 && b.rayon === 14), 'boutons tactiles : bordure 2 px, bord inférieur 3 px (le relief), rayon 14 px');
  const actions = await p.$$eval('.charte-theme [onclick], .charte-theme [role="button"], .charte-theme div[tabindex]', els => els.length);
  t.ok(actions === 0 && boutons.filter(b => b.balise === 'BUTTON').length === boutons.length - 2, 'toutes les actions sont de vrais <button> (aucun faux bouton)');

  const cible = p.locator('.charte-theme[data-theme="porcelaine"] .btn.principal').first();
  await cible.scrollIntoViewIfNeeded();
  const boite = await cible.boundingBox();
  await p.mouse.move(boite.x + boite.width / 2, boite.y + boite.height / 2);
  await p.mouse.down();
  // On attend l'état final de la transition (100 ms) au lieu d'une durée fixe : une machine chargée la démarre en retard.
  await cible.evaluate(e => new Promise(ok => { const fin = Date.now() + 2000; (function lire() { const s = getComputedStyle(e); if ((new DOMMatrix(s.transform).m42 === 2 && parseFloat(s.borderBottomWidth) === 1) || Date.now() > fin) ok(); else requestAnimationFrame(lire); })(); }));
  const enfonce = await cible.evaluate(e => { const s = getComputedStyle(e); return { m: new DOMMatrix(s.transform).m42, bas: parseFloat(s.borderBottomWidth) }; });
  await p.mouse.up();
  t.ok(enfonce.m === 2 && enfonce.bas === 1, `au toucher, le bouton s'enfonce : descend de ${enfonce.m} px, bord inférieur ${enfonce.bas} px`);

  const etats = await p.$$eval('.charte-theme[data-theme="bakelite"] .choix:not(.choix-2) .choix-btn', els => els.map(e => {
    const apres = getComputedStyle(e, '::after');
    return { classe: e.className, icone: apres.content !== 'none' ? (apres.maskImage || apres.webkitMaskImage) : '', bord: getComputedStyle(e).borderTopColor, texte: e.textContent };
  }));
  const etat = c => etats.find(e => e.classe.split(' ').includes(c));
  t.ok(['juste', 'faux', 'danger', 'choisie', 'moyen'].every(etat) && etats.length === 7, 'réponse : les états neutre, choisie, bonne, mauvaise, danger, « non choisie » et intermédiaire (cas de panne) sont montrés');
  t.ok(/check\.svg/.test(etat('juste').icone) && /x\.svg/.test(etat('faux').icone) && /triangle-alert\.svg/.test(etat('danger').icone) && /Danger$/.test(etat('danger').texte),
    'réponse : coche pour la bonne, croix pour la mauvaise, triangle et mot « Danger » pour la dangereuse (jamais la couleur seule)');
  t.ok(new Set([etat('juste').bord, etat('faux').bord, etat('danger').bord]).size === 3 && etat('faux').bord === 'rgb(255, 184, 102)',
    'réponse : trois bordures distinctes ; la mauvaise réponse sans danger est ambre foncé (--erreur), pas rouge');
  const moyen = await p.$eval('.charte-theme[data-theme="bakelite"] .choix-btn.moyen', e => { const a = getComputedStyle(e, '::after'); return { contenu: a.content, masque: a.maskImage || a.webkitMaskImage, couleur: a.color }; });
  t.ok(moyen.contenu === '"~"' && moyen.masque === 'none' && moyen.couleur === 'rgb(255, 184, 102)',
    'réponse intermédiaire (cas de panne) : un tilde ambre foncé, pas la couleur seule');
  const deux = await p.$$eval('.charte-theme[data-theme="porcelaine"] .choix-2 .choix-btn', els => els.map(e => {
    const s = getComputedStyle(e); const texte = e.querySelector('span:last-child').getBoundingClientRect(); const b = e.getBoundingClientRect();
    return { colonnes: s.gridTemplateColumns.split(' ').length, touche: getComputedStyle(e.querySelector('.choix-touche')).display, centre: Math.abs((texte.left + texte.right) / 2 - (b.left + b.right) / 2), police: s.fontFamily };
  }));
  t.ok(deux.length === 2 && deux.every(d => d.colonnes === 1 && d.touche === 'none' && d.centre < 2 && /^"Space Grotesk"/.test(d.police)),
    'deux grands choix (calculs) : une seule colonne, sans lettre, mot centré en Space Grotesk');
  const fait = await p.$eval('.charte-theme[data-theme="porcelaine"] .btn.fait', e => { const s = getComputedStyle(e); return { bord: s.borderTopColor, texte: s.color }; });
  t.ok(fait.bord === 'rgb(31, 138, 80)' && fait.texte === 'rgb(23, 112, 63)', 'étape faite (isolement, dépannage) : bordure et texte « succès », la confirmation reste visible');

  const circuit = await p.$eval('.charte-theme[data-theme="porcelaine"] .bornier', b => {
    const fil = parseFloat(getComputedStyle(b, '::after').width);
    const piste = b.getBoundingClientRect().width - 8;
    const bornes = [...b.querySelectorAll('.borne')].map(x => ({ c: x.className, l: x.getBoundingClientRect().width, f: getComputedStyle(x).backgroundColor }));
    return { part: fil / piste, bornes, epaisseur: parseFloat(getComputedStyle(b, '::before').height) };
  });
  const courante = circuit.bornes.find(x => /courante/.test(x.c));
  const faites = circuit.bornes.filter(x => /juste|faux/.test(x.c));
  t.ok(circuit.bornes.length === 10 && Math.abs(circuit.part - 3 / 9) < 0.02 && circuit.epaisseur === 3,
    `barre « circuit » : un nœud par question (10), fil de 3 px, parcouru jusqu'au nœud en cours (${(circuit.part * 100).toFixed(0)} % pour la question 4 sur 10)`);
  t.ok(faites.length === 3 && faites.every(x => x.f === 'rgb(255, 176, 32)') && courante.l > faites[0].l && circuit.bornes.at(-1).f === 'rgb(228, 228, 223)',
    'barre « circuit » : nœuds faits pleins en ambre, nœud en cours plus gros, nœuds à venir couleur de bordure');

  const feuilles = await p.$$eval('.charte-theme[data-theme="porcelaine"] .explication', els => els.map(e => {
    const s = getComputedStyle(e);
    return { classe: e.className, verdict: e.querySelector('.tampon').textContent, bouton: e.querySelector('.btn.principal').textContent, rayon: s.borderTopLeftRadius, bord: s.borderTopWidth, couleurVerdict: getComputedStyle(e.querySelector('.tampon')).color };
  }));
  const danger = feuilles.find(f => /est-danger/.test(f.classe));
  t.ok(feuilles.length === 3 && feuilles.every(f => f.rayon === '24px' && f.bord === '2px'), 'feuille de correction : rayon 24 px en haut, bord supérieur 2 px');
  t.ok(danger.verdict === 'Erreur de sécurité' && danger.bouton === 'Refaire' && danger.couleurVerdict === 'rgb(155, 28, 28)',
    'feuille de correction, erreur de sécurité : le verdict annonce le danger d\'abord, en rouge (--danger-texte), et le bouton principal devient « Refaire »');

  const pastilles = await p.$$eval('.charte-theme[data-theme="porcelaine"] .charte-pastilles', ps => {
    const s = sel => { const e = ps[0].querySelector(sel); const c = getComputedStyle(e); return { fond: c.backgroundColor, texte: c.color, icone: getComputedStyle(e, '::before').maskImage || '' }; };
    return { xp: s('.pastille-xp'), risque: s('.pastille-risque'), norme: s('.norme'), statut: s('.badge-statut') };
  });
  t.ok(pastilles.xp.fond === 'rgb(255, 241, 214)' && pastilles.xp.texte === 'rgb(122, 74, 0)' && /zap\.svg/.test(pastilles.xp.icone)
    && pastilles.risque.fond === 'rgb(253, 236, 236)' && pastilles.norme.fond === 'rgb(240, 240, 236)' && pastilles.statut.fond === 'rgb(240, 240, 236)',
  'pastilles : XP ambre pâle avec un éclair, « Risque » rouge pâle, « Norme » et « à vérifier » neutres');

  const carte = await p.$eval('.charte-theme[data-theme="porcelaine"] .prochaine', e => { const s = getComputedStyle(e); return { rayon: s.borderTopLeftRadius, bord: s.borderTopWidth, fond: s.backgroundColor, ombre: s.boxShadow }; });
  // Maquette du porteur (2026-12-16) : la carte vedette est sombre dans les deux thèmes (#14171F en clair, #191B21 en sombre).
  t.ok(carte.rayon === '24px' && carte.bord === '2px' && ['rgb(20, 23, 31)', 'rgb(25, 27, 33)'].includes(carte.fond) && carte.ombre === 'none',
    `carte vedette de l'accueil : fond sombre (${carte.fond}), bordure 2 px, rayon 24 px, sans ombre ni anneau de couleur`);

  const polices = await p.evaluate(() => ({
    question: getComputedStyle(document.querySelector('.charte-theme .question')).fontFamily,
    corps: getComputedStyle(document.querySelector('.charte-theme .explication p:not(.verdict)')).fontFamily,
    chargees: document.fonts.check('700 21px "Space Grotesk"') && document.fonts.check('400 15px "Inter"')
  }));
  t.ok(/^"Space Grotesk"/.test(polices.question) && /^Inter/.test(polices.corps) && polices.chargees,
    'polices : questions et titres en Space Grotesk, texte en Inter, chargées depuis l\'app');
  const emoji = await p.$$eval('.charte-theme', els => els.map(e => e.textContent).join(' ').match(/\p{Extended_Pictographic}/u));
  t.ok(!emoji, 'aucun emoji dans les composants (icônes en trait seulement)');

  t.section('P1 · Titre de l\'écran affiché, même quand un écran plus lent finit après lui');
  // Les questions arrivent 600 ms plus tard : la séance du module S03, quittée tout de suite pour la page « Charte »,
  // finit de charger après elle et ne doit pas réécrire son titre (« Module S03 »).
  // Service worker bloqué : sinon il sert le fichier sans passer par l'interception, et rien n'est retardé.
  const lent = await nouvellePage(navigateur, { serviceWorkers: 'block' });
  let retardees = 0;
  await lent.page.route('**/data/reconnaissance.json', async r => { retardees++; await new Promise(ok => setTimeout(ok, 600)); await r.continue(); });
  await lent.page.goto(U + '#/charte');
  await lent.page.waitForSelector('.charte-theme');
  await lent.page.evaluate(() => { location.hash = '#/entrainement/reco?m=S03'; setTimeout(() => { location.hash = '#/charte'; }, 150); });
  await lent.page.waitForFunction(() => !location.hash.includes('reco') && document.querySelector('.charte-theme'));
  await lent.page.waitForTimeout(1200);
  const titreLu = await lent.page.textContent('#titre');
  t.ok(retardees >= 1 && titreLu === 'Charte' && (await lent.page.title()).startsWith('Charte'),
    `titre « ${titreLu} » : la séance du module S03, chargée en retard (${retardees} requête retardée), ne réécrit pas le titre de la page affichée`);
  await lent.contexte.close();

  t.section('P1 · L\'app entière est sous la charte (étape 3)');
  await p.goto(U + '#/entrainement');
  await p.waitForSelector('.tabbar');
  const accueil = await p.evaluate(() => ({ police: getComputedStyle(document.body).fontFamily, fond: getComputedStyle(document.body).backgroundColor, classe: document.documentElement.classList.contains('etincelle') }));
  t.ok(/^Inter/.test(accueil.police) && accueil.fond === 'rgb(14, 15, 19)' && accueil.classe,
    `accueil : Inter sur le fond sombre de la charte (${accueil.fond}), <html class="etincelle">`);
  t.ok(!p.erreurs.length, 'aucune erreur dans la console');
  await contexte.close();
}
