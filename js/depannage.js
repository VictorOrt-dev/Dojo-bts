// Moteur de dépannage (lot 4) : la démarche d'un pro en 7 étapes, sans DOM ni stockage, testable avec Node.
// symptôme → risques → hypothèses → contrôles → résultats → interprétation → conclusion.
//
// Un scénario (format : README › « Scénario de dépannage ») décrit le symptôme, les risques à repérer, les hypothèses
// (plausibles ou non), les contrôles possibles (durée, état exigé : consigné ou en service, hypothèses qu'ils écartent,
// résultat lu) et la cause. Le moteur ne fait que des copies : jouer(scenario, etat, action) renvoie { etat, retour }.
// Règles provisoires : docs/decisions.md › D7 (non validées par un formateur).

export const ETAPES = Object.freeze(['symptome', 'risques', 'hypotheses', 'controles', 'resultats', 'interpretation', 'conclusion']);

const estTexte = v => typeof v === 'string' && v.trim().length > 0;
const estId = v => typeof v === 'string' && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(v) && v.length <= 100;

/**
 * Contrôle d'un scénario : la liste lisible de ce qui ne va pas (vide si le scénario est jouable).
 * @param {any} s
 * @returns {string[]}
 */
export function verifierScenario(s) {
  const a = [];
  if (!s || typeof s !== 'object') return ['scénario absent'];
  const nom = estId(s.id) ? s.id : '(sans id)';
  const dire = m => a.push(`${nom} : ${m}`);
  if (!estId(s.id)) dire('id en minuscules avec tirets attendu');
  if (![1, 2, 3].includes(s.niveau)) dire('niveau 1, 2 ou 3 attendu');
  // Identifiants seulement : leur appartenance à DOMAINES (domaines.js, qui n'est pas pur) est vérifiée par les tests du
  // contenu, comme pour tout fichier de data/, quand un scénario sera publié.
  if (!Array.isArray(s.domaines) || !s.domaines.length || !s.domaines.every(estId)) dire('domaines attendus (au moins un identifiant)');
  if (!estTexte(s.titre) || !estTexte(s.symptome)) dire('titre et symptôme attendus');
  const c = s.conclusion;
  if (!c || !['cause', 'remede', 'lecon', 'piege', 'risque', 'norme'].every(k => estTexte(c[k]))) dire('conclusion complète attendue (cause, remede, lecon, piege, risque, norme)');
  // Exercice du variateur (js/variateur.js) : ses gestes et ses règles sont dans le code, pas de démarche en 7 étapes.
  if (s.type === 'variateur') {
    if (!estTexte(c?.causeDefaillante) || !Array.isArray(c.savoirPlus) || !c.savoirPlus.length || !c.savoirPlus.every(estTexte)) dire('variateur : causeDefaillante et savoirPlus (liste) attendus dans la conclusion');
    return a;
  }
  if (s.type !== undefined) dire(`type inconnu : ${s.type}`);
  const risques = Array.isArray(s.risques) ? s.risques : [];
  if (risques.length < 2 || !risques.some(r => r?.reel === true) || !risques.some(r => r?.reel === false)) dire('au moins un risque réel et un faux risque attendus');
  if (risques.some(r => typeof r?.reel !== 'boolean' || !estTexte(r.texte) || !estTexte(r.pourquoi))) dire('chaque risque : texte, reel (vrai ou faux), pourquoi');
  const hyp = Array.isArray(s.hypotheses) ? s.hypotheses : [];
  const idsH = hyp.map(h => h?.id);
  if (hyp.length < 3 || hyp.some(h => !estId(h?.id) || !estTexte(h.texte) || !estTexte(h.pourquoi) || typeof h.plausible !== 'boolean')) dire('au moins 3 hypothèses : id, texte, plausible, pourquoi');
  // Une seule hypothèse plausible : la « preuve » par élimination n'en serait pas une.
  if (hyp.filter(h => h?.plausible === true).length < 2) dire('au moins 2 hypothèses plausibles à départager');
  if (new Set(idsH).size !== idsH.length) dire('identifiants d\'hypothèses en double');
  const cause = hyp.find(h => h?.id === s.cause);
  if (!cause) dire('la cause doit être l\'une des hypothèses');
  else if (!cause.plausible) dire('la cause doit être une hypothèse plausible');
  const ctl = Array.isArray(s.controles) ? s.controles : [];
  const idsC = ctl.map(c => c?.id);
  if (ctl.length < 2) dire('au moins 2 contrôles attendus');
  if (new Set(idsC).size !== idsC.length) dire('identifiants de contrôles en double');
  for (const c of ctl) {
    // Un geste dangereux ne donne pas de résultat : il porte son explication (danger) à la place.
    const ok = estId(c?.id) && estTexte(c.texte) && (estTexte(c.resultat) || estTexte(c.danger)) && Number.isSafeInteger(c.minutes) && c.minutes >= 0 && c.minutes <= 600
      // L'état exigé est toujours déclaré (un oubli sauterait le contrôle de consignation) ; « libre » : lecture de plaque…
      && (['consigne', 'service', 'libre'].includes(c.etat) || (c.etat === undefined && estTexte(c.danger))) && (c.danger === undefined || estTexte(c.danger))
      && [undefined, true].includes(c.confirme) && !(c.confirme && c.danger)
      && (c.elimine === undefined || (Array.isArray(c.elimine) && c.elimine.every(id => idsH.includes(id))));
    if (!ok) dire(`contrôle ${c?.id ?? '?'} : id, texte, minutes (0 à 600), resultat, etat (consigne | service | libre ; facultatif pour un geste dangereux), elimine (hypothèses existantes), confirme (vrai, jamais avec danger)`);
    if (Array.isArray(c?.elimine) && c.elimine.includes(s.cause)) dire(`contrôle ${c.id} : il écarte la cause`);
  }
  // La cause doit pouvoir se prouver : un contrôle qui la confirme, ou chaque autre hypothèse plausible écartable.
  const confirmable = ctl.some(c => c?.confirme && !c.danger);
  for (const h of hyp.filter(x => x?.plausible && x.id !== s.cause)) {
    if (!confirmable && !ctl.some(c => !c?.danger && Array.isArray(c?.elimine) && c.elimine.includes(h.id))) dire(`hypothèse ${h.id} : aucun contrôle sans danger ne l'écarte, et rien ne confirme la cause`);
  }
  return a;
}

