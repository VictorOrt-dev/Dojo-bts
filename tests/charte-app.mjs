// Navigateur iPhone 13. Charte « Étincelle », étape 3 : l'app (en-tête, onglets, accueil, séance) passe à la charte.
// A1 : accueil et séance, dans les deux thèmes du téléphone : fond et police de la charte, couleur du navigateur, contraste
//      mesuré sur le rendu (4,5:1, 3:1 pour un grand texte), aucun texte sous 12 px, aucune autre police que les deux
//      de la charte (hors code).
// A2 : séance : annonce « Question N sur T » pour le lecteur d'écran, l'affichage « 01/08 » lui étant caché.
// A3 : erreur de sécurité (D10) : verdict « Erreur de sécurité », réponse marquée « Danger », « Refaire » en principal ;
//      l'erreur est comptée (série, suivi, erreur critique) ; le nouvel essai ne compte pas (ni score, ni XP, ni suivi).
// A4 : mauvaise réponse sans danger : « Pas encore. », pas de « Refaire » ; bonne réponse : « Bien vu. » et l'XP.
// A5 : accueil de la maquette du porteur (2026-12-16) : logo dans l'en-tête, titre d'écran gardé pour le lecteur
//      d'écran, carte vedette sombre dans les deux thèmes, nœuds de « Ton parcours » nommés pour le lecteur d'écran,
//      parcours nommés en toutes lettres, onglet actif marqué en haut de la barre, sans fond.
// A6 : le reste des écrans : écrans intérieurs avec « Retour » sans le logo, titres d'écran en Space Grotesk 26 px, et
//      plus aucun bleu de l'ancien thème (texte, fond, bordure) sur 12 écrans, dans les deux thèmes.

import fs from 'node:fs';
import path from 'node:path';
import { nouvellePage, attendreAnimations, RACINE, imageQuestion } from './outils.mjs';
import { mesurerTextes } from './charte-page.mjs';

const qs = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'));
const net = s => (s ?? '').replace(/\s+/g, ' ').trim();

