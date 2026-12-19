// Photos du matériel (js/photos.js), charte « Étincelle » § 6.
// P1 (Node) : chaque photo existe, en WebP, 50 Ko au plus, déclarée dans FICHIERS de sw.js (hors ligne) ; elle remplace un
//     dessin qui existe ; son crédit est complet (auteur, licence connue avec son lien, page Wikimedia Commons, retouche) ;
//     son texte alternatif décrit l'image sans donner la réponse d'une question qui la montre ; la légende des couleurs
//     suit la photo, pas le dessin.
// P2 (navigateur) : une question affiche la photo dans l'emplacement 16:10 (800 × 500, fond #F0F0EC et rayon 18 px dans
//     les deux thèmes), avec son texte alternatif et la légende de ses couleurs ; une question sans photo garde son dessin.
// P2 bis (navigateur) : mode Schéma, les symboles restent des dessins normalisés, les photos ne montrent que l'aspect réel.
// P3 (navigateur) : la page Crédits, ouverte depuis le Carnet, liste chaque photo avec son auteur, sa licence, sa source et
//     sa retouche ; « Retour » ramène au Carnet.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage, attendreAnimations } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');
const net = s => String(s ?? '').replace(/\s+/g, ' ').trim();
const plat = s => net(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ');

export default async function ({ t, url: U, navigateur }) {
  const { PHOTOS, lienLicence, sourceVisuel } = await import('../js/photos.js');
  const { legendeCouleurs, IMAGES_COULEURS } = await import('../js/couleurs.js');
  const qs = JSON.parse(lire('data/reconnaissance.json'));
  const { APPAREILS } = await import('../js/schema-donnees.js');
  const sw = lire('sw.js');
  const entrees = Object.entries(PHOTOS);

  t.section('P1 · Fichiers, crédits et textes alternatifs');
  t.ok(entrees.length === 7, `${entrees.length} photos déclarées (7 attendues)`);
  for (const [dessin, p] of entrees) {
    const fichier = path.join(RACINE, p.src);
    const octets = fs.existsSync(fichier) ? fs.readFileSync(fichier) : Buffer.alloc(0);
    const nom = p.src.replace('img/photos/', '');
    t.ok(/^img\/photos\/[a-z0-9-]+\.webp$/.test(p.src) && octets.toString('latin1', 0, 4) === 'RIFF' && octets.toString('latin1', 8, 12) === 'WEBP',
      `${nom} : fichier WebP présent`);
    t.ok(octets.length > 0 && octets.length <= 50 * 1024, `${nom} : ${Math.round(octets.length / 1024)} Ko (50 au plus)`);
    t.ok(sw.includes(`'${p.src}'`), `${nom} : dans FICHIERS de sw.js (hors ligne)`);
    t.ok(/^img\/reco\/mat-[a-z0-9-]+\.svg$/.test(dessin) && fs.existsSync(path.join(RACINE, dessin)) && qs.some(q => q.image === dessin),
      `${nom} : remplace le dessin ${dessin}, montré par au moins une question`);
    t.ok(sourceVisuel(dessin) === p.src, `${nom} : sourceVisuel() rend la photo à la place du dessin`);
    const lien = lienLicence(p.licence);
    t.ok(net(p.auteur).length > 1 && (p.licence === 'Domaine public' ? lien === null : /^CC BY-SA [234]\.0$/.test(p.licence) && lien === `https://creativecommons.org/licenses/by-sa/${p.licence.slice(-3)}/deed.fr`),
      `${nom} : auteur (${p.auteur}) et licence (${p.licence}) avec son lien`);
    t.ok(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:[^\s]+\.(jpe?g|png)$/i.test(p.source), `${nom} : page Wikimedia Commons de l'original`);
    t.ok(/Recadrée en 16:10/.test(p.retouche) && (p.licence === 'Domaine public' || p.retouche.includes('sous la même licence')),
      `${nom} : retouche déclarée${p.licence.startsWith('CC BY-SA') ? ', partage sous la même licence (BY-SA)' : ''}`);
    // Texte alternatif : décrit ce qu'il faut voir, sans la réponse d'une question qui montre l'image.
    const montrent = qs.filter(q => q.image === dessin);
    const revele = montrent.filter(q => plat(p.alt).includes(plat(q.nom))
      || q.question === 'Quel est ce matériel ?' && plat(p.alt).includes(plat(q.nom).split(' ')[0]));
    t.ok(net(p.alt).length >= 40 && !/image|photo/i.test(p.alt) && revele.length === 0,
      `${nom} : texte alternatif descriptif, sans la réponse des ${montrent.length} questions qui le montrent${revele.length ? ' — révèle : ' + revele.map(q => q.id).join(', ') : ''}`);
    // Mode Schéma, « Quel est cet appareil ? » : la planche montre la photo, la réponse est le nom de l'appareil.
    const appareils = APPAREILS.filter(a => a.materiel === dessin);
    const nomme = appareils.filter(a => plat(p.alt).includes(plat(a.nom).split(' ')[0]));
    t.ok(appareils.length > 0 ? nomme.length === 0 : true,
      `${nom} : texte alternatif sans le nom du mode Schéma (${appareils.map(a => a.nom).join(', ') || 'absent du mode Schéma'})${nomme.length ? ' — révèle : ' + nomme.map(a => a.nom).join(', ') : ''}`);
    const legende = legendeCouleurs(dessin);
    t.ok(p.couleurs.length ? p.couleurs.every(([c, partie]) => legende.includes(`ech-${c}`) && legende.includes(partie)) : legende === '',
      `${nom} : légende des couleurs tirée de la photo (${p.couleurs.length ? p.couleurs.map(c => c[1]).join(', ') : 'aucune, rien sous l\'image'})`);
  }
  // Fiche du mode Schéma sous la photo d'une ampoule à incandescence : elle ne parle plus de LED (relecture du 2026-12-17).
  const lampe = APPAREILS.find(a => a.id === 'lampe');
  t.ok(PHOTOS[lampe.materiel]?.nom === 'Lampe à incandescence' && lampe.nom === PHOTOS[lampe.materiel].nom
    && /filament/.test(lampe.fonction) && !/\bLEDs?\b|diode/i.test(lampe.fonction) && !/\bDEL\b/.test(lampe.fonction),
    'mode Schéma : la fiche « Lampe » décrit l\'ampoule à incandescence de la photo (nom, filament), sans LED');
  // Un dessin légendé dont la photo ne montre pas ces couleurs (témoin rouge du disjoncteur) : sa légende disparaît avec lui.
  const perdues = entrees.filter(([d, p]) => IMAGES_COULEURS[d] && !p.couleurs.length).map(([d]) => d);
  t.ok(perdues.length === 1 && perdues.every(d => legendeCouleurs(d) === ''), `légende de la photo, pas du dessin : ${perdues.map(d => d.replace('img/reco/', '')).join(', ')}`);
  t.ok(!PHOTOS['img/reco/mat-capteur.svg'] && !PHOTOS['img/reco/mat-cadenas.svg'],
    'le détecteur et le cadenas de consignation gardent leur dessin (photos à prendre par le porteur)');
  // Relecture du 2026-12-17 : une photo qui contredirait une question de sécurité garde le dessin (multimètre à 600 V et
  // pointes nues face à « CAT III 1000 V » ; contrôleur d'isolement réglé sur 1000 V face aux 500 V enseignés).
  t.ok(!PHOTOS['img/reco/mat-multimetre.svg'] && !PHOTOS['img/reco/mat-megohmmetre.svg']
    && sourceVisuel('img/reco/mat-megohmmetre.svg') === 'img/reco/mat-megohmmetre.svg' && legendeCouleurs('img/reco/mat-megohmmetre.svg').includes(IMAGES_COULEURS['img/reco/mat-megohmmetre.svg'][0][1]),
    'le multimètre et le contrôleur d\'isolement gardent leur dessin, et le contrôleur sa légende des couleurs (photos à prendre en atelier)');

  // Une question en révision, seule à réviser : on sait laquelle s'affiche.
  const reviser = (p, id) => p.addInitScript(id => {
    if (sessionStorage.getItem('prepare')) return;
    sessionStorage.setItem('prepare', '1');
    const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
    e.stats = { reco: { sessions: 1, meilleurScore: 5, derniereSession: 1, elements: { [id]: { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: Date.now() - 864e5 } } } };
    localStorage.setItem('elec-learning:v1', JSON.stringify(e));
  }, id);

  const au = PHOTOS['img/reco/mat-arret-urgence.svg'];
  for (const schema of ['dark', 'light']) {
    const nomTheme = schema === 'dark' ? 'sombre' : 'clair';
    t.section(`P2 · Question avec sa photo, téléphone en ${nomTheme}`);
    {
      const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: schema });
      await reviser(p, 'reco-au-categorie');
      await p.goto(U + '#/entrainement/reco?revision=1'); await p.waitForSelector('.reco-visuel img');
      await p.evaluate(() => new Promise(r => { const i = document.querySelector('.reco-visuel img'); i.complete ? r() : (i.onload = i.onerror = r); }));
      await attendreAnimations(p);
      const vu = await p.evaluate(() => {
        const pl = document.querySelector('.reco-visuel .planche'), i = pl.querySelector('img'), b = i.getBoundingClientRect(), s = getComputedStyle(pl);
        return { photo: pl.classList.contains('photo'), src: i.getAttribute('src'), alt: i.alt, l: i.naturalWidth, h: i.naturalHeight,
          ratio: b.width / b.height, largeur: b.width, place: pl.getBoundingClientRect().width, fond: s.backgroundColor, rayon: s.borderRadius, bord: s.borderTopWidth };
      });
      t.ok(vu.photo && vu.src === au.src && vu.alt === au.alt, `arrêt d'urgence : la photo s'affiche, avec son texte alternatif (« ${vu.alt.slice(0, 40)}… »)`);
      t.ok(vu.l === 800 && vu.h === 500, `photo décodée en ${vu.l} × ${vu.h} px (800 × 500 attendus)`);
      t.ok(Math.abs(vu.ratio - 1.6) < 0.02 && vu.largeur >= vu.place - 4.5, `emplacement 16:10 (${vu.ratio.toFixed(3)}) sur toute la largeur de la planche`);
      t.ok(vu.fond === 'rgb(240, 240, 236)' && vu.rayon === '18px' && vu.bord === '2px', `fond #F0F0EC, rayon 18 px et bordure 2 px en ${nomTheme} (${vu.fond}, ${vu.rayon}, ${vu.bord})`);
      const legende = net(await p.textContent('.legende-couleurs'));
      t.ok(au.couleurs.every(([, partie]) => legende.includes(partie)) && await p.locator('.legende-couleurs .echantillon').count() === au.couleurs.length,
        `légende des couleurs de la photo sous l'image (« ${legende} »)`);
      t.ok(p.erreurs.length === 0, 'aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
      await contexte.close();
    }
    {
      const { contexte, page: p } = await nouvellePage(navigateur, { colorScheme: schema });
      await reviser(p, 'reco-capteur-3fils');
      await p.goto(U + '#/entrainement/reco?revision=1'); await p.waitForSelector('.reco-visuel img');
      const vu = await p.evaluate(() => { const pl = document.querySelector('.reco-visuel .planche'), i = pl.querySelector('img'); return { photo: pl.classList.contains('photo'), src: i.getAttribute('src'), alt: i.alt }; });
      t.ok(!vu.photo && vu.src === 'img/reco/mat-capteur.svg' && vu.alt === 'Image à identifier', `question sans photo : le dessin reste (${vu.src})`);
      await contexte.close();
    }
  }

  t.section('P2 bis · Mode Schéma : symboles dessinés, photos côté aspect réel');
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.goto(U + '#/entrainement/schema?vue=catalogue'); await p.waitForSelector('.catalogue img', { state: 'attached' });
    const imgs = await p.$$eval('.catalogue img', l => l.map(i => ({ src: i.getAttribute('src'), alt: i.alt })));
    const symboles = imgs.filter(i => i.alt.startsWith('Symbole')), aspects = imgs.filter(i => i.alt.startsWith('Aspect réel'));
    const attendues = APPAREILS.filter(a => PHOTOS[a.materiel]).map(a => PHOTOS[a.materiel].src);
    t.ok(symboles.length > 0 && symboles.every(i => /^img\/reco\/sym-[a-z0-9-]+\.svg$/.test(i.src)),
      `catalogue : les ${symboles.length} symboles restent des dessins normalisés (sym-*.svg)`);
    t.ok(attendues.length === 6 && attendues.every(s => aspects.some(i => i.src === s)) && aspects.every(i => i.src.startsWith('img/photos/') ? attendues.includes(i.src) : /^img\/reco\/mat-/.test(i.src)),
      `catalogue : ${attendues.length} photos du côté « Aspect réel », les autres appareils gardent leur dessin`);
    t.ok(p.erreurs.length === 0, 'catalogue : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  t.section('P3 · Page Crédits, depuis le Carnet');
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.goto(U + '#/profil'); await p.waitForSelector('.a-propos a[href="#/credits"]');
    await p.click('.a-propos a[href="#/credits"]'); await p.waitForSelector('.liste-credits');
    t.ok(net(await p.textContent('h1, .frontispice')).includes('Crédits'), 'le lien « Crédits des photos » du Carnet ouvre la page Crédits');
    const credits = await p.$$eval('.credit', ls => ls.map(l => ({
      texte: l.textContent.replace(/\s+/g, ' '), liens: [...l.querySelectorAll('a')].map(a => ({ href: a.getAttribute('href'), cible: a.target, rel: a.rel, texte: a.textContent.trim() })),
      src: l.querySelector('img').getAttribute('src'), alt: l.querySelector('img').getAttribute('alt')
    })));
    t.ok(credits.length === entrees.length, `${credits.length} crédits listés (${entrees.length} photos)`);
    const manque = entrees.filter(([, ph]) => {
      const c = credits.find(x => x.src === ph.src);
      const lien = lienLicence(ph.licence);
      return !c || !c.texte.includes(ph.nom) || !c.texte.includes(ph.auteur) || !c.texte.includes(ph.licence) || !c.texte.includes(ph.retouche) || c.alt !== ''
        || !c.liens.some(a => a.href === ph.source) || lien && !c.liens.some(a => a.href === lien && a.texte === ph.licence)
        || c.liens.some(a => a.cible !== '_blank' || !a.rel.includes('noopener'));
    }).map(([, ph]) => ph.nom);
    t.ok(manque.length === 0, `chaque crédit : nom, auteur, licence et son lien, page Commons, retouche, vignette décorative (alt vide), liens dans un nouvel onglet${manque.length ? ' — incomplets : ' + manque.join(', ') : ''}`);
    const dims = await p.evaluate(srcs => Promise.all(srcs.map(s => new Promise(r => { const i = new Image(); i.onload = () => r(`${i.naturalWidth}x${i.naturalHeight}`); i.onerror = () => r('erreur'); i.src = s; }))), entrees.map(([, ph]) => ph.src));
    t.ok(dims.every(d => d === '800x500'), `les ${dims.length} photos se décodent en 800 × 500 px (${[...new Set(dims)].join(', ')})`);
    const retour = await p.isVisible('#retour');
    if (retour) { await p.click('#retour'); await p.waitForURL(/#\/(?!credits)/); }
    t.ok(retour && p.url().endsWith('#/profil'), `« Retour » ramène au Carnet (${p.url().split('#')[1] ?? 'pas de bouton'})`);
    t.ok(p.erreurs.length === 0, 'page Crédits : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }
}
