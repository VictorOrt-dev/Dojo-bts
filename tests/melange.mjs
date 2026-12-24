// D6 et cache de GitHub Pages (10 min) : juste après une mise en ligne qui ajoute du contenu à un module, un téléphone peut
// recevoir l'ancien modules-donnees.js avec le nouvel ajouts-modules.js, ou l'inverse. Un module maîtrisé ne doit jamais
// perdre sa maîtrise, ni pendant le mélange, ni après. La mise en ligne est simulée : une question de plus dans S01.

import fs from 'node:fs';
import path from 'node:path';
import { RACINE, nouvellePage } from './outils.mjs';

const H = 3_600_000;
const lireJs = f => fs.readFileSync(path.join(RACINE, 'js', f), 'utf8');
const AJOUT = 'reco-lampe-toujours-allumee';   // question d'un autre module : elle existe, S01 ne l'a jamais vue
const NOUVEAUX = {
  'modules-donnees.js': lireJs('modules-donnees.js').replace('"reco-decouverte-tension",', `"reco-decouverte-tension", "${AJOUT}",`),
  'ajouts-modules.js': lireJs('ajouts-modules.js').replace(/\n\]\);/, `,\n  { le: '2027-01-01', module: 'S01', reco: ['${AJOUT}'] }\n]);`)
};

export default async function ({ t, url: U, navigateur }) {
  const { MODULES } = await import('../js/modules-donnees.js');
  const { AJOUTS_MODULES } = await import('../js/ajouts-modules.js');
  const [s01] = MODULES;
  const t0 = Date.now() - 5 * 24 * H;
  const sauvegarde = (sauf = null) => {
    const stats = {};
    for (const mode of ['reco', 'calcul', 'panne']) for (const id of s01[mode].filter(x => x !== sauf)) ((stats[mode] ??= { sessions: 1, meilleurScore: 9, derniereSession: t0, elements: {} }).elements)[id] = { essais: 1, reussites: 1, recents: '1' };
    return { version: 4, profil: 'formation', ajoutsModules: AJOUTS_MODULES.length, stats, modules: { S01: { seances: [{ t: t0, score: 9, total: 10, mode: 'reco' }, { t: t0 + 25 * H, score: 9, total: 10, mode: 'calcul' }] } } };
  };

  // Une visite de l'accueil par étape, avec ces fichiers-là en nouvelle version ; ce que l'app voit de S01 et de S02, qui en dépend.
  const jouer = async (depart, etapes) => {
    const { contexte, page: p } = await nouvellePage(navigateur, { profil: null, serviceWorkers: 'block' });
    await contexte.addInitScript(d => { localStorage['elec-learning:v1'] ??= d; }, JSON.stringify(depart));
    let nouveaux = [];
    await contexte.route(/\/js\/(modules-donnees|ajouts-modules)\.js/, r => {
      const f = path.basename(new URL(r.request().url()).pathname);
      return nouveaux.includes(f) ? r.fulfill({ contentType: 'text/javascript', body: NOUVEAUX[f] }) : r.continue();
    });
    const vues = [];
    for (nouveaux of etapes) {
      await p.goto(`${U}?v=${vues.length}#/entrainement`); await p.waitForSelector('#vue .prochaine');
      vues.push(await p.evaluate(async () => {
        const P = await import('/js/progression.js'), etat = (await import('/js/storage.js')).lire(), c = P.carte(etat);
        return { s01: c[0].statut, s02: c[1].statut, total: c[0].total, texte: P.texteManque(c[0]), depuis: c[0].maitriseLe, brut: localStorage.getItem('elec-learning:v1') };
      }));
    }
    if (p.erreurs.length) vues.push({ s01: p.erreurs.join(' | ') });
    await contexte.close();
    return vues;
  };

  t.section('Un module maîtrisé garde sa maîtrise quand l\'ancien et le nouveau JS se mélangent');
  const ANCIEN = [], M = ['modules-donnees.js'], A = ['ajouts-modules.js'], NEUF = [...M, ...A];
  t.ok(NOUVEAUX['modules-donnees.js'] !== lireJs('modules-donnees.js') && NOUVEAUX['ajouts-modules.js'] !== lireJs('ajouts-modules.js'), 'mise en ligne simulée : une question de plus dans S01, inscrite dans ajouts-modules.js');
  const scenarios = [
    ['nouvelle liste d\'ajouts, ancien module', [ANCIEN, A, NEUF]], ['nouveau module, ancienne liste d\'ajouts', [ANCIEN, M, NEUF]], ['les deux mélanges à la suite', [ANCIEN, A, M, NEUF]],
    ['mise en ligne annulée, puis refaite', [ANCIEN, NEUF, ANCIEN, M, NEUF]], ['première visite pendant le mélange', [A, M, NEUF]], ['sans mélange', [ANCIEN, NEUF]]
  ];
  for (const [nom, etapes] of scenarios) {
    const vues = await jouer(sauvegarde(), etapes), fin = vues.at(-1);
    t.ok(vues.length === etapes.length && vues.every(v => v.s01 === 'maitrise' && v.s02 === 'ouvert' && v.depuis === t0 + 25 * H) && fin.total === s01.reco.length + s01.calcul.length + 1
      && fin.texte === 'Maîtrisé (acquis antérieur). 1 question nouvelle à découvrir.', `${nom} : S01 ${vues.map(v => v.s01).join(' → ')}, S02 ${vues.map(v => v.s02).join(' → ')} ; « ${fin.texte} »`);
  }
  // Jamais ouverte depuis la maîtrise, puis nouveau module seul : rien ne dit encore que la question est un ajout. Elle revient ensuite.
  const tardive = await jouer(sauvegarde(), [M, NEUF]);
  t.ok(tardive.at(-1).s01 === 'maitrise' && tardive.at(-1).s02 === 'ouvert', `première visite avec le nouveau module seul : la maîtrise est là dès que la liste d'ajouts arrive (${tardive.map(v => v.s01).join(' → ')})`);

  t.section('Rien de donné à tort, rien d\'écrit pour rien');
  const manque = await jouer(sauvegarde('ohm'), [ANCIEN, A, M, NEUF]);
  t.ok(manque.every(v => v.s01 === 'en-cours') && !manque.at(-1).brut.includes('anterieur'), `S01 pas encore maîtrisé (une question jamais vue) : le mélange ne le donne pas (${manque.map(v => v.s01).join(' → ')})`);
  const stable = await jouer(sauvegarde(), [ANCIEN, ANCIEN]);
  t.ok(stable[1].texte === 'Maîtrisé.' && stable[0].brut === stable[1].brut, `sans ajout : « ${stable[1].texte} » comme avant, et la deuxième visite n'écrit rien`);
}