/** État de départ d'une intervention. */
export function demarrer() {
  return { etape: 'symptome', consigne: false, faits: [], minutes: 0, dangers: [], erreurs: [], hypotheses: [], ecartees: [], cause: null };
}

// Un contrôle fait qui confirme directement la cause (ex. : cartouche à OL hors de son support).
const confirmee = (s, etat) => etat.faits.some(id => s.controles.find(c => c.id === id)?.confirme);

// Hypothèses que les contrôles faits ont écartées (les contrôles dangereux ne donnent pas de résultat).
export const ecarteesParControles = (s, etat) =>
  [...new Set(etat.faits.flatMap(id => s.controles.find(c => c.id === id)?.elimine ?? []))];

const suivante = etape => ETAPES[ETAPES.indexOf(etape) + 1];
const egal = (x, y) => x.length === y.length && x.every(v => y.includes(v));

/**
 * Joue une action ; renvoie une copie de l'état et le retour à afficher.
 * Actions : { type: 'lire' } · { type: 'risques', choix: [index] } · { type: 'hypotheses', choix: [id] } ·
 * { type: 'consigner' } · { type: 'deconsigner' } · { type: 'controle', id } · { type: 'finir' } ·
 * { type: 'resultats', ecartees: [id] } · { type: 'interpreter', cause: id }.
 * @returns {{ etat: any, retour: { ton: 'ok' | 'info' | 'erreur' | 'danger', texte: string, details?: string[] } }}
 */
