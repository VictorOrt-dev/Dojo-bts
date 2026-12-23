// Sans navigateur. Lot 5 · 5.1 : bibliothèque de symboles des schémas électriques (js/symboles.js).
// Y1 : catalogue (identifiants, familles, repères usage français et IEC 81346-2, bornes sur la grille, points douteux).
// Y2 : marquage des contacts cohérent avec leur dessin (IEC 60947 : 1-2 / 5-6 ouverture, 3-4 / 7-8 fermeture).
// Y3 : rendu noir sur blanc, SVG bien formé, repères échappés, multipolaire, symbole inconnu refusé.
// Y4 : couleur réservée à l'interaction et désactivable (classe « couleur »), trait épaissi sans elle.
// Y5 : conventions du schéma développé (renvoi, table des contacts, folio à colonnes numérotées).
// Y7 : bâtiment (V1) : plan, tableau en unifilaire, nombre de conducteurs par traits obliques.
// Y6 : planche publiée à jour (docs/symboles/planche-symboles.svg), branchement (types, hors ligne, logique pure).

import fs from 'node:fs';
import path from 'node:path';
import { RACINE } from './outils.mjs';

const lire = f => fs.readFileSync(path.join(RACINE, f), 'utf8');

/** Contrôle simple de bonne formation : balises équilibrées, rien hors de la racine attendue. */
function bienForme(svg) {
  const pile = [];
  for (const [, ferme, nom, auto] of svg.matchAll(/<(\/?)([a-zA-Z]+)\b[^>]*?(\/?)>/g)) {
    if (auto) continue;
    if (ferme) { if (pile.pop() !== nom) return false; } else pile.push(nom);
  }
  return pile.length === 0 && !/<[^>]*<|&(?!amp;|lt;|gt;|quot;)/.test(svg);
}
/** Couleurs écrites dans le balisage (attributs fill et stroke, hors « none »). */
const couleurs = svg => new Set([...svg.matchAll(/(?:fill|stroke)="([^"]+)"/g)].map(m => m[1].toLowerCase()).filter(c => c !== 'none'));

export default async function ({ t }) {
  const S = await import('../js/symboles.js');
  const { SYMBOLES, PAS, dessiner, bornes, symbole, renvoi, tableContacts, folio, STYLE, TRAIT, TRAIT_ACTIF, COULEUR_INTERACTION } = S;

  t.section('Y1. Catalogue');
  const ids = SYMBOLES.map(s => s.id);
  t.ok(new Set(ids).size === ids.length && ids.every(id => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(id)), `${ids.length} symboles, identifiants uniques en minuscules`);
  const familles = ['puissance', 'commande', 'architecture', 'unifilaire', 'conventions'];
  t.ok(SYMBOLES.every(s => familles.includes(s.famille)) && familles.every(f => SYMBOLES.some(s => s.famille === f)),
    'chaque symbole appartient à une famille (puissance, commande, architecture, unifilaire, conventions), aucune vide');
  const indispensables = ['fusible', 'sectionneur-fusible', 'sectionneur', 'disjoncteur', 'disjoncteur-moteur', 'contacteur', 'relais-thermique',
    'moteur-triphase', 'moteur-6-bornes', 'interrupteur-differentiel', 'transformateur', 'nf-temporise-travail', 'nf-temporise-repos', 'contact-no', 'contact-nf', 'inverseur', 'no-temporise-travail', 'no-temporise-repos', 'bp-marche', 'bp-arret',
    'arret-urgence', 'contact-thermique', 'bobine', 'bobine-travail', 'bobine-repos', 'voyant', 'lampe', 'borne', 'jonction', 'terre-protection'];
  const manquants = indispensables.filter(id => !ids.includes(id));
  t.ok(manquants.length === 0, `symboles du schéma développé présents (démarrage direct, étoile-triangle, temporisation) : ${manquants.join(', ') || 'aucun manquant'}`);
  const codeIec = c => c === '' || /^[A-Z]{2}(, [A-Z]{2})*$/.test(c);
  t.ok(SYMBOLES.every(s => s.nom.length > 3 && typeof s.repere?.fr === 'string' && codeIec(s.repere.iec)),
    'nom, repère d\'usage français et code IEC 81346-2 (classe + sous-classe, deux lettres) pour chaque symbole');
  t.ok(SYMBOLES.filter(s => !['conventions', 'architecture'].includes(s.famille)).every(s => s.repere.fr && s.repere.iec) &&
    SYMBOLES.filter(s => s.famille === 'architecture').every(s => !s.repere.fr && !s.repere.iec),
    'tout appareil (puissance, commande, unifilaire) a ses deux repères ; sur un plan, aucun (repéré par son circuit)');
  const surGrille = [];
  for (const s of SYMBOLES) for (const p of [1, 2, 3, 4]) {
    const b = bornes(s.id, { poles: p });
    if (!b.every(x => x.x % PAS === 0 && x.y % PAS === 0) || new Set(b.map(x => x.id)).size !== b.length || b.some(x => !x.id)) surGrille.push(`${s.id}/${p}`);
  }
  t.ok(surGrille.length === 0, `bornes sur la grille de ${PAS}, nommées et distinctes, pour 1 à 4 pôles : ${surGrille.join(', ') || 'toutes'}`);
  const horsGrilleRetourne = SYMBOLES.filter(s => !bornes(s.id, { retourne: true }).every(b => b.x % PAS === 0 && b.y % PAS === 0)).map(s => s.id);
  t.ok(horsGrilleRetourne.length === 0 && bornes('prise-2pt-plan', { x: 300, y: 60, retourne: true })[0].y === 60,
    `retourné haut-bas, chaque symbole garde ses bornes sur la grille (symétrie autour du milieu des bornes) : ${horsGrilleRetourne.join(', ') || 'tous'}`);
  t.ok(bornes('contacteur', { x: 30, y: 50 }).map(b => `${b.id}@${b.x},${b.y}`).join(' ') === '1@30,50 2@30,90 3@50,50 4@50,90 5@70,50 6@70,90',
    'contacteur placé en (30, 50) : pôles 1-2, 3-4, 5-6 tous les 20, de haut en bas');
  t.ok(bornes('contacteur', { poles: 4 }).map(b => b.id).join() === '1,2,3,4,5,6,7,8' && bornes('bobine', { poles: 3 }).length === 2,
    'tétrapolaire : bornes 1 à 8 ; une bobine ignore le nombre de pôles');
  const doutes = SYMBOLES.filter(s => 'doute' in s);
  t.ok(doutes.length > 0 && doutes.every(s => s.doute.length > 20), `${doutes.length} points douteux décrits, à faire vérifier`);
  const ensemble = lire('docs/doutes-contenu.md');
  t.ok(doutes.every(s => ensemble.includes(`\`${s.id}\``)), 'chaque point douteux est repris dans docs/doutes-contenu.md');

  t.section('Y2. Marquage des contacts cohérent avec le dessin (IEC 60947)');
  const NF = ['contact-nf', 'bp-arret', 'arret-urgence', 'contact-thermique', 'nf-temporise-travail', 'nf-temporise-repos'];
  const NO = ['contact-no', 'contact-no-43', 'bp-marche', 'commutateur', 'no-temporise-travail', 'no-temporise-repos'];
  // Dessin : un contact à ouverture porte la butée horizontale du contact fixe (0, 14) → (6, 14).
  const butee = id => dessiner(id).includes('x1="0" y1="14" x2="6" y2="14"');
  t.ok(NF.every(butee) && !NO.some(butee), 'dessin au repos : butée NF sur les contacts à ouverture, aucune sur les contacts à fermeture');
  const chiffre = id => bornes(id).map(b => Number(b.id.at(-1)));
  t.ok(NF.every(id => chiffre(id).every(c => [1, 2, 5, 6].includes(c))) && NO.every(id => chiffre(id).every(c => [3, 4, 7, 8].includes(c))),
    'chiffre des unités : 1-2 ou 5-6 pour l\'ouverture, 3-4 ou 7-8 pour la fermeture');
  t.ok(bornes('inverseur').map(b => b.id).sort().join() === '11,12,14' && bornes('contact-thermique').map(b => b.id).join() === '95,96' &&
    bornes('bobine').map(b => b.id).join() === 'A1,A2' && bornes('moteur-triphase').map(b => b.id).join() === 'U1,V1,W1,PE' &&
    bornes('moteur-6-bornes').map(b => b.id).join() === 'U1,V1,W1,PE,U2,V2,W2',
    'inverseur 11-12-14, contact du relais thermique 95-96, bobine A1-A2, moteurs U1-V1-W1 (+ U2-V2-W2) et PE');

  t.section('Y3. Rendu noir sur blanc');
  const rendus = SYMBOLES.map(s => [s.id, dessiner(s.id, { repere: 'K1' })]);
  t.ok(rendus.every(([id, g]) => g.startsWith(`<g class="sym" data-symbole="${id}"`) && g.endsWith('</g>') && bienForme(g)),
    'chaque symbole : un groupe <g class="sym"> bien formé, marqué de son identifiant');
  const etrangeres = [...new Set(rendus.flatMap(([, g]) => [...couleurs(g)]))].filter(c => !['#000', '#fff'].includes(c));
  t.ok(etrangeres.length === 0, `aucune couleur hors du noir et du blanc dans les symboles : ${etrangeres.join(', ') || 'aucune'}`);
  t.ok(rendus.every(([, g]) => g.includes(`stroke-width="${TRAIT}"`) && g.includes('stroke-linecap="butt"')), `trait net de ${TRAIT}, extrémités franches`);
  const g = dessiner('contacteur', { repere: '<KM1 & "x">', x: 12.345, y: 20 });
  t.ok(g.includes('&lt;KM1 &amp; &quot;x&quot;&gt;') && !g.includes('<KM1') && g.includes('translate(12.35 20)'), 'repère échappé, position arrondie au centième');
  const marques = d => [...d.matchAll(/>(\d+)<\/text>/g)].map(m => m[1]).join();
  t.ok(marques(dessiner('contacteur')) === '1,2,3,4,5,6' && marques(dessiner('contacteur', { poles: 1 })) === '1,2' &&
    marques(dessiner('contacteur', { marquages: false })) === '', 'marquages imprimés 1 à 6 (tripolaire), 1-2 (unipolaire), aucun sur demande');
  const sansMarque = ['lampe', 'resistance', 'diode', 'fusible', 'transformateur', 'interrupteur-differentiel'];
  t.ok(sansMarque.every(id => !/<text[^>]*font-size="5"/.test(dessiner(id))) && !/>P1<|>S1</.test(dessiner('transformateur')),
    `pas de marquage inventé (${sansMarque.join(', ')}) ; pas de P1/S1 de transformateur de courant`);
  const inv = bornes('inverseur', { retourne: true, x: 100, y: 50 }).map(b => `${b.id}@${b.x},${b.y}`).join(' ');
  const invR = dessiner('inverseur', { retourne: true, repere: 'S1' });
  t.ok(inv === '14@90,90 12@100,90 11@100,50' && invR.includes('<g transform="translate(0 40) scale(1 -1)">') && invR.includes('>S1</text>') &&
    invR.indexOf('>S1</text>') > invR.indexOf('</g>'), 'symbole retourné haut-bas : bornes recalculées (commun en haut), repère lisible hors de la symétrie');
  let refuse = false;
  try { dessiner('inexistant'); } catch { refuse = true; }
  let refuse2 = false;
  try { bornes('inexistant'); } catch { refuse2 = true; }
  t.ok(refuse && refuse2, 'symbole inconnu : erreur explicite (dessin et bornes)');

  t.section('Y4. Couleur réservée à l\'interaction, désactivable');
  const regles = STYLE.split('\n').map(r => r.match(/^([^{]+)\{([^}]*)\}$/)).filter(Boolean);
  const colorees = regles.filter(([, , decl]) => /#[0-9a-f]{3,6}/i.test(decl.replace(/#000\b|#fff\b/gi, '')));
  t.ok(colorees.length > 0 && colorees.every(([, sel]) => sel.includes('.couleur') && sel.includes('.actif')),
    'toute couleur de la feuille est sous « .couleur » et ne touche que l\'élément actif');
  t.ok(regles.some(([, sel, decl]) => sel.trim() === '.schema .sym.actif' && decl.includes(`stroke-width:${TRAIT_ACTIF}`)) && TRAIT_ACTIF >= 2 * TRAIT,
    'sans couleur, l\'élément actif se voit à son trait au moins deux fois plus épais');
  t.ok(STYLE.includes('.schema{background:#fff}') && STYLE.includes('.schema .sym{stroke:#000}'), 'feuille : fond blanc, trait noir');
  const actif = dessiner('contact-no', { actif: true });
  t.ok(actif.startsWith('<g class="sym actif"') && !couleurs(actif).has(COULEUR_INTERACTION.toLowerCase()), 'actif : une classe, jamais une couleur écrite dans le symbole');

  t.section('Y5. Conventions du schéma développé');
  const r = renvoi({ x: 0, y: 0, vers: '2.3' });
  t.ok(r.includes('>/2.3</text>') && bienForme(r) && renvoi({ vers: '1.4', sens: 'gauche' }).includes('text-anchor="end"'), 'renvoi « /folio.colonne », vers la droite ou la gauche');
  const tc = tableContacts({ no: [{ bornes: '13-14', ou: '2.4' }], nf: [{ bornes: '21-22', ou: '2.6' }, { bornes: '31-32', ou: '3.1' }] });
  t.ok(['13-14 /2.4', '21-22 /2.6', '31-32 /3.1'].every(x => tc.includes(`>${x}<`)) && bienForme(tc), 'table des contacts : chaque contact et son folio.colonne');
  const f = folio({ largeur: 620, hauteur: 300, colonnes: 6, titre: 'Essai', folio: '3' });
  t.ok([1, 2, 3, 4, 5, 6].every(i => f.includes(`>${i}</text>`)) && !f.includes('>7</text>') && f.includes('>Essai<') && bienForme(f),
    'folio : colonnes numérotées 1 à n, cartouche avec titre et numéro');

  t.section('Y7. Bâtiment (V1) : plan, tableau en unifilaire, nombre de conducteurs');
  const { traits } = S;
  const plan = ['prise-2pt-plan', 'interrupteur-plan', 'va-et-vient-plan', 'bp-plan', 'point-lumineux-plan', 'tableau-plan'];
  const tableau = ['disjoncteur-branchement', 'id-30ma-ac', 'id-30ma-a', 'disjoncteur-divisionnaire', 'telerupteur', 'contacteur-jour-nuit', 'parafoudre'];
  const absents = [...plan, ...tableau].filter(id => !ids.includes(id));
  t.ok(absents.length === 0 && plan.every(id => symbole(id).famille === 'architecture') && tableau.every(id => symbole(id).famille === 'unifilaire'),
    `symboles du bâtiment demandés par le porteur, dans leur famille : ${absents.join(', ') || 'tous présents'}`);
  t.ok(plan.every(id => bornes(id).length === 1 && !/<text/.test(dessiner(id))), 'plan : une seule borne (arrivée de la canalisation), aucun marquage imprimé');
  const ac = dessiner('id-30ma-ac'), a = dessiner('id-30ma-a');
  t.ok(/>type AC</.test(ac) && />type A</.test(a) && !/>type A</.test(ac) && [ac, a].every(d => />IΔn 30 mA</.test(d) && d.includes('<ellipse')),
    'interrupteurs différentiels : tore, IΔn 30 mA, type AC et type A distingués en toutes lettres');
  t.ok(['disjoncteur-branchement', 'id-30ma-ac', 'id-30ma-a'].every(id => bornes(id).map(b => b.y).join() === '0,60') && dessiner('disjoncteur-branchement').includes('<ellipse'),
    'AGCP et différentiels : tore sous le contact, bornes en 0 et 60');
  t.ok(['telerupteur', 'contacteur-jour-nuit'].every(id => bornes(id).map(b => b.id).join() === 'A1,A2,1,2' && /<rect/.test(dessiner(id))),
    'télérupteur et contacteur jour/nuit : bobine (A1-A2) et contact de puissance');
  t.ok(symbole('telerupteur').doute?.includes('relais à impulsion') && symbole('parafoudre').doute, 'formes non vérifiées signalées (télérupteur, parafoudre)');
  const obliques = d => (d.match(/<line/g) ?? []).length;
  t.ok([1, 2, 3].every(k => obliques(traits({ n: k })) === k && !/<text/.test(traits({ n: k }))) && obliques(traits({ n: 5 })) === 1 && />5<\/text>/.test(traits({ n: 5 })),
    'nombre de conducteurs : un trait oblique par conducteur jusqu\'à 3, au-delà un trait et le nombre');
  t.ok(traits({ n: 2, x: 10, y: 20 }).includes('x1="6" y1="20.5" x2="14" y2="16.5"') && traits({ n: 1, sens: 'horizontal' }).includes('x1="-2" y1="4" x2="2" y2="-4"'),
    'traits obliques posés en travers du conducteur, vertical ou horizontal');
  let invalide = 0;
  for (const n of [0, -1, 2.5, undefined]) { try { traits({ n }); } catch { invalide++; } }
  t.ok(invalide === 4, 'nombre de conducteurs invalide (0, négatif, décimal, absent) : erreur explicite');
  const note = id => symbole(id).note ?? '';
  t.ok(['id-30ma-ac', 'id-30ma-a'].every(id => /surintensités/.test(note(id)) && /type A : aussi les fuites redressées/.test(note(id))) &&
    /ne remplace pas les 30 mA/.test(note('disjoncteur-branchement')) && /plombé/.test(note('disjoncteur-branchement')) &&
    /dispositif de déconnexion/.test(note('parafoudre')) && /neutre est coupé/.test(note('disjoncteur-divisionnaire')),
    'notes de sécurité : différentiel sans protection contre les surintensités, types AC et A, AGCP ≠ 30 mA, parafoudre protégé, neutre coupé');
  t.ok(obliques(dessiner('disjoncteur-divisionnaire')) >= 2 && />Ph\+N</.test(dessiner('disjoncteur-divisionnaire')), 'disjoncteur divisionnaire : deux traits (phase + neutre) et « Ph+N »');

  t.section('Y6. Planche publiée et branchement');
  const { planche, FICHIER } = await import('../outils/planche-symboles.mjs');
  const publiee = fs.existsSync(path.join(RACINE, FICHIER)) ? lire(FICHIER) : '';
  t.ok(publiee === planche(), `${FICHIER} à jour (sinon : node outils/planche-symboles.mjs)`);
  t.ok(ids.every(id => publiee.includes(`data-symbole="${id}"`)) && bienForme(publiee.replace(/<style>[\s\S]*?<\/style>/, '')),
    'la planche montre tous les symboles, SVG bien formé');
  const horsStyle = publiee.replace(/<style>[\s\S]*?<\/style>/, '');
  t.ok([...couleurs(horsStyle)].every(c => ['#000', '#fff'].includes(c)) && /<rect width="\d+" height="\d+" fill="#fff"\/>/.test(publiee),
    'planche noir sur blanc : la couleur n\'existe que dans la feuille de style (démonstration de l\'interaction)');
  t.ok(/non validés par un formateur/.test(publiee) && /†/.test(publiee), 'planche : « en relecture », points douteux marqués †');
  const jsconfig = JSON.parse(lire('jsconfig.json').replace(/^\s*\/\/.*$/gm, ''));
  t.ok(jsconfig.files.includes('js/symboles.js') && lire('sw.js').includes("'js/symboles.js'"), 'module de logique typé (jsconfig.json) et disponible hors ligne (sw.js)');
  t.ok(!/^\s*import\b/m.test(lire('js/symboles.js')) && !/document|window|localStorage/.test(lire('js/symboles.js')), 'logique pure : aucun import, ni DOM ni stockage');
}
