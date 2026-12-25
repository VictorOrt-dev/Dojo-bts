// D5. Accueil du grand débutant (audit du 6 décembre 2026) : une seule carte en tête, son bouton visible sans défiler,
// un seul compteur, tout le reste sous « Tout voir », replié à chaque visite ; incohérences du premier accueil levées.
// Les autres profils gardent l'accueil complet.

import { nouvellePage, attendreAnimations, chargerPlaywright } from './outils.mjs';

const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();

// Le socle joué au doigt, sans faute : les 4 gestes des piliers, puis les 3 questions du mini-quiz, jusqu'au bilan.
async function jouerSocle(p) {
  await p.waitForSelector('.socle-jeu');
  for (const geste of ['[data-source="prise"]', '#socle-interrupteur', '[data-u="230"]', '[data-conducteur="neutre"]']) { await p.click(geste); await p.click('#socle-suivant'); }
  await p.waitForSelector('[data-choix]');
  for (let i = 0; i < 3; i++) {
    if (i) await p.click('#socle-question-suivante');
    await p.click('[data-choix="0"]'); await p.waitForSelector('.est-juste');
  }
  await p.click('#socle-question-suivante'); await p.waitForSelector('.bilan-socle');
}

// Les compteurs repliés sous « Tout voir » : objectif du jour, série, nombre de séances.
const compteurs = p => p.evaluate(() => ({
  objectif: document.querySelector('.tuile-objectif .anneau')?.textContent.replace(/\s+/g, ''),
  serie: document.querySelector('.tuile-serie .tuile-titre')?.textContent.trim(),
  seances: [...document.querySelectorAll('.rang-chiffres div')].find(d => d.querySelector('dt')?.textContent === 'Séances')?.querySelector('dd')?.textContent.trim()
}));