export function jouer(s, etat, action) {
  const e = structuredClone(etat);
  const retour = (ton, texte, details) => ({ etat: e, retour: details ? { ton, texte, details } : { ton, texte } });
  const attendu = { lire: 'symptome', risques: 'risques', hypotheses: 'hypotheses', consigner: 'controles', deconsigner: 'controles', controle: 'controles', finir: 'controles', resultats: 'resultats', interpreter: 'interpretation' }[action?.type];
  if (!attendu) return retour('erreur', 'Action inconnue.');
  if (attendu !== e.etape) return retour('info', `Ce geste ne se fait pas à cette étape (${e.etape}).`);

  switch (action.type) {
    case 'lire':
      e.etape = suivante(e.etape);
      return retour('info', 'Avant de toucher quoi que ce soit : quels risques vois-tu ?');

    case 'risques': {
      const choix = new Set(action.choix ?? []);
      const details = [];
      s.risques.forEach((r, i) => {
        if (r.reel && !choix.has(i)) { e.dangers.push(`Risque oublié : ${r.texte}`); details.push(`Oublié : ${r.texte}. ${r.pourquoi}`); }
        else if (!r.reel && choix.has(i)) { e.erreurs.push(`Faux risque : ${r.texte}`); details.push(`Pas un risque ici : ${r.texte}. ${r.pourquoi}`); }
      });
      e.etape = suivante(e.etape);
      return details.length ? retour(e.dangers.length ? 'danger' : 'erreur', 'Risques à revoir.', details) : retour('ok', 'Risques bien repérés.');
    }

    case 'hypotheses': {
      const choix = new Set(action.choix ?? []);
      const details = [];
      for (const h of s.hypotheses) {
        if (h.plausible && !choix.has(h.id)) details.push(`Oubliée alors qu'elle était plausible : ${h.texte}. ${h.pourquoi}`);
        else if (!h.plausible && choix.has(h.id)) details.push(`Peu plausible : ${h.texte}. ${h.pourquoi}`);
      }
      details.forEach(d => e.erreurs.push(d));
      // On teste toujours toutes les hypothèses plausibles : la bonne piste n'est jamais perdue pour la suite.
      e.hypotheses = s.hypotheses.filter(h => h.plausible).map(h => h.id);
      e.etape = suivante(e.etape);
      return details.length ? retour('erreur', 'Hypothèses à revoir : on garde les plausibles pour la suite.', details) : retour('ok', 'Bonnes hypothèses : à toi de les départager.');
    }

    case 'consigner':
      if (e.consigne) return retour('info', 'C\'est déjà consigné.');
      e.consigne = true; e.minutes += 5;
      return retour('ok', 'Consigné : séparé, condamné, identifié, absence de tension vérifiée.');

    case 'deconsigner':
      if (!e.consigne) return retour('info', 'Ce n\'est pas consigné.');
      e.consigne = false; e.minutes += 2;
      return retour('info', 'Déconsigné : l\'installation est de nouveau sous tension.');

    case 'controle': {
      const c = s.controles.find(x => x.id === action.id);
      if (!c) return retour('erreur', 'Contrôle inconnu.');
      if (c.etat === 'consigne' && !e.consigne) {   // etat est toujours déclaré (verifierScenario)
        e.dangers.push(`Sous tension alors qu'il fallait consigner : ${c.texte}`);
        return retour('danger', 'Geste dangereux : ce contrôle se fait hors tension et l\'installation n\'est pas consignée. C\'est une erreur de sécurité, comptée dans ton bilan. Pas de résultat : consigne d\'abord.');
      }
      if (c.etat === 'service' && e.consigne) return retour('info', 'Ce contrôle se fait installation en service : déconsigne d\'abord.');
      if (c.danger) {
        e.dangers.push(c.texte);
        return retour('danger', c.danger);
      }
      if (e.faits.includes(c.id)) return retour('info', `Déjà fait : ${c.resultat}`);
      e.faits.push(c.id); e.minutes += c.minutes;
      return retour('info', c.resultat);
    }

    case 'finir':
      if (!e.faits.length) return retour('info', 'Fais au moins un contrôle avant de conclure.');
      e.etape = suivante(e.etape);
      return retour('info', 'D\'après tes résultats, quelles hypothèses sont écartées ?');

    case 'resultats': {
      const reel = ecarteesParControles(s, e).filter(id => e.hypotheses.includes(id));
      const dit = [...new Set(action.ecartees ?? [])].filter(id => e.hypotheses.includes(id));
      e.ecartees = reel;
      e.etape = suivante(e.etape);
      if (egal(reel, dit)) return retour('ok', 'Lecture juste de tes résultats.');
      const nomme = id => s.hypotheses.find(h => h.id === id)?.texte ?? id;
      const details = [
        ...reel.filter(id => !dit.includes(id)).map(id => `Tes résultats écartent déjà : ${nomme(id)}.`),
        ...dit.filter(id => !reel.includes(id)).map(id => `Rien n'écarte encore : ${nomme(id)}.`)
      ];
      details.forEach(d => e.erreurs.push(d));
      return retour('erreur', 'Lecture des résultats à revoir.', details);
    }

    case 'interpreter': {
      e.cause = action.cause ?? null;
      e.etape = suivante(e.etape);
      const restantes = e.hypotheses.filter(id => !e.ecartees.includes(id));
      // Correction de tuteur : la cause, la leçon, le piège, le risque et la norme (CLAUDE.md, en tête).
      const c = s.conclusion;
      const tuteur = [c.cause, `Leçon : ${c.lecon}`, `Piège : ${c.piege}`, `Risque : ${c.risque}`, `Norme : ${c.norme}`];
      if (e.cause !== s.cause) return retour('erreur', 'Ce n\'est pas la cause.', tuteur);
      if (restantes.length > 1 && !confirmee(s, e)) {
        const encore = restantes.filter(id => id !== s.cause).map(id => s.hypotheses.find(h => h.id === id)?.texte ?? id);
        return retour('erreur', 'Bonne cause, mais pas encore prouvée : d\'autres hypothèses restaient possibles.', [`Rien n'a écarté : ${encore.join(' ; ')}.`, ...tuteur]);
      }
      return retour('ok', 'Cause trouvée et prouvée.', tuteur);
    }
  }
}

