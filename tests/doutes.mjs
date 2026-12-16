// D4 (audit du 6 décembre 2026 ; décisions du porteur, 10 décembre) : corrections pas encore validées par un formateur.
// Y1 (Node) : logique des doutes (doutes.js) et mention sous la correction (statuts.js).
// Y2 (navigateur) : notice montrée une seule fois, mention courte et « Signaler un doute », pastille discrète, liste du
// Carnet (« Copier la liste », copie à la main si le presse-papiers est refusé, « Retirer »), « Tout effacer ».

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage, attendreAnimations } from './outils.mjs';

const net = x => String(x ?? '').replace(/[\s  ]+/g, ' ').trim();
const CLE_DOUTES = 'elec-learning:doutes';

export default async function ({ t, url: U, navigateur }) {
  t.section('Y1. Doutes signalés : liste propre, sans doublon, bornée ; texte à copier ; mention sous la correction');
  globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
  const D = await import('../js/doutes.js');
  const S = await import('../js/statuts.js');

  const vide = { notice: false, liste: [] };
  const memes = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  t.ok([null, undefined, 'x', 12, [], { liste: 'x' }, { notice: 'oui', liste: [] }].every(v => memes(D.normaliserDoutes(v), vide)),
    'valeur illisible (absente, texte, nombre, tableau, liste qui n\'en est pas une, notice qui n\'est pas true) : aucune liste, notice à montrer');
  const sale = D.normaliserDoutes({ notice: true, liste: [
    { cle: 'reco:a', titre: 'A', le: '2026-12-10' }, null, 'reco:b', { cle: 'Reco:b', le: '2026-12-10' }, { cle: 'reco', le: '2026-12-10' },
    { cle: 'reco:c', le: '2026-12-1' }, { cle: 'reco:d', le: '2026-99-99' }, { cle: 'reco:e', le: '2025-02-29' }, { cle: 'reco:a', titre: 'doublon', le: '2026-12-09' }, { cle: 'calcul:ohm', titre: 'x'.repeat(300), le: '2026-12-08' },
    { cle: 'panne:p1', titre: 42, le: '2026-12-07' }] });
  t.ok(sale.notice === true && sale.liste.map(x => x.cle).join() === 'reco:a,calcul:ohm,panne:p1' && sale.liste[0].titre === 'A'
      && sale.liste[1].titre.length === 200 && sale.liste[2].titre === '',
    `liste relue nettoyée : clés « mode:identifiant » et vraies dates AAAA-MM-JJ seules gardées (ni 2026-99-99 ni 2025-02-29), premier exemplaire d'un doublon, titre borné à 200 caractères (${sale.liste.map(x => x.cle).join(', ')})`);
  const nombreux = { liste: Array.from({ length: 250 }, (_, i) => ({ cle: `reco:q${i}`, titre: '', le: '2026-12-10' })) };
  t.ok(D.normaliserDoutes(nombreux).liste.length === D.DOUTES_MAX && D.DOUTES_MAX === 200, 'au plus 200 doutes gardés');

  let d = D.ajouterDoute(null, { cle: 'reco:a', titre: 'Reconnaissance : A', le: '2026-12-09' });
  d = D.ajouterDoute(d, { cle: 'calcul:ohm', titre: 'Calcul : loi d\'Ohm', le: '2026-12-10' });
  const avant = JSON.stringify(d);
  d = D.ajouterDoute(d, { cle: 'reco:a', titre: 'autre titre', le: '2026-12-11' });
  const refuses = [{ cle: 'pas une clé', le: '2026-12-10' }, { cle: 'reco:b', le: 'hier' }, { cle: 'reco:b', le: '2026-02-30' }, { cle: 42, le: '2026-12-10' }].map(x => D.ajouterDoute(d, x));
  t.ok(d.liste.map(x => x.cle).join() === 'calcul:ohm,reco:a' && JSON.stringify(d) === avant && refuses.every(x => memes(x, d)),
    'ajouter : le plus récent en tête ; un contenu déjà signalé n\'est pas ajouté deux fois (ni daté de nouveau) ; clé ou date invalide ignorée');
  const plein = D.ajouterDoute(nombreux, { cle: 'reco:neuf', le: '2026-12-11' });
  t.ok(plein.liste.length === 200 && plein.liste[0].cle === 'reco:neuf' && plein.liste.at(-1).cle === 'reco:q198',
    'liste pleine : le nouveau doute entre en tête, le plus ancien tombe');
  const retire = D.retirerDoute(d, 'reco:a');
  t.ok(retire.liste.map(x => x.cle).join() === 'calcul:ohm' && memes(D.retirerDoute(d, 'reco:inconnu'), d), 'retirer : seul le doute nommé part');
  t.ok(D.texteDoutes([]) === '' && D.texteDoutes(d.liste) === 'Doutes signalés dans Elec learning (2) :\n- 2026-12-10 · Calcul : loi d\'Ohm (calcul:ohm)\n- 2026-12-09 · Reconnaissance : A (reco:a)'
      && D.texteDoutes([{ cle: 'panne:p1', titre: '', le: '2026-12-01' }]).endsWith('- 2026-12-01 · panne:p1 (panne:p1)'),
    'texte à copier : un en-tête avec le nombre, une ligne par doute (date · titre (clé)), la clé à défaut de titre ; rien si la liste est vide');
  t.ok(D.attribut('a "b" <c> & d') === 'a &quot;b&quot; &lt;c&gt; &amp; d' && D.attribut(undefined) === '', 'attribut HTML échappé (guillemets, chevrons, esperluette)');

  const registre = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/statuts.json'), 'utf8')).elements;
  const cles = Object.keys(registre);
  t.ok(cles.every(cle => D.ajouterDoute(null, { cle, le: '2026-12-10' }).liste.length === 1),
    `les ${cles.length} clés du registre des statuts peuvent être signalées (aucune refusée par le filtre)`);
  S.definirStatuts({ ok: { pedagogique: { statut: 'valide', par: 'X', le: '2026-12-01' }, technique: { statut: 'valide', par: 'Y', le: '2026-12-02' } } });
  const note = S.noteCorrection('reco:x', { titre: 'Reconnaissance : « 30 mA » "x" <b>' });
  t.ok(S.noteCorrection('ok') === '' && note.includes('Correction à vérifier : pas encore validée par un formateur.') && !note.includes('font foi')
      && note.includes('<button type="button" class="signaler-doute" data-cle="reco:x" data-titre="Reconnaissance : « 30 mA » &quot;x&quot; &lt;b&gt;">Signaler un doute</button>'),
    'mention sous la correction : une ligne courte et « Signaler un doute » (clé et titre échappés) ; rien pour un contenu validé');
  const modes = { quiz: 'Reconnaissance', calcul: 'Calcul', panne: 'Cas de panne', banc: 'Banc', isolement: 'Isolement', schema: 'Schéma' };
  const sansTitre = Object.entries(modes).filter(([f, nom]) => !new RegExp(`noteCorrection\\([^)]*\\{ titre: \`${nom} : `).test(fs.readFileSync(path.join(RACINE, `js/${f}.js`), 'utf8')));
  t.ok(sansTitre.length === 0, `chaque correction (reconnaissance, calcul, cas de panne, banc, isolement, schéma) donne un titre lisible au doute${sansTitre.length ? ` — sans titre : ${sansTitre.map(([f]) => f).join(', ')}` : ''}`);
  S.definirStatuts(registre);

  // ---------------------------------------------------------------------------------------------------------------
  t.section('Y2. Notice une seule fois, « Signaler un doute », pastille discrète, liste du Carnet');
  const { contexte, page: p } = await nouvellePage(navigateur);
  // Les questions de niveau 1 qui ne sont pas « à vérifier » (en relecture depuis le 2026-12-11) sont marquées vues : la
  // première question tirée (jamais vue d'abord) est alors « à vérifier », quel que soit le tirage.
  const pasAVerifier = JSON.parse(fs.readFileSync(path.join(RACINE, 'data/reconnaissance.json'), 'utf8'))
    .filter(q => q.niveau === 1 && !S.badgeStatut(`reco:${q.id}`).includes('À vérifier')).map(q => q.id);
  await contexte.addInitScript(ids => {
    if (sessionStorage.getItem('elec-learning:test-doutes')) return;
    sessionStorage.setItem('elec-learning:test-doutes', '1');
    const e = JSON.parse(localStorage.getItem('elec-learning:v1') ?? '{}');
    e.stats = { reco: { sessions: 0, meilleurScore: 0, derniereSession: null, elements: Object.fromEntries(ids.map(id => [id, { essais: 1, reussites: 1 }])) } };
    localStorage.setItem('elec-learning:v1', JSON.stringify(e));
  }, pasAVerifier);
  p.on('dialog', x => x.accept());   // « Tout effacer ? »
  const doutes = () => p.evaluate(c => JSON.parse(localStorage.getItem(c) ?? 'null'), CLE_DOUTES);
  const repondre = async () => { await p.click('#je-ne-sais-pas'); await p.waitForSelector('.explication .note-statut'); };

  // Pastille discrète : petite, sans capitales ; fond neutre --surface-2 de la charte « Étincelle » (§ Pastilles), qui
  // remplace depuis l'étape 3 le contour sans fond de D4.
  await p.goto(U + '#/entrainement/reco?n=1'); await p.waitForSelector('.choix-btn:not([disabled])');
  const pastille = await p.evaluate(() => {
    const b = document.querySelector('.badge-statut'); const s = getComputedStyle(b);
    return { texte: b.textContent.trim(), fond: s.backgroundColor, casse: s.textTransform, taille: parseFloat(s.fontSize), hauteur: b.getBoundingClientRect().height };
  });
  t.ok(pastille.texte === 'À vérifier' && pastille.fond === 'rgb(240, 240, 236)' && pastille.casse === 'none' && pastille.taille === 12 && pastille.hauteur <= 22,
    `pastille discrète : « ${pastille.texte} », fond neutre de la charte (${pastille.fond}), sans capitales (${pastille.casse}), ${pastille.taille} px, ${Math.round(pastille.hauteur)} px de haut`);

  // Première correction non validée : la notice, une fois.
  await repondre(); await attendreAnimations(p);
  const premiere = await p.evaluate(() => {
    const n = document.querySelector('.explication .note-statut'); const b = n.querySelector('.signaler-doute');
    return { notices: document.querySelectorAll('.notice-statut').length, notice: n.querySelector('.notice-statut')?.textContent ?? '',
      ligne: n.querySelector('p:not(.notice-statut)')?.textContent ?? '', bouton: b?.textContent ?? '', hauteur: b?.getBoundingClientRect().height ?? 0,
      cle: b?.dataset.cle ?? '', titre: b?.dataset.titre ?? '' };
  });
  t.ok(premiere.notices === 1 && premiere.notice.startsWith('À lire une fois') && premiere.notice.includes('seuls la norme et un professionnel qualifié font foi')
      && premiere.notice.includes('Signaler un doute') && (await doutes())?.notice === true,
    `première correction non validée : la notice, une seule (« ${net(premiere.notice).slice(0, 60)}… »), enregistrée comme vue`);
  t.ok(premiere.ligne === 'Correction à vérifier : pas encore validée par un formateur.' && premiere.bouton === 'Signaler un doute' && premiere.hauteur >= 44
      && /^reco:[\w-]+$/.test(premiere.cle) && premiere.titre.startsWith('Reconnaissance : '),
    `sous la correction : « ${premiere.ligne} » et « ${premiere.bouton} » (${Math.round(premiere.hauteur)} px de haut), pour ${premiere.cle}`);

  // Signaler : gardé sur le téléphone, confirmé sur place.
  await p.click('.explication .signaler-doute');
  const confirme = net(await p.textContent('.explication .doute-note'));
  const apres = await doutes();
  t.ok(confirme === 'Doute noté : il t\'attend dans le Carnet.' && await p.locator('.explication .signaler-doute').count() === 0
      && apres.liste.length === 1 && apres.liste[0].cle === premiere.cle && apres.liste[0].titre === premiere.titre && /^\d{4}-\d{2}-\d{2}$/.test(apres.liste[0].le),
    `« Signaler un doute » : « ${confirme} », le bouton laisse place à la confirmation ; doute gardé (${apres.liste[0]?.titre}, ${apres.liste[0]?.le})`);

  // Correction suivante, puis après rechargement : plus de notice.
  await p.click('#suivant'); await repondre();
  const deuxieme = await p.locator('.notice-statut').count();
  await p.reload(); await p.waitForSelector('.choix-btn:not([disabled])'); await repondre();
  const recharge = await p.locator('.notice-statut').count();
  t.ok(deuxieme === 0 && recharge === 0 && await p.locator('.explication .signaler-doute').count() === 1,
    `notice montrée une seule fois : rien à la correction suivante (${deuxieme}), rien après rechargement (${recharge}) ; le bouton, lui, reste`);

  // Écriture impossible : rien n'est annoncé comme noté.
  const bloquer = cle => p.evaluate(c => { const ecrire = Storage.prototype.setItem; window.ecrireOrigine ??= ecrire; Storage.prototype.setItem = function (k, v) { if (k === c) throw new DOMException('plein', 'QuotaExceededError'); return ecrire.call(this, k, v); }; }, cle);
  const debloquer = () => p.evaluate(() => { Storage.prototype.setItem = window.ecrireOrigine; });
  await bloquer(CLE_DOUTES);
  await p.click('.explication .signaler-doute');
  const echec = net(await p.textContent('.explication .doute-note'));
  const reste = await p.locator('.explication .signaler-doute').count();
  t.ok(echec === 'Impossible de noter ce doute pour l\'instant.' && reste === 1 && (await doutes()).liste.length === 1,
    `stockage plein : « ${echec} », la liste reste intacte, le bouton reste pour réessayer`);
  await debloquer(); await p.click('.explication .signaler-doute');
  const essai = net(await p.textContent('.explication .doute-note'));
  t.ok(essai === 'Doute noté : il t\'attend dans le Carnet.' && await p.locator('.explication .doute-note').count() === 1 && await p.locator('.explication .signaler-doute').count() === 0,
    `nouvel essai, stockage revenu : « ${essai} » (un seul message, à la place du premier)`);

  // Les autres modes donnent aussi leur titre au doute (calcul, cas de panne).
  await p.goto(U + '#/entrainement/calcul?n=1'); await p.waitForSelector('.exercice'); await p.click('#je-ne-sais-pas');
  await p.waitForSelector('.signaler-doute');
  const titreCalcul = await p.getAttribute('.signaler-doute', 'data-titre'); const cleCalcul = await p.getAttribute('.signaler-doute', 'data-cle');
  await p.goto(U + '#/entrainement/panne?c=commande-hs'); await p.waitForSelector('.choix-btn'); await p.click('.choix-btn >> nth=0');
  await p.waitForSelector('.explication .signaler-doute');
  const titrePanne = await p.getAttribute('.explication .signaler-doute', 'data-titre'); const clePanne = await p.getAttribute('.explication .signaler-doute', 'data-cle');
  t.ok(/^Calcul : \S/.test(titreCalcul) && /^calcul:[\w-]+$/.test(cleCalcul) && /^Cas de panne : \S/.test(titrePanne) && clePanne === 'panne:commande-hs',
    `calcul et cas de panne : le doute porte un titre lisible (« ${titreCalcul} », « ${titrePanne} ») et la clé du contenu`);
  await p.goto(U + '#/entrainement/reco?n=1'); await p.waitForSelector('.choix-btn:not([disabled])');

  // Un deuxième doute (clé fixe : un tirage pourrait redonner la première question), puis le Carnet.
  const secondeCle = 'calcul:doute-de-test';
  await p.evaluate(([c, cle, premier]) => {
    localStorage.setItem(c, JSON.stringify({ notice: true, liste: [{ cle, titre: 'Calcul : le second', le: '2026-12-09' }, premier] }));
  }, [CLE_DOUTES, secondeCle, apres.liste[0]]);
  await contexte.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: new URL(U).origin });
  await p.goto(U + '#/profil'); await p.waitForSelector('.doutes-carnet');
  const carnet = await p.evaluate(() => ({
    titre: document.querySelector('.doutes-titre')?.textContent ?? '',
    lignes: [...document.querySelectorAll('.liste-doutes li .doute-titre')].map(x => x.textContent),
    dates: [...document.querySelectorAll('.liste-doutes li')].map(x => x.textContent.replace(/\s+/g, ' ')),
    retirer: document.querySelectorAll('.liste-doutes .retirer-doute').length
  }));
  t.ok(carnet.titre === 'Doutes signalés' && carnet.lignes.length === 2 && carnet.lignes[0] === 'Calcul : le second' && carnet.lignes[1] === premiere.titre && carnet.retirer === 2
      && carnet.dates[0].includes('Signalé le 09/12/2026') && !carnet.dates.some(x => x.includes(':doute-de-test') || /\d{4}-\d{2}-\d{2}/.test(x)),
    `Carnet : « Doutes signalés », ${carnet.lignes.length} corrections listées, chacune avec sa date lisible (« Signalé le 09/12/2026 », sans clé technique) et « Retirer »`);
  await p.click('#copier-doutes'); await p.waitForFunction(() => document.querySelector('#doutes-etat')?.textContent);
  const copie = await p.evaluate(() => navigator.clipboard.readText());
  t.ok(net(await p.textContent('#doutes-etat')) === 'Liste copiée : colle-la dans un message à ton formateur.'
      && copie === `Doutes signalés dans Elec learning (2) :\n- 2026-12-09 · Calcul : le second (${secondeCle})\n- ${apres.liste[0].le} · ${premiere.titre} (${premiere.cle})`,
    `« Copier la liste » : la liste est dans le presse-papiers (« ${copie.split('\n')[0]} » et une ligne par doute), et c'est annoncé`);

  // Presse-papiers refusé : le texte s'affiche, sélectionné, pour une copie à la main.
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new DOMException('refusé', 'NotAllowedError')); });
  await p.click('#copier-doutes'); await p.waitForSelector('.doutes-texte');
  const main = await p.evaluate(() => { const z = document.querySelector('.doutes-texte'); return { texte: z.value, selection: z.selectionEnd - z.selectionStart === z.value.length && z.value.length > 0 }; });
  t.ok(main.texte === copie && main.selection && net(await p.textContent('#doutes-etat')).startsWith('Copie impossible ici'),
    'presse-papiers refusé : le même texte s\'affiche, déjà sélectionné, pour une copie à la main');

  // Retirer impossible (stockage plein) : rien ne part, et c'est dit.
  await bloquer(CLE_DOUTES);
  await p.click('.liste-doutes li:first-child .retirer-doute');
  const bloque = { lignes: await p.locator('.liste-doutes li').count(), etat: net(await p.textContent('#doutes-etat')) };
  await debloquer();
  t.ok(bloque.lignes === 2 && bloque.etat === 'Impossible de retirer ce doute pour l\'instant.' && (await doutes()).liste.length === 2,
    `« Retirer » sans pouvoir écrire : les ${bloque.lignes} doutes restent, « ${bloque.etat} »`);

  // Retirer : la ligne part, puis la liste vide est annoncée.
  await p.click('.liste-doutes li:first-child .retirer-doute');
  const restant = await p.evaluate(() => [...document.querySelectorAll('.liste-doutes li .doute-titre')].map(x => x.textContent));
  t.ok(restant.length === 1 && restant[0] === premiere.titre && (await doutes()).liste.length === 1, `« Retirer » : le doute part de la liste et du téléphone (reste : ${restant.join(', ')})`);
  await p.click('.liste-doutes .retirer-doute');
  t.ok(net(await p.textContent('.doutes-carnet')).includes('Aucun doute signalé') && (await doutes()).liste.length === 0 && await p.locator('#copier-doutes').count() === 0,
    'dernier doute retiré : « Aucun doute signalé… », plus de bouton « Copier la liste »');

  // « Tout effacer » dont l'enregistrement échoue : la progression reste, ses doutes aussi.
  await p.evaluate(c => localStorage.setItem(c, JSON.stringify({ notice: true, liste: [{ cle: 'reco:x', titre: 'x', le: '2026-12-10' }] })), CLE_DOUTES);
  await p.goto(U + '#/profil'); await p.waitForSelector('#btn-effacer');
  await bloquer('elec-learning:v1'); await p.click('#btn-effacer'); await p.waitForSelector('#sas'); await debloquer();
  const gardes = (await doutes())?.liste.length;
  const attendues = p.erreurs.filter(x => x.startsWith('Écriture du stockage impossible')).length;
  p.erreurs = p.erreurs.filter(x => !x.startsWith('Écriture du stockage impossible'));
  t.ok(gardes === 1 && attendues >= 1, `« Tout effacer » qui n'a pas pu s'enregistrer : les doutes restent avec la progression (${gardes}) ; l'échec est journalisé`);

  // « Tout effacer » vide aussi les doutes (et la notice sera de nouveau montrée).
  await p.reload(); await p.goto(U + '#/profil'); await p.click('#btn-effacer'); await p.waitForSelector('#sas');
  t.ok(await doutes() === null, '« Tout effacer » efface aussi les doutes signalés et la notice vue');
  t.ok(p.erreurs.length === 0, 'doutes : aucune erreur dans la console' + (p.erreurs.length ? ' — ' + p.erreurs.join(' | ') : ''));
  await contexte.close();
}