export default async function ({ t, url: U, navigateur }) {
  t.section('D5. Accueil du grand débutant (audit du 6 décembre) : une carte, un bouton visible sans défiler, un seul compteur, « Tout voir » replié');

  // Le vrai premier lancement : sas → « Grand débutant » → socle joué sans faute → « Commencer mon parcours ».
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: null });
    await p.goto(U); await p.waitForSelector('#sas .mode-profil');
    await p.click('[data-profil="debutant"]'); await jouerSocle(p);
    const bilan = net(await p.textContent('.bilan-message'));
    await p.click('a:has-text("Commencer mon parcours")'); await p.waitForSelector('.prochaine'); await attendreAnimations(p);

    const vu = await p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true });
      const barre = document.querySelector('.tabbar').getBoundingClientRect().height;
      const go = document.querySelector('#vue .prochaine .prochaine-go').getBoundingClientRect();
      return {
        cartes: [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .lacune, #vue .carte-reprise')].filter(visible).map(e => e.className.split(' ')[0]),
        bouton: go.top >= 0 && go.bottom <= innerHeight - barre,
        compteurs: [...document.querySelectorAll('#vue .anneau, #vue .etoiles, #vue .tuile, #vue .rang-chiffres, #vue .prochaine-etape > span:not(.prochaine-jauge), #vue .mode-record')]
          .filter(e => visible(e) && (e.textContent.trim() || e.matches('.anneau, .etoiles'))).map(e => e.className.split(' ')[0] || e.parentElement.className.split(' ')[0]),
        manque: [...document.querySelectorAll('#vue .prochaine-manque')].filter(visible).map(e => e.textContent.replace(/\s+/g, ' ').trim()),
        jauge: !!document.querySelector('#vue .prochaine .prochaine-jauge'),
        mots: document.getElementById('vue').innerText.split(/\s+/).filter(m => /[\p{L}\p{N}]/u.test(m)).length
      };
    });
    t.ok(vu.cartes.join() === 'prochaine' && vu.bouton,
      `premier accueil du grand débutant, après le socle : une seule carte en tête (${vu.cartes.join(', ')}), son bouton « Commencer » visible sans défiler sur un iPhone 13`);
    t.ok(vu.compteurs.length === 0 && vu.manque.length === 1 && /^Pour maîtriser : \d+\/\d+ questions vues · 0\/2 séances réussies$/.test(vu.manque[0]) && vu.jauge && vu.mots <= 80,
      `un seul compteur visible : « ${vu.manque[0]} », sous sa jauge ; ni étoiles, ni anneaux, ni ligne en double (${vu.mots} mots à l'écran)`
      + (vu.compteurs.length ? ' — en trop : ' + vu.compteurs.join(', ') : ''));

    const repli = await p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true });
      const d = document.querySelector('#vue details.tout-voir');
      const dedans = ['.tableau-jour', '.progression-accueil', '.carte-rang', '.blocs-parcours', '.modes', '.notice']
        .map(s => ({ s, n: d ? d.querySelectorAll(s).length : 0, vu: d ? [...d.querySelectorAll(s)].some(visible) : true }));
      return { existe: !!d, ouvert: !!d?.open, dedans, resume: d?.querySelector('summary')?.textContent.replace(/\s+/g, ' ').trim() ?? '' };
    });
    t.ok(repli.existe && !repli.ouvert && repli.dedans.every(x => x.n >= 1 && !x.vu) && repli.dedans.find(x => x.s === '.notice').n === 2 && /^Tout voir/.test(repli.resume),
      '« Tout voir », replié : la journée, la progression, le rang, les 3 blocs, l\'entraînement libre et les 2 notices y sont, rien de perdu ni d\'affiché'
      + (repli.dedans.some(x => !x.n || x.vu) ? ' — ' + repli.dedans.filter(x => !x.n || x.vu).map(x => x.s).join(', ') : ''));

    await p.click('.tout-voir > summary'); await p.waitForSelector('.tout-voir .blocs-parcours', { state: 'visible' });
    const ouvert = await compteurs(p);
    t.ok(bilan === 'Mini-quiz sans faute.' && ouvert.objectif === '1/2' && ouvert.serie === 'Série : 1 jour' && ouvert.seances === '1',
      `fin du socle sans faute : « ${bilan} » (plus « Socle validé » à côté de « Socle commun 0/7 ») ; le socle compte comme une séance : objectif ${ouvert.objectif}, « ${ouvert.serie} », séances ${ouvert.seances}`);

    await p.goto(U + '#/profil'); await p.waitForSelector('.section-lexique');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
    t.ok(await p.locator('.tout-voir').count() === 1 && !(await p.$eval('.tout-voir', d => d.open)), '« Tout voir » ouvert, puis retour à l\'accueil : de nouveau replié (fermé à chaque visite)');

    // Le socle se rejoue (raccourci des blocs, page Profil) : une deuxième fin le même jour ne compte pas une deuxième
    // séance, sinon « Objectif 2/2 » côtoierait « Séances 1 ».
    await p.goto(U + '#/entrainement/socle'); await jouerSocle(p);
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
    await p.click('.tout-voir > summary'); await p.waitForSelector('.tout-voir .tableau-jour', { state: 'visible' });
    const rejoue = await compteurs(p);
    t.ok(rejoue.objectif === '1/2' && rejoue.seances === '1',
      `socle rejoué le même jour : pas de deuxième séance comptée (objectif ${rejoue.objectif}, séances ${rejoue.seances}), objectif et compteur « Séances » d'accord`);
    t.ok(p.erreurs.length === 0, 'accueil du grand débutant : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // Petit écran de 4 pouces (320 × 568) : le bouton de la carte reste visible sans défiler.
  {
    const { devices } = chargerPlaywright();
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: null, ...devices['iPhone SE'] });
    await p.goto(U); await p.waitForSelector('#sas .mode-profil');
    await p.click('[data-profil="debutant"]'); await jouerSocle(p);
    await p.click('a:has-text("Commencer mon parcours")'); await p.waitForSelector('.prochaine'); await attendreAnimations(p);
    const m = await p.evaluate(() => {
      const barre = document.querySelector('.tabbar').getBoundingClientRect().height;
      const go = document.querySelector('#vue .prochaine .prochaine-go').getBoundingClientRect();
      return { ecran: `${innerWidth}×${innerHeight}`, utile: Math.round(innerHeight - barre), bas: Math.round(go.bottom), visible: go.top >= 0 && go.bottom <= innerHeight - barre };
    });
    t.ok(m.ecran === '320×568' && m.visible, `écran de 4 pouces (${m.ecran}) : bouton « Commencer » visible sans défiler (bas à ${m.bas} px, zone utile ${m.utile} px)`);
    await contexte.close();
  }

  // Socle quitté en route (ou pas encore commencé) : une seule carte, celle du socle ; « Ta prochaine séance » passe sous
  // « Tout voir » (décision du porteur, 10 décembre).
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.carte-socle'); await attendreAnimations(p);
    const s = await p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true });
      const barre = document.querySelector('.tabbar').getBoundingClientRect().height;
      const socle = document.querySelector('#vue .carte-socle').getBoundingClientRect();
      const seance = document.querySelector('#vue .tout-voir .prochaine');
      return {
        cartes: [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .lacune, #vue .carte-reprise')].filter(visible).map(e => e.className.split(' ')[0]),
        socleVu: socle.top >= 0 && socle.bottom <= innerHeight - barre,
        seanceRepliee: !!seance && !visible(seance) && document.querySelectorAll('#vue .prochaine').length === 1,
        resume: document.querySelector('.tout-voir summary').textContent.replace(/\s+/g, ' ').trim()
      };
    });
    t.ok(s.cartes.join() === 'carte-socle' && s.socleVu && s.seanceRepliee && /Ta prochaine séance/.test(s.resume),
      `socle à faire : une seule carte en tête, celle du socle (${s.cartes.join(', ')}), visible sans défiler ; « Ta prochaine séance » repliée sous « Tout voir », annoncée dans son résumé`);
    t.ok(p.erreurs.length === 0, 'socle à faire : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // Socle sauté mais une séance déjà faite, ici hors parcours (un dépannage de S05), avec des erreurs à réviser : le socle
  // garde la tête, seul ; « Ta prochaine séance » (S01, l'ordre du parcours, pas S05) et la révision passent sous « Tout
  // voir », toujours accessibles (décision du porteur, 16 décembre, qui remplace celle du 10 : le socle d'abord).
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.addInitScript(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      const ids = ['sym-contact-no', 'sym-contact-nf', 'sym-bobine', 'sym-moteur', 'sym-fusible', 'sym-voyant', 'sym-transfo', 'mat-disjoncteur-modulaire'];
      e.stats = { reco: { sessions: 1, meilleurScore: 6, derniereSession: 1, elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1 }])) },
        depannage: { sessions: 1, meilleurScore: 1, derniereSession: 1, elements: { 'differentiel-heures-creuses': { essais: 1, reussites: 1 } } } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.carte-socle'); await attendreAnimations(p);
    const c = await p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true });
      const barre = document.querySelector('.tabbar').getBoundingClientRect().height;
      const socle = document.querySelector('#vue .carte-socle').getBoundingClientRect();
      const seance = document.querySelector('#vue .tout-voir .prochaine');
      return {
        cartes: [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .lacune, #vue .carte-reprise')].filter(visible).map(e => e.className.split(' ')[0]),
        bouton: socle.top >= 0 && socle.bottom <= innerHeight - barre,
        seanceRepliee: !!seance && !visible(seance) && document.querySelectorAll('#vue .prochaine').length === 1,
        seanceHref: seance?.getAttribute('href') ?? '',
        revisionRepliee: !!document.querySelector('#vue .tout-voir .carte-revision'),
        resume: document.querySelector('.tout-voir summary').textContent.replace(/\s+/g, ' ').trim()
      };
    });
    t.ok(c.cartes.join() === 'carte-socle' && c.bouton && c.seanceRepliee && c.revisionRepliee && /m=S01/.test(c.seanceHref) && /révision du jour, ta prochaine séance/i.test(c.resume),
      `socle sauté, séances faites hors parcours, erreurs à revoir : le socle seul en tête (${c.cartes.join(', ')}), visible ; la séance (${c.seanceHref}, S01, pas S05) et la révision repliées sous « Tout voir », annoncées (« ${c.resume} »)`);
    // Une série quittée en route, socle toujours à faire : le socle garde la tête, la série reste reprenable sous « Tout voir ».
    await p.goto(U + '#/entrainement/reco?n=1');
    for (let i = 0; i < 3; i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.carte-socle'); await attendreAnimations(p);
    const r = await p.evaluate(() => ({
      tete: [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .carte-reprise')].filter(e => e.checkVisibility()).map(e => e.className.split(' ')[0]).join(),
      reprise: document.querySelectorAll('#vue .tout-voir .carte-reprise').length,
      resume: document.querySelector('.tout-voir summary').textContent.replace(/\s+/g, ' ').trim()
    }));
    t.ok(r.tete === 'carte-socle' && r.reprise === 1 && /ta série à reprendre/i.test(r.resume),
      `socle à faire et une série quittée en route : le socle en tête (${r.tete}), la série reprenable sous « Tout voir » (${r.reprise}), annoncée (« ${r.resume} »)`);
    await contexte.close();
  }

  // La première fin du socle fait comme une séance ordinaire (xp.noterSession) : félicitations si elle atteint l'objectif
  // du jour, insignes attribués aussitôt (remarques de Sourcery sur la PR #14). Objectif réglé à 1 séance, 4 jours déjà
  // atteints : le socle atteint l'objectif et fait gagner « Objectif tenu » (5 jours).
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.addInitScript(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.objectif = { quotidien: 1, atteints: ['2026-01-05', '2026-01-06', '2026-01-07', '2026-01-08'] };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.goto(U + '#/entrainement/socle'); await jouerSocle(p);
    // Les deux bandeaux apparaissent et disparaissent seuls : on les guette en même temps.
    const [texte, insigne] = await Promise.all(['.felicitation', '.insigne-obtenu']
      .map(s => p.waitForSelector(s, { timeout: 6000 }).then(el => el.textContent()).catch(() => null)));
    const e = await p.evaluate(() => JSON.parse(localStorage.getItem('elec-learning:v1')));
    t.ok(net(texte) === 'Objectif du jour atteint : 1 séance. Bien joué.' && e.objectif.atteints.length === 5 && !!e.badges?.['objectif-tenu'] && /Objectif tenu/.test(insigne ?? ''),
      `fin du socle qui atteint l'objectif du jour : félicitation « ${net(texte) || 'absente'} », insigne « Objectif tenu » attribué et annoncé (${e.badges?.['objectif-tenu'] ? 'oui' : 'non'}, ${insigne ? 'annoncé' : 'pas annoncé'})`);
    await contexte.close();
  }

  // Grand débutant qui a déjà fait une séance, avec une erreur à réviser, puis une série quittée en route : rien n'est
  // perdu sur l'accueil, la série se reprend d'un toucher.
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.addInitScript(() => {
      if (sessionStorage.getItem('accueil:prepare')) return;
      sessionStorage.setItem('accueil:prepare', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.socle = { fait: true, score: 3, date: Date.now() - 2 * 86_400_000 };
      e.stats = { reco: { sessions: 1, meilleurScore: 6, derniereSession: Date.now() - 86_400_000,
        elements: { 'reco-pv-sectionneur': { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1 } } } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    // Trois questions de reconnaissance (« Je ne sais pas encore »), puis retour à l'accueil.
    await p.goto(U + '#/entrainement/reco?n=1');
    for (let i = 0; i < 3; i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .carte-reprise', { state: 'attached' }); await attendreAnimations(p);
    const r = await p.evaluate(() => ({
      reprise: [...document.querySelectorAll('#vue .carte-reprise')].map(e => e.textContent.replace(/\s+/g, ' ').trim()),
      revision: document.querySelectorAll('#vue a[href="#/entrainement/revision"], #vue a[href*="?revision=1"]').length
    }));
    await p.click('#vue .carte-reprise'); await p.waitForSelector('.choix-btn');
    const chiffres = net(await p.textContent('.session-chiffres'));
    t.ok(r.reprise.length === 1 && /Reconnaissance · niveau I/.test(r.reprise[0]) && /(^|\D)3\/10(\D|$)/.test(r.reprise[0]) && r.revision >= 1 && /^Question 04\/10/.test(chiffres),
      `débutant, une série quittée et une erreur à réviser : la carte « À reprendre » (${r.reprise[0] ?? 'absente'}) et un lien vers la révision sont sur l'accueil ; un toucher reprend la série (« ${chiffres.slice(0, 14)} »)`);
    await contexte.close();
  }

  // Une seule carte en tête, toujours la plus urgente (décision du porteur, 10 décembre) : une série quittée en route (la
  // plus récente), sinon la révision du jour, sinon la prochaine séance (ou le socle tant qu'aucune séance n'est faite).
  // Les autres passent sous « Tout voir », annoncées dans son résumé.
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.addInitScript(() => {
      if (sessionStorage.getItem('accueil:prepare')) return;
      sessionStorage.setItem('accueil:prepare', '1');
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.socle = { fait: true, score: 3, date: Date.now() - 2 * 86_400_000 };
      // 8 erreurs dues : la séance calculée par progression.js serait elle-même la révision ; la carte de la séance doit
      // proposer le module, sans doublon de la révision.
      const ids = ['sym-contact-no', 'sym-contact-nf', 'sym-bobine', 'sym-moteur', 'sym-fusible', 'sym-voyant', 'sym-transfo', 'mat-disjoncteur-modulaire'];
      e.stats = { reco: { sessions: 1, meilleurScore: 6, derniereSession: Date.now() - 86_400_000,
        elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 0, recents: '0', boite: 1, revoir: 1 }])) } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    const lireAccueil = () => p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true });
      const barre = document.querySelector('.tabbar').getBoundingClientRect().height;
      const nom = e => e.classList[e.classList.length - 1];
      const cartes = [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .lacune, #vue .carte-reprise, #vue .rappel-revision')].filter(visible);
      const b = cartes[0]?.getBoundingClientRect();
      const d = document.querySelector('#vue details.tout-voir');
      return {
        cartes: cartes.map(nom), texte: cartes[0]?.textContent.replace(/\s+/g, ' ').trim() ?? '',
        entiere: !!b && b.top >= 0 && b.bottom <= innerHeight - barre,
        replies: d ? [...d.querySelectorAll('.carte-socle, .prochaine, .carte-revision, .carte-reprise')].map(e => nom(e) + (visible(e) ? ' (visible)' : '')) : [],
        revisions: document.querySelectorAll('#vue a[href="#/entrainement/revision"], #vue a[href*="?revision=1"]').length,
        prochaines: document.querySelectorAll('#vue .prochaine').length,
        lacune: !!d?.querySelector('.lacune'),
        resume: d?.querySelector('.tout-voir-detail')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
      };
    });

    // 1. Révision due, aucune série en cours : la révision en tête, la séance du module sous « Tout voir ».
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .carte-revision'); await attendreAnimations(p);
    const a = await lireAccueil();
    t.ok(a.cartes.join() === 'carte-revision' && /À réviser/.test(a.texte) && /Révision du jour : 5 questions/.test(a.texte) && !/8/.test(a.texte) && a.entiere
        && a.replies.length === 1 && /^prochaine-(decouverte|en-cours)$/.test(a.replies[0]) && a.revisions === 1 && a.prochaines === 1
        && a.resume === `Ta prochaine séance, ${a.lacune ? 'ton point faible repéré, ' : ''}ta journée, ta progression, le parcours en 3 blocs, l'entraînement libre`,
      `erreurs à revoir, rien à reprendre : une seule carte en tête, la révision (${a.cartes.join(', ')}), entière sans défiler ; la séance du module repliée (${a.replies.join(', ')}), seul « .prochaine » de l'accueil, sans doublon de la révision ; résumé « ${a.resume} »`);
    await p.click('#vue .carte-revision'); await p.waitForSelector('.choix-btn');

    // 2. Deux séries quittées en route (reconnaissance, puis calculs) : la plus récente en tête, tout le reste replié.
    await p.goto(U + '#/entrainement/reco?n=1');
    for (let i = 0; i < 3; i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.goto(U + '#/entrainement/calcul?n=2'); await p.waitForSelector('.exercice');
    await p.click('#je-ne-sais-pas'); await p.click('#suivant');
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .carte-reprise'); await attendreAnimations(p);
    const b = await lireAccueil();
    t.ok(b.cartes.join() === 'carte-reprise' && /Calculs/.test(b.texte) && b.entiere
        && b.replies.join() === 'carte-reprise,carte-revision,' + b.replies[2] && /^prochaine-(decouverte|en-cours)$/.test(b.replies[2])
        && b.resume === `Ton autre série à reprendre, ta révision du jour, ta prochaine séance, ${b.lacune ? 'ton point faible repéré, ' : ''}ta journée, ta progression, le parcours en 3 blocs, l'entraînement libre`,
      `deux séries quittées et des erreurs à revoir : en tête, la série la plus récente seule (« ${b.texte.slice(0, 40)}… »), entière sans défiler ; repliées : ${b.replies.join(', ')} ; résumé « ${b.resume} »`);
    await p.click('#vue .carte-reprise'); await p.waitForSelector('.exercice');
    t.ok(net(await p.textContent('.session-chiffres')).startsWith('Question 02/10') && p.erreurs.length === 0,
      'un toucher sur la carte en tête reprend les calculs à la question 2 ; aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
    await contexte.close();
  }

  // Point faible repéré (guidage.js), une séance faite, rien à réviser : la séance en tête, le point faible sous « Tout voir »,
  // annoncé dans son résumé.
  {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: 'debutant' });
    await p.addInitScript(() => {
      const e = JSON.parse(localStorage.getItem('elec-learning:v1'));
      e.socle = { fait: true, score: 3, date: Date.now() - 2 * 86_400_000 };
      e.stats = { calcul: { sessions: 2, meilleurScore: 4, derniereSession: Date.now() - 86_400_000, niveaux: {}, elements: {
        triphase: { essais: 4, reussites: 1 }, intensite: { essais: 4, reussites: 2 }, couplage: { essais: 3, reussites: 1 }, ohm: { essais: 5, reussites: 5 } } } };
      localStorage.setItem('elec-learning:v1', JSON.stringify(e));
    });
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .lacune', { state: 'attached' }); await attendreAnimations(p);
    const l = await p.evaluate(() => {
      const visible = e => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true, opacityProperty: true });
      const d = document.querySelector('#vue details.tout-voir');
      return {
        cartes: [...document.querySelectorAll('#vue .carte-socle, #vue .prochaine, #vue .carte-revision, #vue .lacune, #vue .carte-reprise')].filter(visible).map(e => e.className.split(' ')[0]),
        lacunes: document.querySelectorAll('#vue .lacune').length, replie: !!d?.querySelector('.lacune') && !d.open,
        resume: d?.querySelector('.tout-voir-detail')?.textContent.replace(/\s+/g, ' ').trim() ?? ''
      };
    });
    t.ok(l.cartes.join() === 'prochaine' && l.lacunes === 1 && l.replie
        && l.resume === 'Ton point faible repéré, ta journée, ta progression, le parcours en 3 blocs, l\'entraînement libre' && p.erreurs.length === 0,
      `point faible repéré : la séance seule en tête (${l.cartes.join(', ')}), le point faible replié sous « Tout voir » et annoncé dans le résumé (« ${l.resume} »)`);
    await contexte.close();
  }

  // Profil « en formation » : l'accueil complet, à la maquette du porteur (2026-12-16) : pastilles sous le salut, carte
  // vedette avec le module en circuit et une seule ligne de compteurs, « Ton parcours », la carte du banc, rien de replié.
  // Avant : devise, étoiles et seconde ligne de progression sur la carte (retirées par la maquette).
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.goto(U + '#/entrainement'); await p.waitForSelector('.prochaine');
    const f = await p.evaluate(() => ({
      toutVoir: document.querySelectorAll('.tout-voir').length, devise: !!document.querySelector('.salut .devise'),
      grille: !!document.querySelector('.accueil-grille .accueil-principal .prochaine'), etoiles: !!document.querySelector('.prochaine .etoiles'),
      etape: !!document.querySelector('.prochaine-etape > span:not(.prochaine-jauge)'),
      pastilles: [...document.querySelectorAll('.salut-pastilles > *')].map(e => e.textContent.trim()),
      noeuds: document.querySelectorAll('.prochaine .prochaine-jauge .borne').length,
      manque: document.querySelectorAll('.prochaine .prochaine-manque').length,
      parcours: [...document.querySelectorAll('.progression-accueil .parcours-noeud')].map(e => [...e.children].map(c => c.textContent.trim()).join(' ')),
      banc: document.querySelector('.accueil-principal .carte-banc')?.getAttribute('href')
    }));
    t.ok(f.toutVoir === 0 && !f.devise && f.grille && !f.etoiles && !f.etape && f.noeuds === 12 && f.manque === 1
        && f.pastilles.join(' | ') === 'En formation | 0 XP' && f.parcours.length === 5 && f.parcours[0] === 'S01 En cours' && f.banc === '#/entrainement/banc',
      `profil en formation : accueil de la maquette (pastilles « ${f.pastilles.join(' | ')} », carte vedette en grille avec ${f.noeuds} nœuds et une ligne de compteurs, sans étoiles ni devise ; « Ton parcours » : ${f.parcours.join(', ')} ; carte du banc ; pas de « Tout voir »)`);
    await contexte.close();
  }

  // Profil « en formation », séance quittée en route (parcours d'avocat-debutant, 2026-12-16) : la carte « À reprendre »
  // vient sous la carte vedette, dont le bouton reste visible sans défiler. Avant : au-dessus, le bouton passait sous la
  // barre d'onglets sur iPhone 13.
  {
    const { contexte, page: p } = await nouvellePage(navigateur);
    await p.goto(U + '#/entrainement/reco?m=S01');
    for (let i = 0; i < 3; i++) { await p.click('#je-ne-sais-pas'); await p.click('#suivant'); }
    await p.goto(U + '#/entrainement'); await p.waitForSelector('#vue .carte-reprise'); await attendreAnimations(p);
    const r = await p.evaluate(() => {
      const cartes = [...document.querySelectorAll('#vue .prochaine, #vue .carte-reprise')].map(e => e.className.split(' ')[0]);
      const go = document.querySelector('.prochaine-go').getBoundingClientRect(), barre = document.querySelector('.tabbar').getBoundingClientRect();
      return { cartes, bas: Math.round(go.bottom), barre: Math.round(barre.top) };
    });
    t.ok(r.cartes.join() === 'prochaine,carte-reprise' && r.bas <= r.barre,
      `en formation, une séance quittée : la carte vedette d'abord, « À reprendre » dessous (${r.cartes.join(', ')}) ; « Commencer la séance » visible sans défiler (bas à ${r.bas} px, barre à ${r.barre} px)`);
    await contexte.close();
  }
}
