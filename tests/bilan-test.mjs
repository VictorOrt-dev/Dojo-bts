// « Mon bilan de test » : le texte (Node), puis l'écran (navigateur iPhone 13), hors connexion compris.
import { nouvellePage } from './outils.mjs';

const T = Date.UTC(2026, 11, 20, 9);
const el = (essais, reussites, plus = {}) => ({ essais, reussites, recents: '1', ...plus });
const ETAT = {
  version: 4, profil: 'debutant', parcoursChoisi: 'habitat', xp: 90, activite: { jours: ['2026-12-22', '2026-12-20', '2026-12-21'] },
  stats: { reco: { sessions: 2, meilleurScore: 7, derniereSession: T, elements: { 'sym-resistance': el(3, 2), 'reco-terre-tt-100': el(2, 1) } },
    panne: { sessions: 1, meilleurScore: 1, derniereSession: T, elements: { 'commande-hs': el(2, 0, { boite: 1, revoir: T, critique: T }) } } },
  modules: { S01: { seances: [{ t: T, score: 6, total: 8, mode: 'reco' }] } },
  journal: [{ mode: 'panne', id: 'commande-hs', t: T, secu: true, geste: 'Remplacer sans consigner' }, { mode: 'reco', id: 'reco-terre-tt-100', t: T, secu: true, corrige: T + 9 }]
};