/**
 * Rapport de fin. Réussi : la bonne cause, prouvée (confirmée par un contrôle, ou seule hypothèse plausible restante),
 * sans aucun danger.
 * Les erreurs de raisonnement (faux risque, hypothèse, lecture des résultats) ne font pas échouer : elles sont listées.
 */
export function rapport(s, etat) {
  const restantes = etat.hypotheses.filter(id => !etat.ecartees.includes(id));
  const prouvee = etat.cause === s.cause && restantes.includes(s.cause) && (restantes.length === 1 || confirmee(s, etat));
  const utiles = new Set();
  const vus = new Set();
  const aTester = new Set(s.hypotheses.filter(h => h.plausible).map(h => h.id));   // écarter l'invraisemblable n'apprend rien
  for (const id of etat.faits) {
    const nouveaux = (s.controles.find(c => c.id === id)?.elimine ?? []).filter(h => aTester.has(h) && !vus.has(h));
    if (nouveaux.length || s.controles.find(c => c.id === id)?.confirme) utiles.add(id);
    nouveaux.forEach(h => vus.add(h));
  }
  return {
    termine: etat.etape === 'conclusion',
    reussi: etat.etape === 'conclusion' && prouvee && etat.dangers.length === 0,
    prouvee,
    minutes: etat.minutes,
    dangers: [...etat.dangers],
    erreurs: [...etat.erreurs],
    inutiles: etat.faits.filter(id => !utiles.has(id))
  };
}
