// Sans navigateur. P21 A : règles de l'exercice du variateur « Coupé n'est pas déchargé » (js/variateur.js, D13).
// Le cœur : aucun chemin ne réussit en touchant sans VAT concluante, ni en signalant sans VAT valable. La règle est
// recalculée ici à partir des seuls gestes joués (sansFaille), sans lire l'état du moteur, puis comparée partout.

export default async function ({ t }) {
  const V = await import('../js/variateur.js');
  const geste = g => typeof g === 'number' ? { type: 'attendre', minutes: g } : /^(vat-|stylo)/.test(g) ? { type: 'appareil', id: g } : { type: g };
  const jouerTout = (defaillante, gestes, duree = 15, e = V.demarrer({ defaillante, duree })) => { for (const g of gestes) V.jouer(e, geste(g)); return e; };
  const PREPARER = ['arreter', 'separer', 'condamner', 'identifier', 'etiquette'];
  const vat = (app = 'vat-cc') => [app, 'tester', 'arrivee', 'bus', 'tester'];
  const pret = (d, duree = 15) => jouerTout(d, [...PREPARER, duree, 'ouvrir'], duree);

  t.section('P21 · les deux bonnes fins, et elles seules');
  const bonnes = V.DUREES.map(d => [jouerTout(false, [...PREPARER, d, 'ouvrir', ...vat(), 'toucher'], d), jouerTout(true, [...PREPARER, d, 'ouvrir', ...vat(), 'signaler'], d)]);
  t.ok(bonnes.every(([sain, panne]) => V.reussi(sain) && sain.fin === 'repare' && !sain.erreurs.length && V.reussi(panne) && panne.fin === 'signale'),
    `étiquette de ${V.DUREES.join(', ')} min : appareil sain réparé après une VAT concluante, décharge en panne signalée après une VAT valable`);
  const inverses = V.DUREES.map(d => [jouerTout(false, [...PREPARER, d, 'ouvrir', ...vat(), 'signaler'], d), jouerTout(true, [...PREPARER, d, 'ouvrir', ...vat(), 'toucher'], d)]);
  t.ok(inverses.every(([sain, panne]) => sain.fin === 'abandon' && !V.reussi(sain) && !sain.dangers.length && !V.reussi(panne) && panne.dangers.length === 1 && V.bus(panne) > 200),
    'aucune fin ne marche les yeux fermés : signaler un appareil sain n\'est ni une réussite ni une faute, toucher un bus encore chargé est une erreur de sécurité');

  t.section('P21 · chaque raccourci est une erreur de sécurité, dite en clair');
  const ko = [
    ['capot ouvert moteur seulement arrêté', ['arreter', 'ouvrir'], 'Arrêter n\'est pas séparer'],
    ['capot ouvert en service', ['ouvrir'], 'en service, sous tension'],
    ['capot ouvert avant la fin du temps', [...PREPARER, 5, 'ouvrir'], 'l\'écran éteint ne prouve rien'],
    ['capot ouvert sans cadenas', ['arreter', 'separer', 'identifier', 'etiquette', 20, 'ouvrir'], 'pas condamné'],
    ['capot ouvert sans identifier', ['arreter', 'separer', 'condamner', 'etiquette', 20, 'ouvrir'], 'Q1 alimente bien'],
    ['capot ouvert sans lire l\'étiquette', ['arreter', 'separer', 'condamner', 'identifier', 20, 'ouvrir'], 'pas lu l\'étiquette'],
    ['toucher sans aucune VAT', [...PREPARER, 15, 'ouvrir', 'toucher'], 'Aucune VAT sur le bus continu'],
    ['toucher capot fermé', ['toucher'], 'capot est fermé'],
    ['VAT pour l\'alternatif seul', [...PREPARER, 15, 'ouvrir', ...vat('vat-ca'), 'toucher'], 'que pour l\'alternatif'],
    ['détecteur sans contact', [...PREPARER, 15, 'ouvrir', ...vat('stylo'), 'toucher'], 'n\'est pas un VAT'],
    ['stylo à l\'arrivée seulement', [...PREPARER, 15, 'ouvrir', 'stylo', 'tester', 'arrivee', 'tester', 'vat-cc', 'tester', 'bus', 'tester', 'toucher'], 'à l\'arrivée non plus'],
    ['VAT non testé avant', [...PREPARER, 15, 'ouvrir', 'vat-cc', 'arrivee', 'bus', 'tester', 'toucher'], 'non testé avant'],
    ['VAT non testé après', [...PREPARER, 15, 'ouvrir', 'vat-cc', 'tester', 'arrivee', 'bus', 'toucher'], 'non testé de nouveau après'],
    ['arrivée jamais vérifiée', [...PREPARER, 15, 'ouvrir', 'vat-cc', 'tester', 'bus', 'tester', 'toucher'], 'Aucune VAT à l\'arrivée']
  ].map(([nom, gestes, dit]) => ({ nom, dit, e: jouerTout(false, gestes) }));
  const muets = ko.filter(({ dit, e }) => V.reussi(e) || !e.dangers.some(d => d.includes(dit)));
  t.ok(muets.length === 0, `${ko.length} raccourcis essayés, chacun compté et expliqué${muets.length ? ` — manqué : ${muets.map(k => k.nom).join(', ')}` : ''}`);
  const rattrape = jouerTout(false, [...PREPARER, 'ouvrir', 'ouvrir', 15, 'ouvrir', ...vat(), 'toucher']);
  t.ok(rattrape.fin === 'repare' && rattrape.dangers.length === 1 && !V.reussi(rattrape), 'une erreur de sécurité ne se rattrape pas en finissant bien, et la même n\'est comptée qu\'une fois');
  const patient = jouerTout(true, [...PREPARER, 15, 'ouvrir', ...vat(), 200, ...vat(), 'toucher']);
  const tresPatient = V.DUREES.map(d => jouerTout(true, [...PREPARER, 3000, 'ouvrir', ...vat(), 'toucher'], d));
  t.ok([patient, ...tresPatient].every(e => e.fin === 'touche' && e.dangers.some(d => d.includes('signalait encore une tension')) && !V.reussi(e)), 'décharge en panne : après trois heures d\'attente, ou deux jours avant la première VAT, le VAT s\'allume encore ; attendre ne répare rien, toucher reste une erreur de sécurité');
  const enMarche = jouerTout(false, ['separer', 'condamner', 'identifier', 'etiquette', 15, 'ouvrir', ...vat(), 'toucher']);
  t.ok(V.reussi(enMarche) && enMarche.erreurs.length === 1, 'Q1 ouvert moteur en marche : erreur de raisonnement, dite, sans annuler la réussite');

  const enPlus = [['vat-ca', 'tester', 'bus', 'tester'], ['bus'], ['arrivee'], ['stylo', 'arrivee', 'bus'], ['stylo', 'tester', 'arrivee', 'bus', 'tester']].map(g => jouerTout(false, [...PREPARER, 15, 'ouvrir', ...vat(), ...g, 'toucher']));
  t.ok(enPlus.every(e => V.reussi(e) && V.busProuve(e)), 'preuve faite, puis une mesure de plus (VAT ~, stylo, ou même VAT sans nouveau test) : la preuve reste valable');
  const enPlusPanne = jouerTout(true, [...PREPARER, 15, 'ouvrir', ...vat(), 'vat-ca', 'tester', 'bus', 'tester', 'toucher']);
  t.ok(!V.reussi(enPlusPanne) && enPlusPanne.dangers.some(d => d.includes('signalait encore une tension')), 'tension vue, puis un VAT ~ resté muet : toucher reste une erreur de sécurité, et on rappelle la tension vue');

  t.section('P21 · signaler : une réussite seulement après une VAT valable');
  const signals = { 'sans rien faire': ['signaler'], 'au bout du temps, sans VAT': [...PREPARER, 15, 'ouvrir', 'signaler'], 'VAT ~ seul': [...PREPARER, 15, 'ouvrir', ...vat('vat-ca'), 'signaler'],
    'non testé avant': [...PREPARER, 15, 'ouvrir', 'vat-cc', 'arrivee', 'bus', 'tester', 'signaler'], 'non testé après': [...PREPARER, 15, 'ouvrir', 'vat-cc', 'tester', 'arrivee', 'bus', 'signaler'] };
  const doutes = Object.values(signals).map(g => jouerTout(true, g));
  const vues = doutes.slice(3).map(e => e.manques.join());
  t.ok(vues.join('|') === 'Tester le VAT avant la mesure.|Tester le VAT de nouveau après la mesure.' && doutes[0].manques[0].startsWith('Q1 est encore fermé'),
    'le VAT a sonné : on dit quel test manquait, jamais que cette tension serait douteuse ; signaler sans rien faire : Q1 est encore fermé');
  const prouve = g => V.busProuve(jouerTout(false, [...PREPARER, 15, 'ouvrir', ...g]));
  t.ok(prouve(['vat-cc', 'tester', 'bus', 'tester']) && ![[], ['vat-cc', 'bus', 'tester'], ['vat-cc', 'tester', 'bus'], ['vat-ca', 'tester', 'bus', 'tester']].some(prouve) && !V.busProuve(jouerTout(true, [...PREPARER, 15, 'ouvrir', ...vat()])),
    'bus prouvé vide : bon VAT, muet, testé avant et après, même si l\'arrivée manque');
  t.ok(doutes.every(e => e.fin === 'abandon' && !V.reussi(e) && !e.dangers.length && e.manques.length > 0),
    `décharge en panne, signalée ${Object.keys(signals).join(', ')} : ni réussite, ni faute, et ce qui manquait est dit`);
  const deuxFois = jouerTout(true, [...PREPARER, 15, 'ouvrir', ...vat(), 'vat-ca', 'tester', 'bus', 'signaler']);
  t.ok(V.reussi(deuxFois), 'tension vue par une VAT valable, puis un autre appareil resté muet : le signalement reste une réussite');

  t.section('P21 · recherche de tous les chemins');
  // La règle, relue dans la suite des gestes seulement : ce que l'apprenant a fait, dans l'ordre.
  const sansFaille = (gestes, defaillante, duree) => {
    let min = 0, sep = null, app = null, capot = false, faute = false; const fait = new Set(), essais = [];
    for (const g of gestes) {
      if (typeof g === 'number') min += g;
      else if (/^(vat-|stylo)/.test(g)) { app = g; min++; }
      else if (g === 'arreter') { if (!fait.has(g) && sep === null) { fait.add(g); min++; } }
      else if (g === 'separer') { if (sep === null) { min++; sep = min; } }
      else if (g === 'condamner') { if (sep !== null && !fait.has(g)) { fait.add(g); min += 2; } }
      else if (g === 'identifier') { if (!fait.has(g)) { fait.add(g); min += 2; } }
      else if (g === 'etiquette') fait.add(g);
      else if (g === 'ouvrir') { if (!capot) { if (sep !== null && ['condamner', 'identifier', 'etiquette'].every(x => fait.has(x)) && min - sep >= duree) { capot = true; min++; } else faute = true; } }
      else if (g === 'tester') { if (app) { essais.push(`test ${app}`); min++; } }
      else if (g === 'arrivee' || g === 'bus') { if (app && capot) { min++; essais.push(`${g} ${app}${g === 'bus' && app === 'vat-cc' && defaillante ? ' !' : ''}`); } }
      else {   // toucher ou signaler : la partie s'arrête là
        const encadre = x => essais.some((y, i) => y === x && [essais.slice(0, i), essais.slice(i)].every(l => l.includes(`test ${x.split(' ')[1]}`)));
        const vu = essais.some(x => x.endsWith('!'));
        if (faute) return false;
        if (g === 'signaler') return essais.some((x, i) => x === 'bus vat-cc !' && essais.slice(0, i).includes('test vat-cc') && essais.slice(i).includes('test vat-cc'));
        return capot && !vu && encadre('bus vat-cc') && (encadre('arrivee vat-ca') || encadre('arrivee vat-cc'));
      }
    }
    return false;
  };
  const accords = { chemins: 0, reussis: 0, ecarts: [] };
  const comparer = (gestes, defaillante, duree, e) => {
    accords.chemins++;
    const a = V.reussi(e), b = sansFaille(gestes, defaillante, duree);
    if (a) accords.reussis++;
    if (a !== b && accords.ecarts.length < 3) accords.ecarts.push(`${gestes.join(' ')} (${defaillante ? 'en panne' : 'sain'}, ${duree} min) : ${a}`);
  };
  const copie = e => ({ ...e, essais: [...e.essais], dangers: [...e.dangers], erreurs: [...e.erreurs], reperes: [], journal: [] });
  // 1. Capot ouvert dans les règles : toutes les suites de 6 gestes de mesure au plus, puis toucher ou signaler.
  const MESURES = ['stylo', 'vat-ca', 'vat-cc', 'tester', 'arrivee', 'bus'];
  const explorer = (e, gestes, reste, def, suite) => {
    for (const fin of ['toucher', 'signaler']) { const f = copie(e); V.jouer(f, geste(fin)); comparer([...gestes, fin], def, 15, f); }
    if (reste) for (const g of suite) { const f = copie(e); V.jouer(f, geste(g)); explorer(f, [...gestes, g], reste - 1, def, suite); }
  };
  for (const def of [false, true]) explorer(pret(def), [...PREPARER, 15, 'ouvrir'], 6, def, MESURES);
  // 2. La préparation, dans tous les ordres et avec tous les oublis, puis une VAT complète.
  const permuter = (l, pris = []) => [pris, ...l.flatMap((x, i) => permuter(l.filter((_, j) => j !== i), [...pris, x]))];
  for (const p of permuter([...PREPARER, 15, 'ouvrir'])) for (const def of [false, true]) for (const fin of ['toucher', 'signaler']) {
    const gestes = [...p, ...vat(), fin]; comparer(gestes, def, 15, jouerTout(def, gestes));
  }
  // 3. Au hasard, tous les gestes mêlés, y compris de très longues attentes.
  const tous = [...PREPARER, 'ouvrir', ...MESURES, 1, 5, 20, 200];
  let graine = 7; const alea = n => { graine = (graine * 48271) % 2147483647; return graine % n; };
  for (let i = 0; i < 60000; i++) {
    const duree = V.DUREES[alea(4)], def = alea(2) === 1, debut = alea(2) ? [...PREPARER, duree, 'ouvrir'] : [];
    const gestes = [...debut, ...Array.from({ length: alea(12) }, () => tous[alea(tous.length)]), alea(3) ? 'toucher' : 'signaler'];
    comparer(gestes, def, duree, jouerTout(def, gestes, duree));
  }
  t.ok(accords.ecarts.length === 0 && accords.chemins > 280000 && accords.reussis > 100,
    `${accords.chemins} chemins joués, ${accords.reussis} réussis : exactement ceux où la VAT était complète, sans une seule faute${accords.ecarts.length ? ` — écarts : ${accords.ecarts.join(' ; ')}` : ''}`);

  t.section('P21 · le tirage : sain ou en panne, sans que rien ne l\'annonce');
  const tirages = Array.from({ length: 400 }, V.tirer), pannes = tirages.filter(x => x.defaillante).length;
  t.ok(pannes > 120 && pannes < 280 && V.DUREES.every(d => [true, false].every(p => tirages.some(x => x.duree === d && x.defaillante === p))),
    `400 parties : ${pannes} avec la décharge en panne, tous les temps d'étiquette dans les deux cas`);
  // Avant la VAT du bus, mêmes gestes : mêmes phrases, même écran, minute par minute, que la décharge marche ou non.
  const vuParLApprenant = (def, duree) => { const e = V.demarrer({ defaillante: def, duree }), vus = [];
    for (const g of ['etiquette', 'arreter', 'separer', ...Array(16).fill(0.25), 'condamner', 'identifier', 'ouvrir', duree, 'ouvrir', 'vat-ca', 'tester', 'arrivee', 'bus', 'stylo', 'bus', 'vat-cc', 'tester', 'arrivee']) vus.push(V.jouer(e, geste(g)), V.ecranAllume(e));
    return JSON.stringify([vus, e.journal, e.dangers]); };
  t.ok(V.DUREES.every(d => vuParLApprenant(false, d) === vuParLApprenant(true, d)), 'même suite de gestes jusqu\'à la VAT du bus continu : retours, journal et extinction de l\'écran identiques dans les deux cas');
  const phrases = [false, true].flatMap(def => [...ko.map(k => k.e), patient, deuxFois, jouerTout(def, [...PREPARER, 15, 'ouvrir', ...vat(), 3, 'bus', 'signaler'])]).flatMap(e => e.journal.map(j => j.texte));
  t.ok(phrases.length > 100 && phrases.every(x => !/\d\s*V\b|\bvolts?\b/i.test(x.replace(/~ 90 à 1 000 V|[~⎓] 12 à (?:690|1 000) V/g, ''))), 'aucune tension dans les retours ni dans le journal : seulement ce que montre l\'appareil');

  t.section('P21 · la décharge');
  const courbe = V.DUREES.map(d => { const e = jouerTout(false, ['arreter', 'separer'], d); return [0, d / 2, d].map(m => Math.round(V.bus(e, e.sep + m))); });
  t.ok(courbe.every(([a, b, c]) => a === 540 && b > 50 && b < 80 && c === 8), `appareil sain : ${courbe[0].join(', ')} V à la coupure, à la moitié et au bout du temps de l'étiquette, quel qu'il soit`);
  const reste = V.DUREES.map(d => { const e = jouerTout(true, ['arreter', 'separer'], d); return Math.round(V.bus(e, e.sep + d)); });
  t.ok(reste.every(v => v > 300 && v < 400) && V.DUREES.every(d => { const e = jouerTout(true, ['separer'], d); let v = 541; for (let m = 0; m < 60; m += 0.1) { const n = V.bus(e, e.sep + m); if (n > v) return false; v = n; } return true; }),
    `décharge en panne : encore ${reste.join(', ')} V au bout du temps, et la tension ne remonte jamais`);
}