export default async function ({ t, url: U, navigateur }) {
  // Question affichée, retrouvée par son image et son énoncé.
  const questionAffichee = async p => {
    await p.waitForSelector('.choix-btn:not([disabled])');
    const src = await imageQuestion(p);
    const enonce = (await p.textContent('.question')).replace(/\s/g, '');
    return qs.find(x => x.image === src && x.question.replace(/\s/g, '') === enonce);
  };
  const indexDe = async (p, nom) => (await p.locator('.choix-btn').allTextContents()).map(x => x.replace(/\s/g, '').slice(1)).indexOf(nom.replace(/\s/g, ''));
  const lire = p => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
  const serie = p => p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:en-cours') ?? '{}'));

  for (const schema of ['dark', 'light']) {
    const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: schema });
    const nom = schema === 'dark' ? 'sombre' : 'clair';
    const fond = schema === 'dark' ? 'rgb(14, 15, 19)' : 'rgb(247, 247, 244)';

    t.section(`A1 · Accueil et séance sous la charte, téléphone en ${nom}`);
    for (const [ecran, hash, attente] of [['accueil', '#/entrainement', '#vue .prochaine'], ['séance', '#/entrainement/reco?m=S03', '.choix-btn']]) {
      await p.goto(U + hash);
      await p.waitForSelector(attente);
      await p.evaluate(() => document.fonts.ready);
      await attendreAnimations(p);
      const rendu = await p.evaluate(() => ({
        fond: getComputedStyle(document.body).backgroundColor,
        police: getComputedStyle(document.body).fontFamily,
        couleurNav: document.querySelector('meta[name="theme-color"]').content,
        polices: [...new Set([...document.querySelectorAll('.topbar *, .tabbar *, #vue *')]
          .filter(el => !el.closest('code, pre, svg') && [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
          .map(el => getComputedStyle(el).fontFamily.split(',')[0].replace(/"/g, '').trim()))]
      }));
      t.ok(rendu.fond === fond && /^Inter/.test(rendu.police) && rendu.couleurNav.toUpperCase() === (schema === 'dark' ? '#0E0F13' : '#F7F7F4'),
        `${ecran} (${nom}) : fond ${rendu.fond}, police ${rendu.police.split(',')[0]}, couleur du navigateur ${rendu.couleurNav}`);
      t.ok(rendu.polices.every(f => f === 'Inter' || f === 'Space Grotesk'), `${ecran} (${nom}) : seulement Inter et Space Grotesk (${rendu.polices.join(', ')})`);
      const textes = await p.evaluate(mesurerTextes, '.topbar, .tabbar, #vue');
      const faibles = textes.filter(x => x.ratio < x.seuil && !/^\s*$/.test(x.texte));
      t.ok(textes.length > 15 && !faibles.length,
        `${ecran} (${nom}) : ${textes.length} textes, contraste mesuré suffisant${faibles.length ? ` ; trop faibles : ${faibles.slice(0, 4).map(x => `« ${x.texte} » ${x.ratio.toFixed(2)}`).join(', ')}` : ''}`);
      const petits = textes.filter(x => x.taille < 12);
      t.ok(!petits.length, `${ecran} (${nom}) : aucun texte sous 12 px${petits.length ? ` (${petits.slice(0, 3).map(x => `« ${x.texte} » ${x.taille} px`).join(', ')})` : ''}`);
    }
    // Bandeau des étapes de « Logique câblée », à l'étape 2 : une étape faite, une en cours, deux à venir.
    await p.goto(U + '#/entrainement/logique?e=logique-temporisations');
    await p.waitForSelector('.logique-etapes'); await p.click('.choix-btn'); await p.click('#suivant'); await p.waitForSelector('#etat-circuit');
    await attendreAnimations(p);
    const etapes = await p.evaluate(mesurerTextes, '.logique-etapes');
    const flous = etapes.filter(x => x.ratio < x.seuil && !/^\s*$/.test(x.texte));
    t.ok(etapes.filter(x => /^[1-4]$/.test(x.texte.trim())).length === 4 && !flous.length,
      `logique câblée (${nom}) : numéros des quatre étapes lisibles${flous.length ? ` ; trop faibles : ${flous.map(x => `« ${x.texte} » ${x.ratio.toFixed(2)}`).join(', ')}` : ''}`);
    t.ok(!p.erreurs.length, `${nom} : aucune erreur dans la console`);
    await contexte.close();
  }

  const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: 'dark' });

  t.section('A2 · Annonce de la progression pour le lecteur d\'écran');
  await p.goto(U + '#/entrainement/reco?m=S03');
  await p.waitForSelector('.choix-btn');
  const chiffres = await p.evaluate(() => {
    const c = document.querySelector('.session-chiffres');
    return { cache: c.querySelector('.visuellement-cache')?.textContent, visible: c.firstElementChild.getAttribute('aria-hidden'), texte: c.firstElementChild.textContent };
  });
  t.ok(/^Question 1 sur \d+$/.test(chiffres.cache ?? '') && chiffres.visible === 'true' && /^Question 01\/\d\d$/.test(chiffres.texte),
    `« ${chiffres.texte} » caché au lecteur d'écran, qui entend « ${chiffres.cache} »`);

  t.section('A3 · Erreur de sécurité : « Erreur de sécurité », « Danger », puis « Refaire » qui ne compte pas');
  const q = await questionAffichee(p);
  t.ok(q?.domaines.includes('securite'), `S03 : la première question (${q?.id}) est du domaine sécurité`);
  const iBon = await indexDe(p, q.nom);
  const iFaux = (iBon + 1) % 4;
  const xpAvant = (await lire(p))?.xp ?? 0;
  await p.setViewportSize({ width: 320, height: 568 });   // petit écran : la correction dépasse la hauteur de l'écran
  await p.locator('.choix-btn').nth(iFaux).click();
  await p.waitForSelector('#suivant');
  const feuille = await p.evaluate(() => ({
    classe: document.querySelector('.explication').className,
    verdict: document.querySelector('.verdict .tampon').textContent,
    premier: document.querySelector('.explication').firstElementChild.className,
    choisi: [...document.querySelectorAll('.choix-btn')].find(b => b.classList.contains('faux'))?.className,
    etiquette: document.querySelector('.choix-btn.faux .etiquette-danger')?.textContent,
    refaire: document.querySelector('#refaire') && { texte: document.querySelector('#refaire').textContent, principal: document.querySelector('#refaire').classList.contains('principal') },
    suivant: document.querySelector('#suivant').classList.contains('principal'),
    couleur: getComputedStyle(document.querySelector('.verdict .tampon')).color
  }));
  t.ok(/est-danger/.test(feuille.classe) && feuille.verdict === 'Erreur de sécurité' && feuille.premier === 'verdict' && feuille.couleur === 'rgb(255, 159, 151)',
    `feuille : classe « ${feuille.classe} », verdict « ${feuille.verdict} » en premier, en texte « danger » du thème sombre (${feuille.couleur})`);
  // Ergonomie : la correction défile en vue sans que la barre du haut collante cache le verdict.
  // Mesuré une fois le défilement (animé) fini : en route, le verdict passe à l'écran avant d'aller sous la barre.
  const verdictVu = await p.evaluate(async () => {
    let avant = -1;
    for (let i = 0; i < 40 && avant !== scrollY; i++) { avant = scrollY; await new Promise(ok => setTimeout(ok, 150)); }
    const v = document.querySelector('.verdict').getBoundingClientRect(), b = document.querySelector('.topbar').getBoundingClientRect();
    return { visible: v.top >= b.bottom && v.bottom <= innerHeight, haute: document.querySelector('.explication').offsetHeight > innerHeight - b.bottom, haut: Math.round(v.top), barre: Math.round(b.bottom) };
  });
  t.ok(verdictVu.haute && verdictVu.visible,
    `écran 320 × 568, correction plus haute que l'écran : le verdict s'arrête sous la barre du haut (verdict à ${verdictVu.haut} px, barre jusqu'à ${verdictVu.barre} px)`);
  await p.setViewportSize({ width: 390, height: 664 });
  t.ok(/\bdanger\b/.test(feuille.choisi ?? '') && feuille.etiquette === 'Danger', `réponse choisie marquée « ${feuille.etiquette} » (classe « ${feuille.choisi} »), pas la couleur seule`);
  t.ok(feuille.refaire?.texte === 'Refaire' && feuille.refaire.principal && !feuille.suivant, '« Refaire » en bouton principal, « Question suivante » en second');
  const apresErreur = await lire(p);
  const element = apresErreur.stats.reco.elements[q.id];
  const serieErreur = (await serie(p)).reco;
  t.ok(typeof element?.critique === 'number' && serieErreur?.resultats?.join() === 'false' && serieErreur.score === 0 && (apresErreur.xp ?? 0) === xpAvant,
    `l'erreur compte : erreur critique datée, série [${serieErreur?.resultats}], score ${serieErreur?.score}, pas d'XP`);

  await p.click('#refaire');
  await p.waitForSelector('.choix-btn:not([disabled])');
  const essai = await questionAffichee(p);
  t.ok(essai?.id === q.id && !(await p.$('#je-ne-sais-pas')) && net(await p.textContent('.note-refaire')).includes('ne change pas ton score') && net(await p.textContent('.note-refaire')).includes('reviendra dans ta révision'),
    `« Refaire » : la même question (${essai?.id}), sans « Je ne sais pas encore », avec la note « nouvel essai »`);
  await p.locator('.choix-btn').nth(await indexDe(p, q.nom)).click();
  await p.waitForSelector('#suivant');
  const apresEssai = await lire(p);
  const serieEssai = (await serie(p)).reco;
  t.ok(net(await p.textContent('.verdict')) === 'Bien vu.' && !(await p.$('.verdict .gain')) && !(await p.$('#refaire'))
    && JSON.stringify(apresEssai.stats.reco.elements[q.id]) === JSON.stringify(element) && (apresEssai.xp ?? 0) === xpAvant
    && serieEssai.resultats.join() === 'false' && serieEssai.score === 0,
    'nouvel essai juste : « Bien vu. » sans XP ; suivi, XP, série et score inchangés');
  await p.click('#suivant');
  await p.waitForFunction(() => document.querySelector('.visuellement-cache')?.textContent.startsWith('Question 2 '));
  t.ok(!!(await p.$('#je-ne-sais-pas')) && !(await p.$('.note-refaire')), 'question suivante : « Je ne sais pas encore » revient, plus de note « nouvel essai »');

  t.section('A4 · Mauvaise réponse sans danger, bonne réponse');
  await p.goto(U + '#/entrainement/reco?m=S06');
  let r = await questionAffichee(p);
  for (let i = 0; r.domaines.includes('securite') && i < 12; i++) {
    await p.locator('.choix-btn').nth(await indexDe(p, r.nom)).click();
    await p.click('#suivant');
    r = await questionAffichee(p);
  }
  t.ok(!r.domaines.includes('securite'), `S06 : une question hors sécurité (${r.id})`);
  await p.locator('.choix-btn').nth(((await indexDe(p, r.nom)) + 1) % 4).click();
  await p.waitForSelector('#suivant');
  t.ok(/est-faux/.test(await p.getAttribute('.explication', 'class')) && net(await p.textContent('.verdict .tampon')) === 'Pas encore.'
    && !(await p.$('#refaire')) && !(await p.$('.choix-btn.danger')) && await p.getAttribute('#suivant', 'class') === 'btn principal'
    && net(await p.textContent('.attendu')) === `La bonne réponse : ${r.nom}.`,
    `erreur ordinaire : « Pas encore. », « La bonne réponse : ${r.nom}. », ni « Danger » ni « Refaire », « Question suivante » en principal`);
  await p.click('#suivant');
  const r2 = await questionAffichee(p);
  await p.locator('.choix-btn').nth(await indexDe(p, r2.nom)).click();
  await p.waitForSelector('#suivant');
  t.ok(net(await p.textContent('.verdict .tampon')) === 'Bien vu.' && /^\+\d+ XP/.test(net(await p.textContent('.verdict .gain'))),
    `bonne réponse : « Bien vu. » et « ${net(await p.textContent('.verdict .gain'))} »`);
  // Fin de séance : le titre du module (avec ses mots du lexique) reste une seule ligne de texte à côté de sa pastille.
  for (let i = 0; i < 12 && !(await p.$('.bilan')); i++) {
    await p.click('#suivant');
    await p.waitForSelector('.choix-btn:not([disabled]), .bilan');
    if (await p.$('.bilan')) break;
    await p.locator('.choix-btn').nth(await indexDe(p, (await questionAffichee(p)).nom)).click();
  }
  await p.waitForSelector('.bilan-module');
  const titre = await p.$eval('.bilan-module', b => ({ enfants: b.children.length, texte: b.textContent.replace(/\s+/g, ' ').trim() }));
  t.ok(titre.enfants === 2 && /^Module S06 \S/.test(titre.texte), `rapport : « ${titre.texte} », pastille et titre en deux blocs (${titre.enfants}), le titre n'est pas cassé en colonnes de mots`);
  t.ok(!p.erreurs.length, 'aucune erreur dans la console');
  await contexte.close();

  for (const schema of ['light', 'dark']) {
    const nom = schema === 'dark' ? 'sombre' : 'clair';
    const { contexte: c5, page: q } = await nouvellePage(navigateur, { colorScheme: schema });
    t.section(`A5 · Accueil de la maquette, téléphone en ${nom}`);
    await q.goto(U + '#/entrainement'); await q.waitForSelector('#vue .prochaine'); await attendreAnimations(q);
    const a5 = await q.evaluate(() => {
      const s = (e, p) => e ? getComputedStyle(e, p) : null;
      const titre = document.getElementById('titre'); const carte = document.querySelector('.prochaine');
      const actif = document.querySelector('.tabbar a[aria-current]'); const barre = document.querySelector('.tabbar').getBoundingClientRect();
      const trait = s(actif, '::before');
      return {
        logo: !!document.querySelector('.marque .marque-logo svg') && s(document.querySelector('.marque')).display !== 'none',
        titre: titre.textContent, titreCache: titre.getBoundingClientRect().width <= 1,
        carte: s(carte).backgroundColor, go: carte.querySelector('.prochaine-go').textContent.trim(), fondGo: s(carte.querySelector('.prochaine-go')).backgroundColor,
        noeuds: [...document.querySelectorAll('.parcours-noeud')].map(n => n.getAttribute('aria-label')),
        resume: [...document.querySelectorAll('.parcours-resume')].filter(e => e.checkVisibility()).map(e => e.textContent.trim()).join(),
        fondActif: s(actif).backgroundColor, trait: s(actif, '::before').backgroundColor,
        traitEnHaut: actif.getBoundingClientRect().top + parseFloat(trait.top) <= barre.top + 1
      };
    });
    t.ok(a5.logo && a5.titre === 'Entraînement' && a5.titreCache,
      `en-tête : logo et « Elec learning » ; le titre d'écran « ${a5.titre} » reste pour le lecteur d'écran, sans s'afficher`);
    t.ok(['rgb(20, 23, 31)', 'rgb(25, 27, 33)'].includes(a5.carte) && a5.go === 'Commencer la séance' && a5.fondGo === 'rgb(255, 176, 32)',
      `carte vedette sombre en ${nom} (${a5.carte}), bouton ambre « ${a5.go} »`);
    t.ok(a5.noeuds.length === 5 && a5.noeuds[0] === 'S01, Bases de l\'électricité : à découvrir' && /^Socle commun 0\/7 · Bâtiment 0\/3 · Industrie 0\/4 modules maîtrisés$/.test(a5.resume),
      `« Ton parcours » : nœuds nommés pour le lecteur d'écran (« ${a5.noeuds[0]} »…), parcours en toutes lettres (« ${a5.resume} »)`);
    t.ok(a5.fondActif === 'rgba(0, 0, 0, 0)' && a5.trait === 'rgb(255, 176, 32)' && a5.traitEnHaut,
      `onglet actif : trait ambre en haut de la barre (${a5.trait}), sans fond (${a5.fondActif})`);
    // Pastilles du salut (accord du porteur, 2026-12-16) : le profil est un lien (cible tactile ≥ 44 px) ; la série et
    // l'XP ne sont que des indicateurs, à 32 px ; l'XP porte l'éclair ambre décoratif, son texte reste neutre.
    await q.evaluate(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      const j = n => { const d = new Date(); d.setDate(d.getDate() - n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
      e.activite = { ...(e.activite ?? {}), jours: [j(1), j(0)] };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await q.reload(); await q.waitForSelector('#vue .pastille-serie'); await attendreAnimations(q);
    const pa = await q.evaluate(() => {
      const h = s => Math.round(document.querySelector(s).getBoundingClientRect().height);
      const xp = document.querySelector('.pastille-total-xp'); const eclair = xp.querySelector('svg');
      const serie = getComputedStyle(document.querySelector('.pastille-serie'));
      return { serieCouleurs: [serie.color, serie.backgroundColor], profil: h('.salut-pastilles .pastille-profil'), serie: h('.pastille-serie'), xp: h('.pastille-total-xp'), interactives: document.querySelectorAll('.salut-pastilles :is(.pastille-serie, .pastille-total-xp):is(a, button, [role="button"], [tabindex])').length,
        texte: xp.textContent.trim(), couleur: getComputedStyle(xp).color, texteAttendu: getComputedStyle(document.body).getPropertyValue('--texte').trim(),
        eclair: eclair ? { cache: eclair.getAttribute('aria-hidden'), fill: getComputedStyle(eclair).fill, l: Math.round(eclair.getBoundingClientRect().width) } : null };
    });
    t.ok(pa.profil >= 44 && pa.serie === 32 && pa.xp === 32 && pa.interactives === 0,
      `pastilles : profil (lien) ${pa.profil} px ; série ${pa.serie} px et XP ${pa.xp} px, simples indicateurs (${pa.interactives} interactif)`);
    const ambre = await q.evaluate(() => { const d = document.createElement('i'); d.style.cssText = 'color: var(--etincelle-texte); background: var(--etincelle-fond)'; document.querySelector('.salut-pastilles').append(d); const s = getComputedStyle(d); const v = [s.color, s.backgroundColor]; d.remove(); return v; });
    t.ok(pa.serieCouleurs.join() === ambre.join(), `pastille série en ambre (${pa.serieCouleurs.join(' sur ')}), comme le veut la charte`);
    const neutre = await q.evaluate(c => { const d = document.createElement('i'); d.style.color = c; document.body.append(d); const v = getComputedStyle(d).color; d.remove(); return v; }, pa.texteAttendu);
    t.ok(pa.texte === '0 XP' && pa.couleur === neutre && pa.eclair?.cache === 'true' && pa.eclair.fill === 'rgb(255, 176, 32)' && pa.eclair.l > 0,
      `pastille XP : éclair ambre décoratif (${pa.eclair?.fill}, aria-hidden=${pa.eclair?.cache}), texte « ${pa.texte} » neutre (${pa.couleur})`);

    t.section(`A6 · Les autres écrans sous la charte, téléphone en ${nom}`);
    await q.goto(U + '#/entrainement/carte'); await q.waitForSelector('#vue .titre-chapitre');
    const a6 = await q.evaluate(() => ({ marque: getComputedStyle(document.querySelector('.marque')).display, retour: !document.getElementById('retour').hidden,
      titre: getComputedStyle(document.querySelector('#vue .titre-chapitre')).font }));
    t.ok(a6.retour && a6.marque === 'none' && /700 26px \/ 32px "?Space Grotesk/.test(a6.titre),
      `écran intérieur : « Retour » sans le logo ; titre d'écran ${a6.titre.split(',')[0]}`);
    // Titres (demande du porteur, 2026-12-24) : titres de section et message d'un bilan en Space Grotesk ; un nom entre
    // guillemets ne se coupe jamais après « ni avant ».
    await q.goto(U + '#/profil'); await q.waitForSelector('#vue .carte-rang');
    const titres = await q.evaluate(async () => {
      const { afficherBilan } = await import('/js/entrainement.js');
      const zone = document.createElement('div'); document.getElementById('vue').append(zone);
      afficherBilan(zone, { score: 1, total: 1, xpGagne: 0, onRejouer: () => {} });
      const police = s => { const c = getComputedStyle(document.querySelector(s)); return `${c.fontFamily.split(',')[0].replaceAll('"', '')} ${c.fontWeight}`; };
      const r = { section: police('.section-titre'), bilan: police('.bilan-message'), rang: document.querySelector('.rang-detail').textContent };
      zone.remove();
      return r;
    });
    t.ok(titres.section === 'Space Grotesk 700' && titres.bilan === 'Space Grotesk 700', `titres de section (« Progression ») et message du bilan : ${titres.section} ; ${titres.bilan}`);
    t.ok(/«\u202FCompagnon\u202F»/.test(titres.rang), `carte du rang : « Compagnon » avec ses espaces insécables (${JSON.stringify(titres.rang)})`);
    const bleus = [];
    for (const r of ['entrainement/carte', 'entrainement/module?m=S01', 'entrainement/banc', 'profil', 'entrainement/reco', 'entrainement/calcul', 'entrainement/panne',
      'entrainement/isolement', 'entrainement/depannage', 'entrainement/examen', 'entrainement/memos', 'entrainement/socle']) {
      await q.goto(U + '#/entrainement'); await q.waitForSelector('#vue .salut');
      await q.goto(U + '#/' + r); await q.waitForFunction(() => document.querySelector('#vue')?.children.length > 0 && !document.querySelector('#vue .salut'));
      await attendreAnimations(q);
      const trouves = await q.evaluate(() => {
        const bleu = v => /rgba?\((47, 91, 219|110, 149, 255)[,)]/.test(v);
        return [...document.querySelectorAll('.topbar *, .tabbar *, #vue *')].flatMap(e => {
          const c = getComputedStyle(e);
          return ['color', 'backgroundColor', 'borderTopColor', 'borderLeftColor', 'boxShadow', 'backgroundImage', 'textDecorationColor']
            .filter(k => bleu(c[k]) && !(k.startsWith('border') && c[k.replace('Color', 'Width')] === '0px')).map(k => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]} ${k}`);
        });
      });
      if (trouves.length) bleus.push(`#/${r} : ${[...new Set(trouves)].slice(0, 3).join(', ')}`);
    }
    t.ok(!bleus.length, `12 écrans en ${nom} : plus aucun bleu de l'ancien thème${bleus.length ? ' — ' + bleus.join(' ; ') : ''}`);
    t.ok(!q.erreurs.length, `${nom} : aucune erreur dans la console`);
    await c5.close();
  }
}