export default async function ({ t, url: U, navigateur }) {
  const { texteBilan, decrireAppareil, QUESTIONS, TEXTE_MAX } = await import('../js/bilan-test.js');

  t.section('B1. Le texte (Node)');
  const base = { version: 'abc1234', appareil: 'iPhone, iOS 18.2 · Safari', installee: true, etat: ETAT, doutes: [{ cle: 'reco:x', titre: 'Un symbole' }],
    erreurs: [{ t: T, quoi: 'Fichier non chargé : js/app.js', ecran: 'entrainement/banc', n: 2 }], ressenti: { difficulte: 'Dur', arret: 'Jamais', demain: 'Oui', texte: '  Le banc est clair.  ' } };
  const plein = texteBilan(base), l = plein.split('\n');
  t.ok(l[0] === 'BILAN DE TEST · Elec learning' && l[1] === 'Version abc1234 · grand débutant · parcours Bâtiment' && l[2] === 'iPhone, iOS 18.2 · Safari · app installée'
    && l[3] === 'Utilisée 3 jours, du 20 décembre au 22 décembre', `version, profil, parcours, appareil, app installée, durée : « ${l.slice(1, 4).join(' | ')} »`);
  t.ok(l.includes('MODULES (3 commencés sur 14)') && l.some(x => /^S01 .+ : en cours, \d+\/\d+ questions vues, dernière séance 6\/8/.test(x)) && l.includes('Questions : 3 justes sur 5') && l.includes('Cas de panne : 0 réussi sur 2')
    && l.includes('Erreurs de sécurité : 2, dont 1 corrigée') && l.includes('DOUTES SIGNALÉS (1)') && l.includes('- Un symbole (reco:x)'), 'modules commencés, réussites, erreurs de sécurité et corrigées, doutes signalés');
  t.ok(l.includes('ERREURS TECHNIQUES (1)') && l.some(x => /^- \d\d\/\d\d \d\d:\d\d · entrainement\/banc · Fichier non chargé : js\/app\.js \(2 fois\)$/.test(x)), 'dernières erreurs techniques : date, écran, message, nombre de fois');
  t.ok(plein.endsWith('MON RESSENTI\nDifficulté : dur\nEnvie d\'arrêter : jamais\nJe continuerais demain : oui\n« Le banc est clair. »')
    && texteBilan({ ...base, ressenti: { texte: 'a'.repeat(TEXTE_MAX + 50) } }).endsWith(`« ${'a'.repeat(TEXTE_MAX)} »`), `ressenti : trois réponses, texte libre sans espaces autour, ${TEXTE_MAX} caractères au plus`);
  const vide = texteBilan({ version: 'x', appareil: 'ordinateur', installee: false, etat: { version: 4 } });
  t.ok(vide.includes('profil pas choisi · parcours pas choisi') && vide.includes('ordinateur · dans le navigateur') && vide.includes('Aucun exercice fini') && vide.includes('MODULES (0 commencé sur 14)\nAucun')
    && vide.includes('ERREURS TECHNIQUES (0)\nAucune') && vide.split('pas répondu').length === QUESTIONS.length + 1 && !/undefined|null|NaN|Invalid/.test(vide + plein), 'sauvegarde vide : chaque rubrique le dit, aucun « undefined »');
  const S = ' AppleWebKit/605.1.15 (KHTML, like Gecko) ';
  const appareils = [
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)${S}Version/18.2 Mobile/15E148 Safari/604.1`, 5, 'iPhone, iOS 18.2 · Safari'],
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X)${S}CriOS/126.0 Mobile/15E148 Safari/604.1`, 5, 'iPhone, iOS 17.5 · Chrome'],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)${S}Version/17.4 Safari/605.1.15`, 5, 'iPad, iPadOS 17.4 · Safari'],
    [`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)${S}Version/17.4 Safari/605.1.15`, 0, 'ordinateur Mac · Safari'],
    [`Mozilla/5.0 (Linux; Android 14; SM-S911B)${S}SamsungBrowser/24.0 Chrome/117.0 Mobile Safari/537.36`, 5, 'téléphone Android 14 · Samsung Internet'],
    [`Mozilla/5.0 (Linux; Android 13; SM-X200)${S}Chrome/120.0 Safari/537.36`, 5, 'tablette Android 13 · Chrome'],
    [`Mozilla/5.0 (Windows NT 10.0; Win64; x64)${S}Chrome/120.0 Safari/537.36 Edg/120.0`, 0, 'ordinateur Windows · Edge'],
    ['Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0', 0, 'ordinateur · Firefox'], ['', 0, 'ordinateur · navigateur inconnu']
  ];
  // Numéros figés par les navigateurs eux-mêmes : « Android 10; K » (Chrome), « OS 18_6 » ou « 18_7 » (iPhone à jour). Ne jamais afficher un numéro faux.
  appareils.push(['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36', 5, 'téléphone Android · Chrome'],
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X)${S}Version/26.1 Mobile/15E148 Safari/604.1`, 5, 'iPhone, iOS 26.1 · Safari'],
    [`Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X)${S}Mobile/15E148`, 5, 'iPhone, iOS 18.7 ou plus récent · Safari']);
  const faux = appareils.filter(([ua, doigts, attendu]) => decrireAppareil(ua, { doigts }) !== attendu).map(([ua, doigts, a]) => `${a} ← ${decrireAppareil(ua, { doigts })}`);
  t.ok(!faux.length && appareils.every(([ua, doigts]) => !/SM-/.test(decrireAppareil(ua, { doigts }))), `${appareils.length} appareils reconnus, sans jamais le modèle exact${faux.length ? ` — ${faux.join(' ; ')}` : ''}`);

  t.section('B2. L\'écran : du Carnet à la copie, hors connexion');
  const { contexte, page: p } = await nouvellePage(navigateur, { permissions: ['clipboard-read', 'clipboard-write'] });
  await p.addInitScript(() => {
    globalThis.partages = [];
    Object.defineProperty(navigator, 'share', { configurable: true, value: async d => { globalThis.partages.push(d); if (globalThis.refus) throw Object.assign(new Error('non'), { name: globalThis.refus }); } });
  });
  await p.goto(U); await p.waitForSelector('.carte-rang');
  await p.evaluate(e => localStorage.setItem('elec-learning:v1', JSON.stringify({ ...JSON.parse(localStorage.getItem('elec-learning:v1')), ...e })), ETAT);
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.goto(U + '#/profil'); await p.reload(); await p.waitForSelector('.bloc-testeur');
  await p.evaluate(() => { globalThis.secours.noter('Fichier non chargé : <img src=x onerror=1>'); });
  const avant = await p.evaluate(() => localStorage.getItem('elec-learning:v1'));
  await p.click('.bloc-testeur a'); await p.waitForSelector('.bilan-test');   // charge le module à la demande
  const requetes = []; p.on('request', r => requetes.push(r.url()));
  await contexte.setOffline(true);
  const apercu = () => p.evaluate(() => document.querySelector('.bilan-test-texte').textContent);
  const presse = () => p.evaluate(() => navigator.clipboard.readText());
  const texte = async sel => (await p.textContent(sel)).trim();
  t.ok(await p.locator('.bilan-test button[aria-pressed="true"]').count() === 0 && (await apercu()).split('pas répondu').length === 4 && await p.locator('.tabbar [aria-current]').getAttribute('data-onglet') === 'profil',
    'ouvert depuis le Carnet, qui reste l\'onglet actif ; rien n\'est coché d\'avance');
  for (const r of ['Dur', 'Facile', 'Souvent', 'Peut-être']) await p.click(`.bilan-test .selecteur button:text-is("${r}")`);
  await p.fill('#bt-texte', 'Le banc <b>m\'a perdu</b> & "voilà"');
  await p.click('#bt-copier'); await p.waitForFunction(() => document.querySelector('#bt-copier').textContent === 'Copié');
  const lu = await apercu();
  t.ok(lu === await presse() && lu.includes('Difficulté : facile') && lu.includes('Envie d\'arrêter : souvent') && lu.includes('demain : peut-être') && lu.includes('« Le banc <b>m\'a perdu</b> & "voilà" »')
    && lu.includes('· <img src=x onerror=1>') === false && lu.includes('Fichier non chargé : <img src=x onerror=1>') && await p.locator('.bilan-test-texte *').count() === 0,
    'hors connexion : ce qui est copié est l\'aperçu, mot pour mot ; une seule réponse par question ; aucun texte interprété comme du HTML');
  t.ok(/^iPhone, iOS [\d.]+ · Safari · dans le navigateur$/m.test(lu) && /^Version dev · /m.test(lu) && lu.includes('ERREURS TECHNIQUES (1)') && lu.includes('Utilisée 3 jours'), 'le bilan contient la version, l\'appareil, « dans le navigateur » et l\'erreur technique notée');
  t.ok(await texte('#bt-etat') === 'Bilan copié. Ouvre ta messagerie et colle-le.' && await p.getAttribute('#bt-etat', 'role') === 'status', 'copie confirmée, et annoncée au lecteur d\'écran');
  await p.click('.bilan-test .selecteur button:text-is("Oui")');
  t.ok(await texte('#bt-copier') === 'Copier mon bilan de test' && await texte('#bt-etat') === '' && (await presse()).includes('peut-être') && (await apercu()).includes('demain : oui'), 'réponse changée après la copie : le bouton redevient « Copier »');
  await p.click('#bt-envoyer');
  const partages = await p.evaluate(() => globalThis.partages);
  t.ok(partages.length === 1 && Object.keys(partages[0]).join() === 'text' && partages[0].text === await apercu(), '« Envoyer par message… » : le même texte, et rien d\'autre');
  await p.evaluate(() => { globalThis.refus = 'AbortError'; }); await p.click('#bt-envoyer'); await p.waitForFunction(() => globalThis.partages.length === 2); const annule = await texte('#bt-etat');
  await p.evaluate(() => { globalThis.refus = 'NotAllowedError'; }); await p.click('#bt-envoyer'); await p.waitForFunction(() => document.querySelector('#bt-etat').textContent);
  t.ok(annule === '' && (await texte('#bt-etat')).startsWith('Envoi impossible ici'), 'envoi annulé : rien ; envoi refusé par le téléphone : dit, avec quoi faire');
  await p.evaluate(() => { navigator.clipboard.writeText = async () => { throw new Error('refusé'); }; }); await p.click('#bt-copier'); await p.waitForFunction(() => /à la main/.test(document.querySelector('#bt-etat').textContent));
  t.ok((await p.evaluate(() => getSelection().toString())).trim() === (await apercu()).trim() && await texte('#bt-copier') === 'Copier mon bilan de test', 'presse-papiers refusé : le texte est sélectionné, à copier à la main ; jamais « Copié »');
  const petits = await p.evaluate(() => [...document.querySelectorAll('.bilan-test button')].filter(b => b.getBoundingClientRect().height < 44).length);
  t.ok(petits === 0 && await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'boutons de 44 px au moins, rien ne déborde');
  await p.click('#retour'); await p.waitForSelector('.bloc-testeur');
  await p.click('.bloc-testeur a'); await p.waitForSelector('.bilan-test');
  t.ok((await apercu()).includes('m\'a perdu') && await p.inputValue('#bt-texte') === 'Le banc <b>m\'a perdu</b> & "voilà"' && await p.locator('.bilan-test button[aria-pressed="true"]').count() === 3, '« Retour » mène au Carnet ; en revenant, les réponses sont encore là');
  const avecRessenti = await p.evaluate(() => Object.entries(localStorage).some(([, v]) => /perdu/.test(v)));
  t.ok(avant === await p.evaluate(() => localStorage.getItem('elec-learning:v1')) && !avecRessenti && requetes.length === 0, `sauvegarde inchangée, réponses jamais enregistrées, aucune requête réseau (${requetes.length})`);
  p.on('dialog', d => d.accept());
  await p.goto(U + '#/profil'); await p.waitForSelector('#btn-effacer'); await p.evaluate(() => document.querySelector('#btn-effacer').click());
  await p.waitForSelector('#sas [data-profil="debutant"]'); await p.tap('#sas [data-profil="debutant"]'); await p.waitForSelector('#sas', { state: 'detached' });
  await p.evaluate(() => { location.hash = '#/entrainement/bilan-test'; }); await p.waitForSelector('.bilan-test-texte');
  t.ok(!/perdu/.test(await apercu()) && await p.inputValue('#bt-texte') === '' && (await apercu()).split('pas répondu').length === 4, '« Tout effacer » : les réponses du bilan aussi (téléphone prêté à un autre testeur)');
  t.ok(!p.erreurs.length, `aucune erreur dans la console${p.erreurs.length ? ` — ${p.erreurs.join(' | ')}` : ''}`);
  await contexte.close();
}
