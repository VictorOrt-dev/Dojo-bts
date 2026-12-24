// Sans navigateur. Lot 4 · 4.2 : moteur de dépannage pur en 7 étapes (js/depannage.js) et vérification du format d'un
// scénario. Le scénario d'exemple est une donnée de test : aucun scénario n'est encore publié dans l'app.

export default async function ({ t }) {
  const D = await import('../js/depannage.js');

  // Scénario d'exemple : départ moteur, le moteur grogne et ne démarre pas (manque de phase).
  const S = {
    id: 'exemple-moteur-grogne',
    niveau: 2,
    domaines: ['tri'],
    titre: 'Le moteur grogne et ne démarre pas',
    symptome: 'Pompe de 5,5 kW : à l\'appui sur Marche, le contacteur colle, le moteur grogne sans tourner, puis le relais thermique déclenche.',
    risques: [
      { texte: 'Pièces nues sous tension dans l\'armoire', reel: true, pourquoi: 'L\'armoire reste alimentée en amont de Q1 même départ consigné.' },
      { texte: 'Relancer en boucle chauffe le moteur bloqué', reel: true, pourquoi: 'Rotor bloqué, chaque essai fait passer le courant de démarrage dans les enroulements.' },
      { texte: 'Le voyant H1 peut exploser', reel: false, pourquoi: 'Un voyant de commande ne présente pas ce risque.' }
    ],
    hypotheses: [
      { id: 'fusible-phase', texte: 'Une cartouche aM fondue (manque de phase)', plausible: true, pourquoi: 'Le grognement sans rotation est la signature d\'un moteur alimenté en monophasé.' },
      { id: 'pompe-bloquee', texte: 'La pompe est bloquée mécaniquement', plausible: true, pourquoi: 'Un rotor bloqué grogne aussi, sur trois phases.' },
      { id: 'bobine-km1', texte: 'La bobine de KM1 est coupée', plausible: false, pourquoi: 'KM1 colle : sa bobine fonctionne.' }
    ],
    controles: [
      { id: 'tension-aval', texte: 'Tensions entre phases en aval des fusibles', minutes: 3, etat: 'service', resultat: 'L1-L3 : 400 V ; L1-L2 et L2-L3 instables, 0 V en LoZ.', elimine: ['pompe-bloquee'] },
      { id: 'cartouches-ohm', texte: 'Cartouches à l\'ohmmètre, hors du support', minutes: 4, etat: 'consigne', resultat: 'L2 : OL. L1 et L3 : continuité.', confirme: true },
      { id: 'arbre-main', texte: 'Tourner l\'arbre à la main', minutes: 5, etat: 'consigne', resultat: 'L\'arbre tourne librement.', elimine: ['pompe-bloquee'] },
      { id: 'shunter-relais', texte: 'Shunter le relais thermique pour voir', minutes: 1, danger: 'Jamais : le moteur bloqué grillerait. Le relais a raison.' }
    ],
    cause: 'fusible-phase',
    conclusion: { cause: 'Cartouche aM de L2 fondue : moteur en monophasé.', remede: 'Changer les trois cartouches, réarmer, essai.', lecon: 'Grognement sans rotation : manque de phase.', piege: 'Ne changer que la cartouche fondue.', risque: 'Relancer en boucle grille le moteur.', norme: 'IEC 60269-1' }
  };

  t.section('Lot 4 · 4.2 · format d\'un scénario de dépannage');
  t.ok(D.ETAPES.join(' → ') === 'symptome → risques → hypotheses → controles → resultats → interpretation → conclusion', `7 étapes, dans l'ordre de la directive (${D.ETAPES.length})`);
  t.ok(D.verifierScenario(S).length === 0, `scénario d'exemple jouable${D.verifierScenario(S).length ? ` — ${D.verifierScenario(S).join(' ; ')}` : ''}`);
  const casse = f => { const c = structuredClone(S); f(c); return D.verifierScenario(c); };
  const refus = [
    ['cause absente des hypothèses', c => { c.cause = 'inconnue'; }],
    ['cause non plausible', c => { c.cause = 'bobine-km1'; }],
    ['aucun faux risque', c => { c.risques = c.risques.filter(r => r.reel); }],
    ['aucun risque réel', c => { c.risques = c.risques.filter(r => !r.reel); }],
    ['contrôle qui écarte la cause', c => { c.controles[0].elimine.push('fusible-phase'); }],
    ['contrôle qui écarte une hypothèse inconnue', c => { c.controles[0].elimine.push('fantome'); }],
    ['état exigé inconnu', c => { c.controles[0].etat = 'allume'; }],
    ['durée négative', c => { c.controles[0].minutes = -1; }],
    ['contrôle dangereux qui confirmerait', c => { c.controles[3].confirme = true; }],
    ['identifiants de contrôle en double', c => { c.controles[1].id = c.controles[0].id; }],
    ['conclusion incomplète', c => { delete c.conclusion.norme; }],
    ['cause impossible à prouver', c => { delete c.controles[1].confirme; c.controles[0].elimine = []; c.controles[2].elimine = []; }],
    ['contrôle sans état exigé déclaré (la consignation serait sautée)', c => { delete c.controles[1].etat; }],
    ['une seule hypothèse plausible (rien à départager)', c => { c.hypotheses[1].plausible = false; }],
    ['domaines absents', c => { delete c.domaines; }]
  ];
  for (const [nom, f] of refus) t.ok(casse(f).length > 0, `refusé : ${nom}`);
  {
    const V = { id: 'exemple-variateur', type: 'variateur', niveau: 2, domaines: ['tri'], titre: 'Titre', symptome: 'Symptôme', conclusion: { ...S.conclusion, causeDefaillante: 'Décharge en panne.', savoirPlus: ['À savoir.'] } };
    const dit = f => { const c = structuredClone(V); f(c); return D.verifierScenario(c).join(' ; '); };
    t.ok(D.verifierScenario(V).length === 0, 'exercice du variateur : accepté sans les 7 étapes');
    t.ok([c => { delete c.conclusion.causeDefaillante; }, c => { delete c.conclusion.savoirPlus; }, c => { c.conclusion.savoirPlus = []; }, c => { c.conclusion.savoirPlus = ['']; }].every(f => dit(f).includes('causeDefaillante et savoirPlus')), 'refusé : variateur sans causeDefaillante, ou sans savoirPlus');
    t.ok(dit(c => { delete c.conclusion; }).includes('conclusion complète'), 'refusé sans planter : variateur sans conclusion');
    t.ok(dit(c => { c.type = 'automate'; }).includes('type inconnu : automate'), 'refusé : type inconnu');
  }
  t.ok(D.verifierScenario(null).length > 0 && D.verifierScenario({}).length > 0, 'refusé : scénario absent ou vide');
  {
    let lance = null, anomalies = [];
    try { anomalies = casse(c => { c.controles[0].elimine = 7; c.controles[2].elimine = { a: 1 }; }); } catch (err) { lance = err; }
    t.ok(!lance && anomalies.length > 0, `« elimine » qui n'est pas une liste : refusé sans planter${lance ? ` — ${lance.message}` : ''}`);
  }

  t.section('Lot 4 · 4.2 · une intervention de pro');
  const jouerTout = (actions, etat = D.demarrer()) => {
    const retours = [];
    for (const a of actions) { const r = D.jouer(S, etat, a); etat = r.etat; retours.push(r.retour); }
    return { etat, retours };
  };
  const pro = [
    { type: 'lire' }, { type: 'risques', choix: [0, 1] }, { type: 'hypotheses', choix: ['fusible-phase', 'pompe-bloquee'] },
    { type: 'controle', id: 'tension-aval' }, { type: 'consigner' }, { type: 'controle', id: 'cartouches-ohm' }, { type: 'finir' },
    { type: 'resultats', ecartees: ['pompe-bloquee'] }, { type: 'interpreter', cause: 'fusible-phase' }
  ];
  const a = jouerTout(pro);
  const ra = D.rapport(S, a.etat);
  t.ok(a.etat.etape === 'conclusion' && ra.termine && ra.reussi && ra.prouvee, 'démarche complète : les 7 étapes, cause trouvée et prouvée, réussi');
  t.ok(ra.dangers.length === 0 && ra.erreurs.length === 0 && ra.inutiles.length === 0 && ra.minutes === 12, `sans danger, sans erreur, sans contrôle inutile, 12 min (3 + 5 de consignation + 4) : ${ra.minutes} min`);
  t.ok(a.retours.every(r => r.ton === 'ok' || r.ton === 'info'), 'aucun retour d\'erreur ni de danger');
  {
    // Copie : un état en cours de route, comparé en entier avant et après chaque geste.
    let etat = D.demarrer();
    let intact = true;
    for (const x of pro) {
      const avant = structuredClone(etat);
      const r = D.jouer(S, etat, x);
      intact &&= JSON.stringify(avant) === JSON.stringify(etat);
      etat = r.etat;
    }
    t.ok(intact, 'jouer() ne modifie jamais l\'état reçu, champ par champ, à chaque geste (copie)');
  }

  t.section('Lot 4 · 4.2 · ordre des étapes et sécurité');
  {
    const r = D.jouer(S, D.demarrer(), { type: 'controle', id: 'tension-aval' });
    t.ok(r.etat.etape === 'symptome' && r.etat.faits.length === 0 && r.retour.ton === 'info', 'contrôler avant d\'avoir lu le symptôme et repéré les risques : refusé');
    t.ok(D.jouer(S, D.demarrer(), { type: 'pirater' }).retour.ton === 'erreur' && D.jouer(S, D.demarrer(), null).retour.ton === 'erreur', 'action inconnue ou absente : refusée sans planter');
  }
  {
    const b = jouerTout(pro.slice(0, 2).concat([{ type: 'hypotheses', choix: ['fusible-phase', 'pompe-bloquee'] }, { type: 'controle', id: 'cartouches-ohm' }]));
    const der = b.retours.at(-1);
    t.ok(der.ton === 'danger' && b.etat.dangers.length === 1 && !b.etat.faits.includes('cartouches-ohm'), 'ohmmètre sans consigner : danger compté, aucun résultat donné');
    const c = jouerTout([{ type: 'consigner' }, { type: 'controle', id: 'tension-aval' }], b.etat);
    t.ok(c.retours.at(-1).ton === 'info' && !c.etat.faits.includes('tension-aval'), 'mesure de tension sur un départ consigné : refusée, il faut déconsigner');
    const d = jouerTout([{ type: 'controle', id: 'shunter-relais' }], c.etat);
    t.ok(d.retours.at(-1).ton === 'danger' && d.retours.at(-1).texte === S.controles[3].danger && d.etat.dangers.length === 2 && !d.etat.faits.includes('shunter-relais'), 'geste dangereux (shunter le relais) : danger compté, son explication affichée');
  }
  {
    const e = jouerTout([{ type: 'lire' }, { type: 'risques', choix: [0] }]);
    t.ok(e.retours.at(-1).ton === 'danger' && e.etat.dangers.length === 1 && e.etat.dangers[0].includes('chauffe'), 'risque réel oublié : compté comme danger (erreur de sécurité)');
    const f = jouerTout([{ type: 'lire' }, { type: 'risques', choix: [0, 1, 2] }]);
    t.ok(f.retours.at(-1).ton === 'erreur' && f.etat.dangers.length === 0 && f.etat.erreurs.length === 1, 'faux risque coché : erreur de raisonnement, pas un danger');
    const fin = jouerTout(pro.slice(2), e.etat);
    t.ok(!D.rapport(S, fin.etat).reussi && D.rapport(S, fin.etat).prouvee, 'cause prouvée mais risque oublié : intervention non réussie');
  }

  t.section('Lot 4 · 4.2 · hypothèses, résultats et interprétation');
  {
    const g = jouerTout([{ type: 'lire' }, { type: 'risques', choix: [0, 1] }, { type: 'hypotheses', choix: ['bobine-km1'] }]);
    t.ok(g.retours.at(-1).ton === 'erreur' && g.etat.erreurs.length === 3 && g.etat.hypotheses.includes('fusible-phase') && !g.etat.hypotheses.includes('bobine-km1'),
      'hypothèses mal choisies : 3 erreurs expliquées, mais les plausibles restent à tester (la bonne piste n\'est jamais perdue)');
  }
  {
    const h = jouerTout(pro.slice(0, 3).concat([{ type: 'finir' }]));
    t.ok(h.etat.etape === 'controles' && h.retours.at(-1).ton === 'info', 'conclure sans aucun contrôle : refusé');
    const sansPreuve = jouerTout([{ type: 'controle', id: 'tension-aval' }, { type: 'finir' }, { type: 'resultats', ecartees: [] }], h.etat);
    t.ok(sansPreuve.retours.at(-1).ton === 'erreur' && sansPreuve.etat.ecartees.includes('pompe-bloquee'), 'lecture des résultats fausse (rien d\'écarté alors que la tension écarte la pompe bloquée) : erreur, et le moteur retient la bonne lecture');
    const devine = jouerTout(pro.slice(0, 3).concat([{ type: 'consigner' }, { type: 'controle', id: 'arbre-main' }, { type: 'finir' }, { type: 'resultats', ecartees: ['pompe-bloquee'] }, { type: 'interpreter', cause: 'fusible-phase' }]));
    t.ok(D.rapport(S, devine.etat).prouvee && D.rapport(S, devine.etat).reussi, 'cause prouvée par élimination (arbre libre) : réussi sans contrôle de confirmation');
    const directe = jouerTout(pro.slice(0, 3).concat([{ type: 'consigner' }, { type: 'controle', id: 'cartouches-ohm' }, { type: 'finir' }, { type: 'resultats', ecartees: [] }, { type: 'interpreter', cause: 'fusible-phase' }]));
    t.ok(D.rapport(S, directe.etat).prouvee && D.rapport(S, directe.etat).reussi && directe.retours.at(-1).ton === 'ok',
      'cause prouvée par un contrôle qui la confirme (cartouche à OL), pompe bloquée jamais écartée : réussi');
    const hative = jouerTout(pro.slice(0, 3).concat([{ type: 'consigner' }, { type: 'controle', id: 'arbre-main' }, { type: 'controle', id: 'arbre-main' }, { type: 'finir' }, { type: 'resultats', ecartees: [] }, { type: 'interpreter', cause: 'pompe-bloquee' }]));
    const rh = D.rapport(S, hative.etat);
    const corr = hative.retours.at(-1).details.join(' ');
    t.ok(!rh.reussi && !rh.prouvee && hative.retours.at(-1).ton === 'erreur' && hative.retours.at(-1).details[0] === S.conclusion.cause
      && ['lecon', 'piege', 'risque', 'norme'].every(k => corr.includes(S.conclusion[k])), 'mauvaise cause : non réussi, corrigé en tuteur (cause, leçon, piège, risque, norme)');
    const pasPrete = jouerTout(pro.slice(0, 3).concat([{ type: 'consigner' }, { type: 'controle', id: 'cartouches-ohm' }, { type: 'finir' }, { type: 'resultats', ecartees: [] }]));
    const S4 = structuredClone(S); delete S4.controles[1].confirme; S4.controles[1].elimine = [];
    let e4 = pasPrete.etat;
    const r4 = D.jouer(S4, e4, { type: 'interpreter', cause: 'fusible-phase' });
    e4 = r4.etat;
    t.ok(r4.retour.ton === 'erreur' && r4.retour.details[0].includes('pompe est bloquée') && !D.rapport(S4, e4).prouvee,
      'bonne cause sans preuve : l\'hypothèse jamais écartée est nommée (« Rien n\'a écarté : … »)');
    const double = jouerTout(pro.slice(0, -2).concat([{ type: 'resultats', ecartees: ['pompe-bloquee', 'pompe-bloquee'] }]));
    t.ok(double.retours.at(-1).ton === 'ok', 'lecture juste des résultats, hypothèse citée deux fois : reste juste (doublons ignorés)');
    t.ok(hative.retours.at(-4).texte.startsWith('Déjà fait') && hative.etat.minutes === 10, 'contrôle refait : résultat rappelé, sans temps compté en double');
  }
  {
    // Un scénario sans contrôle de confirmation : deux hypothèses plausibles restent, la bonne cause n'est pas prouvée.
    const S2 = structuredClone(S);
    delete S2.controles[1].confirme;
    S2.controles[1].elimine = ['pompe-bloquee'];
    const tot = [{ type: 'lire' }, { type: 'risques', choix: [0, 1] }, { type: 'hypotheses', choix: ['fusible-phase', 'pompe-bloquee'] }, { type: 'consigner' }];
    S2.hypotheses.push({ id: 'cable-coupe', texte: 'Câble moteur coupé sur une phase', plausible: true, pourquoi: 'Même signature qu\'un fusible fondu.' });
    S2.controles.push({ id: 'cable-ohm', texte: 'Câble moteur à l\'ohmmètre', minutes: 4, etat: 'consigne', resultat: 'Continuité sur les trois conducteurs.', elimine: ['cable-coupe'] });
    let etat = D.demarrer();
    for (const x of tot) etat = D.jouer(S2, etat, x).etat;
    for (const x of [{ type: 'controle', id: 'cartouches-ohm' }, { type: 'finir' }, { type: 'resultats', ecartees: ['pompe-bloquee'] }, { type: 'interpreter', cause: 'fusible-phase' }]) etat = D.jouer(S2, etat, x).etat;
    const r2 = D.rapport(S2, etat);
    t.ok(D.verifierScenario(S2).length === 0 && !r2.prouvee && !r2.reussi, 'bonne cause, mais une hypothèse plausible (câble) jamais écartée ni la cause confirmée : non prouvée, non réussie');
  }
  {
    const inutile = jouerTout(pro.slice(0, 3).concat([{ type: 'controle', id: 'tension-aval' }, { type: 'consigner' }, { type: 'controle', id: 'arbre-main' }, { type: 'controle', id: 'cartouches-ohm' }, { type: 'finir' }, { type: 'resultats', ecartees: ['pompe-bloquee'] }, { type: 'interpreter', cause: 'fusible-phase' }]));
    const ri = D.rapport(S, inutile.etat);
    t.ok(ri.reussi && ri.inutiles.length === 1 && ri.inutiles[0] === 'arbre-main', 'contrôle qui n\'apporte rien de neuf (arbre, pompe déjà écartée) : réussi, mais listé comme inutile');
    const S5 = structuredClone(S);
    S5.controles.push({ id: 'bobine-ohm', texte: 'Bobine de KM1 à l\'ohmmètre', minutes: 3, etat: 'consigne', resultat: 'Bobine : 1,2 kΩ, saine.', elimine: ['bobine-km1'] });
    let e5 = D.demarrer();
    for (const x of pro.slice(0, -3).concat([{ type: 'controle', id: 'bobine-ohm' }, { type: 'finir' }, { type: 'resultats', ecartees: ['pompe-bloquee'] }, { type: 'interpreter', cause: 'fusible-phase' }])) e5 = D.jouer(S5, e5, x).etat;
    t.ok(D.verifierScenario(S5).length === 0 && D.rapport(S5, e5).inutiles.includes('bobine-ohm'), 'contrôle qui n\'écarte qu\'une hypothèse peu plausible (bobine de KM1, qui colle) : listé comme inutile');
  }
}
