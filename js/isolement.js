// Mesure d'isolement au mégohmmètre : préparer (consigner, débrancher l'électronique), choisir la tension d'essai
// (250, 500 ou 1 000 V DC) et la durée de l'essai (15 s, 1 min, ou 10 min pour l'indice de polarisation), mesurer entre
// deux points, puis conclure. Les scénarios sont dans data/isolement.json :
// chaque paire de points a sa valeur à 1 minute (mesures["A|B"], sinon « sain ») ; les mesures clés sont celles qui
// révèlent le cas. Un enroulement de machine tournante a un `absorption` : la valeur à 15 s, 30 s et 10 min rapportée à
// celle d'1 minute (le diélectrique se polarise, R monte). DAR = R1 min / R30 s ; IP = R10 min / R1 min (IEC 60034-27-4).
// `ipRequis` : la conclusion n'est validée qu'avec un essai de 10 minutes sur une paire clé.
// `liaisons` : paires reliées par un enroulement (moteur raccordé, alternateur couplé en étoile) : le mégohmmètre lit
// quasiment 0, et ce n'est pas un défaut d'isolement (ni alerte, ni erreur de méthode).
// La fonction lecture() est pure : tests/unitaires.mjs la vérifie sans navigateur.

import { gagnerXP, noterReponse, noterSession, statsMode } from './xp.js';
import { estCritique } from './securite.js';
import { chargerScenarios } from './donnees.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import { mentionSimulation } from './simulation.js';
import { frontispice, typo } from './mise-en-page.js';
import { DIFFICULTES, etiquetteNiveau } from './difficulte.js';
import { pucesDomaines } from './domaines.js';
import { blocRisque, ligneNorme, enSavoirPlus } from './tuteur.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, SANS_XP } from './refaire.js';
import { esc } from './util.js';
import { zoneMemo, remplirMemo } from './memos.js';
import { noterIsolementPropre } from './recompenses.js';
import { modulesMaitrises, feterMaitrisesPratique } from './fete-module.js';

export const TENSIONS_ESSAI = [250, 500, 1000];
export const DUREES = [{ s: 15, nom: '15 s' }, { s: 60, nom: '1 min' }, { s: 600, nom: '10 min · IP' }];
const NOMS_ELECTRONIQUE = { variateur: 'le variateur', automate: 'les cartes de l\'automate', regulateur: 'le régulateur de tension (AVR)' };
// Ce qui attend celui qui touche aux fils sans consigner.
const DANGERS_SANS_CONSIGNER = {
  variateur: 'Ses bornes sont sous tension : tu risques l\'électrisation et l\'arc électrique.',
  automate: 'En 24 V, le danger n\'est pas le choc électrique : la machine peut démarrer et te happer, et l\'armoire peut contenir du 230 ou du 400 V. La carte peut aussi être détruite.',
  regulateur: 'Un groupe de secours peut démarrer seul : pièces en rotation, et 400 V aux bornes.'
};

const deuxDec = v => v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const arrondi = v => Math.round(v * 100) / 100;

// Lecture de l'indice de polarisation (IEC 60034-27-4 ; un enroulement de classe B ou plus attend IP ≥ 2).
export function interpreterIP(ip) {
  if (ip < 1) return { niveau: 'dangereux', texte: 'dangereux : isolant humide ou dégradé, ne pas remettre sous tension' };
  if (ip < 2) return { niveau: 'douteux', texte: 'douteux : vernis vieilli, humidité ou encrassement' };
  if (ip < 4) return { niveau: 'bon', texte: 'bon' };
  return { niveau: 'tres-bon', texte: 'très bon' };
}
// Rapport d'absorption diélectrique : la même tendance, lue en une minute.
export function interpreterDAR(dar) {
  if (dar < 1) return { niveau: 'dangereux', texte: 'mauvais' };
  if (dar < 1.25) return { niveau: 'douteux', texte: 'douteux' };
  if (dar < 1.6) return { niveau: 'bon', texte: 'bon' };
  return { niveau: 'tres-bon', texte: 'très bon' };
}

export const cle = (a, b) => [a, b].sort().join('|');

// Résultat d'un essai : { valeur (MΩ) | null, danger?, degat?, methode?, liaison?, ip?: { r30, r60, r600, dar, ip }, note }.
// liaison : true quand la paire est reliée par un enroulement (`liaisons`) : le 0 lu n'est pas un défaut d'isolement.
// duree : 15, 60 (par défaut) ou 600 secondes.
export function lecture(s, { consigne, debranche, tension, a, b, duree = 60 }) {
  if (a === b) return { valeur: null, note: 'Choisis deux points différents.' };
  if (!consigne) return { valeur: null, danger: 'Mesure d\'isolement sous tension', note: `Le circuit n'est pas consigné : le mégohmmètre injecte ses ${tension ?? s.essaiConseille} V DC sur un réseau sous tension. Appareil détruit, opérateur exposé. On consigne et on vérifie l'absence de tension d'abord.` };
  const brute = s.mesures[cle(a, b)] ?? s.sain;
  const res = { valeur: brute, note: '' };
  if (s.electronique && !debranche) {
    res.degat = `${NOMS_ELECTRONIQUE[s.electronique] ?? 'l\'électronique'} soumis${s.electronique === 'automate' ? 'es' : ''} à ${tension} V DC`;
    res.valeur = Math.min(brute, 0.05);
    res.note = `L'électronique est restée raccordée : ${NOMS_ELECTRONIQUE[s.electronique]} a pris la tension d'essai (composants endommagés), et la mesure passe à travers elle : elle ne veut plus rien dire.`;
    return res;
  }
  if (tension > s.essaiConseille && s.tensionReseau <= 50) {
    res.methode = 'Tension d\'essai trop élevée pour un circuit TBT';
    res.note = `Un circuit ${s.tensionReseau} V s'essaie sous ${s.essaiConseille} V DC : ${tension} V peut claquer des composants restés raccordés (voyants, alimentations). `;
  } else if (tension > s.essaiConseille) {
    res.methode = 'Tension d\'essai trop forte';
    res.note = `Un circuit ${s.tensionReseau} V s'essaie sous ${s.essaiConseille} V DC : sous ${tension} V, l'essai est plus sévère que prévu et peut abîmer des composants restés raccordés (parafoudres, électronique oubliée). `;
  } else if (tension < s.essaiConseille) {
    res.methode = 'Tension d\'essai trop faible';
    res.note = `Sous ${tension} V, un isolant fragilisé peut tenir alors qu'il claquerait sous la tension conseillée (${s.essaiConseille} V DC) : mesure peu probante. `;
  }
  const liaison = s.liaisons?.[cle(a, b)];
  if (liaison) return { ...res, valeur: 0, liaison: true, note: `${res.note}Quasiment 0 : entre ${a} et ${b}, tu mesures à travers ${liaison}. Ce n'est pas un défaut d'isolement : on mesure chaque phase par rapport au PE (ou entre enroulements, barrettes retirées).` };
  const abs = s.absorption;
  if (duree === 15 && abs) {
    res.valeur = arrondi(brute * abs['15']);
    res.methode ??= 'Lecture prise avant 1 minute';
    res.note += `Lecture à 15 s : ${formater(res.valeur)}, et l'aiguille monte encore. Sur un enroulement, le diélectrique se charge et se polarise : on lit à 1 minute, sinon on sous-estime l'isolement. `;
    return res;
  }
  if (duree === 600 && abs) {
    const r30 = arrondi(brute * abs['30']), r600 = arrondi(brute * abs['600']);
    const dar = arrondi(brute / r30), ip = arrondi(r600 / brute);
    res.valeur = r600;
    res.ip = { r30, r60: brute, r600, dar, ip };
    res.note += `Essai de 10 minutes : DAR = ${deuxDec(dar)} (${interpreterDAR(dar).texte}) ; IP = ${deuxDec(ip)} (${interpreterIP(ip).texte}). `;
  } else if (duree === 15) {
    res.note += 'Pas d\'enroulement ici : la lecture est stable dès les premières secondes. ';
  } else if (duree === 600) {
    res.note += 'Pas d\'enroulement ici : la valeur ne bouge plus après 1 minute, l\'IP n\'apporte rien. La lecture à 1 minute suffit. ';
  }
  res.note += brute < s.seuil
    ? `${formater(brute)} : sous le seuil de ${formater(s.seuil)}, isolement insuffisant entre ces deux points.`
    : `${formater(brute)} : au-dessus du seuil de ${formater(s.seuil)}.`;
  return res;
}

export function formater(v) {
  if (v === null || v === undefined) return '—';
  const texte = v >= 100 ? Math.round(v).toLocaleString('fr-FR') : v >= 10 ? v.toLocaleString('fr-FR', { maximumFractionDigits: 1 }) : v.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${texte} MΩ`;
}

let essaiCourant = null;
export const essaiEnCours = () => essaiCourant;   // utilisé par les tests automatisés

export async function renderIsolement({ vue, definirTitre, params }) {
  definirTitre('Mesure d\'isolement');
  const scenarios = await chargerScenarios();
  const s = scenarios.find(x => x.id === params?.get('s'));
  if (s) return jouer(vue, s, scenarios);
  const suivi = statsMode('isolement').elements;
  const statut = id => suivi[id]?.reussites ? '<span class="etat-lu">Réussie</span>' : suivi[id]?.essais ? 'Faite' : 'À faire';
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Mesure d\'isolement', titre: 'Le', italique: 'mégohmmètre', chapo: 'Consigner, débrancher l\'électronique, choisir la tension d\'essai, mesurer chaque conducteur, puis conclure. Comme sur le terrain : une valeur ne dit rien sans son seuil, et parfois sans son historique.' })}
    ${DIFFICULTES.filter(d => scenarios.some(x => x.niveau === d.n)).map(d => `
      <section>
        <h3 class="section-titre"><span class="section-num">${d.romain}</span><span>${esc(d.nom)}</span></h3>
        ${scenarios.filter(x => x.niveau === d.n).map(x => `
          <a class="ligne ligne-isolement" href="#/entrainement/isolement?s=${encodeURIComponent(x.id)}">
            <div>
              <p class="ligne-meta">${pucesDomaines(x.domaines)}${etiquetteNiveau(x.niveau)}</p>
              <h2 class="ligne-titre">${esc(typo(x.titre))}</h2>
            </div>
            <span class="ligne-fin">${statut(x.id)}</span>
          </a>`).join('')}
      </section>`).join('')}`;
}

function jouer(vue, s, scenarios) {
  const etat = essaiCourant = {
    consigne: false, debranche: false, tension: 500, duree: 60, a: s.points[0], b: s.points[s.points.length - 1],
    journal: [], dangers: [], degats: [], methode: [], notePrep: null, valides: new Set(), ip: new Set(), dernier: null, fini: false, choix: null
  };
  const ordreVerdicts = melanger(s.verdicts.map((_, i) => i));

  const afficher = () => {
    if (etat.fini) return rapport();
    const l = etat.dernier;
    vue.innerHTML = `
      <header class="frontispice frontispice-isolement">
        <p class="surtitre">Mesure d'isolement ${etiquetteNiveau(s.niveau, { long: true })}</p>
        <h2 class="titre-chapitre">${esc(typo(s.titre))}</h2>
        ${badgeStatut(`isolement:${s.id}`)}
        ${mentionSimulation()}
      </header>
      <p class="reco-domaines">${pucesDomaines(s.domaines)}</p>
      <div class="bon-intervention"><p class="lecon-titre">Bon d'intervention</p><p>${esc(typo(s.contexte))}</p></div>

      <section class="iso-etape"${etat.journal.length ? ' data-commence' : ''}>
        <p class="surtitre">1 · Préparer</p>
        <div class="actions-iso">
          <button type="button" class="btn${etat.consigne ? ' fait' : ''}" data-prep="consigne" aria-pressed="${etat.consigne}">${etat.consigne ? '✓ Consigné, absence de tension vérifiée' : 'Consigner et vérifier l\'absence de tension'}</button>
          ${s.electronique ? `<button type="button" class="btn${etat.debranche ? ' fait' : ''}" data-prep="debranche" aria-pressed="${etat.debranche}">${etat.debranche ? `✓ ${NOMS_ELECTRONIQUE[s.electronique]} débranché${s.electronique === 'automate' ? 'es' : ''}` : `Débrancher ${NOMS_ELECTRONIQUE[s.electronique]}`}</button>` : ''}
        </div>
        ${etat.notePrep ? `<p class="note-preparation${etat.notePrep.refus ? ' alerte' : ''}" role="status">${esc(typo(etat.notePrep.texte))}</p>` : ''}
      </section>

      <section class="iso-etape instrument megohmmetre">
        <p class="surtitre">2 · Mesurer</p>
        <div class="selecteur trois" role="group" aria-label="Tension d'essai">
          ${TENSIONS_ESSAI.map(u => `<button type="button" data-tension="${u}" aria-pressed="${u === etat.tension}">${u} V DC</button>`).join('')}
        </div>
        <div class="selecteur trois selecteur-duree" role="group" aria-label="Durée de l'essai">
          ${DUREES.map(d => `<button type="button" data-duree="${d.s}" aria-pressed="${d.s === etat.duree}">${d.nom}</button>`).join('')}
        </div>
        <label class="pointe rouge"><span>Rouge</span><select id="iso-a" aria-label="Pointe rouge">${s.points.map(p => `<option${p === etat.a ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
        <label class="pointe noire"><span>Noire</span><select id="iso-b" aria-label="Pointe noire">${s.points.map(p => `<option${p === etat.b ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select></label>
        <div class="lecture-ligne">
          <div class="nixie"><output id="iso-lecture" class="nixie-valeur">${l?.valeur != null ? esc(formater(l.valeur).replace(' MΩ', '')) : ''}</output><span class="unite">MΩ</span></div>
          <button id="tester" class="btn principal" type="button">Tester</button>
        </div>
        ${l?.ip ? `<dl class="iso-ip">
          <div><dt>R30 s</dt><dd>${esc(formater(l.ip.r30))}</dd></div>
          <div><dt>R1 min</dt><dd>${esc(formater(l.ip.r60))}</dd></div>
          <div><dt>R10 min</dt><dd>${esc(formater(l.ip.r600))}</dd></div>
          <div class="indice-${interpreterDAR(l.ip.dar).niveau}"><dt>DAR</dt><dd>${deuxDec(l.ip.dar)}</dd></div>
          <div class="indice-${interpreterIP(l.ip.ip).niveau}"><dt>IP</dt><dd>${deuxDec(l.ip.ip)}</dd></div>
        </dl>` : ''}
        ${l?.note ? `<p class="note-mesure${l.danger || l.degat || l.methode || (l.valeur != null && l.valeur < s.seuil && !l.liaison) ? ' alerte' : ''}">${esc(typo(l.note))}</p>` : ''}
      </section>

      ${etat.journal.length ? `<details class="approfondir journal" open><summary>Mesures relevées (${etat.journal.length})</summary>
        <ol>${etat.journal.map(j => `<li>${esc(j)}</li>`).join('')}</ol></details>` : ''}

      <section class="iso-etape">
        <p class="surtitre">3 · Conclure</p>
        <div class="choix">
          ${ordreVerdicts.map((i, rang) => `<button class="choix-btn" type="button" data-verdict="${i}"><span class="choix-touche">${'ABCD'[rang]}</span><span>${esc(typo(s.verdicts[i].texte))}</span></button>`).join('')}
        </div>
      </section>`;

    vue.querySelectorAll('[data-prep]').forEach(b => b.addEventListener('click', () => {
      const p = b.dataset.prep;
      etat.notePrep = null;
      if (p === 'debranche' && !etat.consigne) {   // débrancher ou rebrancher : jamais sans consigner, même en 24 V (D15 suppose la consignation)
        const geste = `${etat.debranche ? 'Rebrancher' : 'Débrancher'} ${NOMS_ELECTRONIQUE[s.electronique]} sans consigner`;
        if (!etat.dangers.includes(geste)) etat.dangers.push(geste);
        etat.notePrep = { refus: true, texte: `Refusé : rien n'est consigné. ${DANGERS_SANS_CONSIGNER[s.electronique]} Consigne d'abord, vérifie l'absence de tension, puis touche aux fils.` };
        etat.journal.push(`${geste} : refusé.`);
        return afficher();
      }
      if (p === 'consigne') etat.consigne = !etat.consigne;
      else etat.debranche = !etat.debranche;
      if (p === 'consigne' && etat.consigne && s.electronique === 'variateur') etat.notePrep = { texte: 'Coupé n\'est pas déchargé : avant de toucher aux bornes d\'un variateur, attends la décharge de ses condensateurs (temps de la notice), puis vérifie l\'absence de tension, bus continu compris (plus de 500 V), avec un VAT prévu pour le continu.' };
      etat.journal.push(p === 'consigne' ? (etat.consigne ? 'Circuit consigné, VAT faite.' : 'Circuit déconsigné.') : (etat.debranche ? 'Électronique débranchée.' : 'Électronique rebranchée.'));
      afficher();
    }));
    vue.querySelectorAll('[data-tension]').forEach(b => b.addEventListener('click', () => { etat.tension = Number(b.dataset.tension); afficher(); }));
    vue.querySelectorAll('[data-duree]').forEach(b => b.addEventListener('click', () => { etat.duree = Number(b.dataset.duree); afficher(); }));
    vue.querySelector('#iso-a').addEventListener('change', ev => { etat.a = ev.target.value; });
    vue.querySelector('#iso-b').addEventListener('change', ev => { etat.b = ev.target.value; });
    vue.querySelector('#tester').addEventListener('click', () => {
      const r = etat.dernier = lecture(s, etat);
      if (r.danger) etat.dangers.push(r.danger);
      if (r.degat && !etat.degats.includes(r.degat)) etat.degats.push(r.degat);
      if (r.methode && !etat.methode.includes(r.methode)) etat.methode.push(r.methode);
      if (r.valeur != null) {
        const duree = DUREES.find(d => d.s === etat.duree).nom.replace(' · IP', '');
        etat.journal.push(`${etat.a} – ${etat.b} sous ${etat.tension} V DC, ${duree} : ${formater(r.valeur)}${r.ip ? ` (DAR ${deuxDec(r.ip.dar)}, IP ${deuxDec(r.ip.ip)})` : ''}${r.degat ? ' (électronique raccordée)' : ''}${r.liaison ? ' (à travers l\'enroulement)' : ''}`);
        if (!r.degat && !r.methode) etat.valides.add(cle(etat.a, etat.b));
        if (r.ip && !r.degat && !r.methode) etat.ip.add(cle(etat.a, etat.b));
      } else if (r.danger) etat.journal.push(`Essai arrêté par l'app (ne compte jamais sur un vrai appareil pour t'arrêter) : ${r.danger.toLowerCase()}.`);
      afficher();
      vue.querySelector('.megohmmetre').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
    vue.querySelectorAll('[data-verdict]').forEach(b => b.addEventListener('click', () => { etat.choix = Number(b.dataset.verdict); etat.fini = true; afficher(); }));
  };

  const rapport = () => {
    const v = s.verdicts[etat.choix];
    const manquantes = s.cles.filter(k => !etat.valides.has(k));
    const ipManquant = s.ipRequis && !s.cles.some(k => etat.ip.has(k));
    const juste = v.bon && !manquantes.length && !ipManquant;
    const parfait = juste && !etat.dangers.length && !etat.degats.length && !etat.methode.length;
    const refait = estARefaire('isolement', s.id);   // avant noterReponse
    const xp = juste && !refait ? Math.max(10, 30 - 15 * etat.dangers.length - 10 * etat.degats.length - 5 * etat.methode.length) + (parfait ? 20 : 0) : 0;
    if (xp) gagnerXP(xp);
    const maitrisesAvant = modulesMaitrises();
    noterReponse('isolement', s.id, juste && !etat.dangers.length, { critique: estCritique('isolement', { alertes: etat.dangers.length }), geste: etat.dangers[0] });
    if (juste && !etat.degats.length) noterIsolementPropre(s.id);
    noterSession('isolement', juste ? 1 : 0, undefined, undefined, etat.dangers.length > 0);
    feterMaitrisesPratique(maitrisesAvant);   // annonce différée : elle s'affiche par-dessus le rapport
    const message = parfait ? 'Mesure de pro.' : juste ? (etat.dangers.length ? 'Bonne conclusion, mais pas en sécurité.' : 'Bonne conclusion.') : v.bon ? 'Bonne intuition, mesures incomplètes.' : 'Conclusion à revoir.';
    const autre = scenarios[scenarios.indexOf(s) + 1];
    vue.innerHTML = `
      <section class="bilan">
        <p class="surtitre">Rapport de mesure</p>
        <p class="bilan-message">${message}</p>
        <p class="bilan-xp">${refait ? SANS_XP : xp ? `+${xp} XP` : 'Pas d\'XP cette fois'}</p>
      </section>
      ${mentionSimulation({ detail: true })}
      ${noteCorrection(`isolement:${s.id}`, { titre: `Isolement : ${s.titre}` })}
      <ul class="stats">
        <li><span>Alertes sécurité</span><span class="mono">${etat.dangers.length}</span></li>
        <li><span>Matériel endommagé</span><span class="mono">${etat.degats.length}</span></li>
        <li><span>Erreurs de méthode</span><span class="mono">${etat.methode.length}</span></li>
        <li><span>Mesures relevées</span><span class="mono">${etat.journal.filter(j => j.includes(' V DC')).length}</span></li>
      </ul>
      ${etat.dangers.length ? `<div class="alerte-securite"><p class="lecon-titre">Gestes dangereux</p><p>${etat.dangers.map(esc).join(' · ')}</p></div>` : ''}
      ${etat.degats.length ? `<div class="consequence"><p class="lecon-titre">Matériel endommagé</p><p>${etat.degats.map(d => esc(typo(d.charAt(0).toUpperCase() + d.slice(1)))).join(' · ')}</p></div>` : ''}
      ${etat.methode.length ? `<div class="diagnostic"><p class="lecon-titre">Méthode</p><p>${etat.methode.map(esc).join(' · ')}</p></div>` : ''}
      ${manquantes.length || ipManquant ? `<div class="diagnostic"><p class="lecon-titre">Mesures qui manquaient</p>
        ${manquantes.length ? `<p>Sans mesure valable entre ${manquantes.map(k => k.replace('|', ' et ')).join(', ')}, la conclusion ne repose sur rien de solide.</p>` : ''}
        ${ipManquant ? '<p>Pas d\'indice de polarisation : sur un enroulement, seul l\'essai de 10 minutes (IP = R10 min / R1 min) montre l\'état du vernis et l\'humidité.</p>' : ''}</div>` : ''}
      <div class="essentiel">
        ${v.bon && !juste ? '<div class="diagnostic"><p class="lecon-titre">Trop tôt pour conclure</p><p>Sans toutes les mesures, on ne remet jamais un circuit sous tension, même si on a deviné juste.</p></div>'
          : `<div class="${v.bon ? 'lecon' : 'diagnostic'}"><p class="lecon-titre">${v.bon ? 'Ta conclusion' : 'Pourquoi ce n\'est pas ça'}</p><p>${esc(typo(v.explication))}</p></div>`}
        <div class="lecon"><p class="lecon-titre">Ce qu'il y avait</p><p>${esc(typo(s.conclusion.cause))}</p></div>
        ${blocRisque(s.conclusion.risque)}
      </div>
      ${juste ? '' : zoneMemo('isolement', s.id)}
      ${enSavoirPlus(`
        <div class="lecon"><p class="lecon-titre">Le remède</p><p>${esc(typo(s.conclusion.remede))}</p></div>
        <div class="piege-terrain"><p class="lecon-titre">Le piège en armoire</p><p>${esc(typo(s.conclusion.piege))}</p></div>
        <div class="lecon"><p class="lecon-titre">Les bons réglages</p><p>${esc(typo(`Tension d'essai ${s.essaiConseille} V DC pour un circuit ${s.tensionReseau} V ; seuil ${formater(s.seuil)}, lu à 1 minute.${s.absorption ? ' Essai de 10 minutes sur l\'enroulement : IP ≥ 2 attendu (DAR ≥ 1,25).' : ''}${s.electronique ? ` Débrancher ${NOMS_ELECTRONIQUE[s.electronique]} avant l'essai.` : ''} Après l'essai, laisser l'appareil décharger le circuit avant de retirer les pointes.`))}</p></div>
        ${ligneNorme(s.conclusion.norme)}`, 'En savoir plus : remède, piège, réglages, norme')}
      <details class="approfondir journal"><summary>Ton journal (${etat.journal.length})</summary><ol>${etat.journal.map(j => `<li>${esc(j)}</li>`).join('')}</ol></details>
      <div class="actions pousse-bas">
        ${autre ? `<a class="btn principal" href="#/entrainement/isolement?s=${encodeURIComponent(autre.id)}">Mesure suivante</a>` : ''}
        <a class="btn${autre ? '' : ' principal'}" href="#/entrainement/isolement?s=${encodeURIComponent(s.id)}&r=${Date.now()}">Refaire cette mesure</a>
        <a class="btn" href="#/entrainement/isolement">Toutes les mesures</a>
      </div>`;
    signalerCorrection(vue, 'isolement', s.id, refait, parfait);
    remplirMemo(vue.querySelector('.zone-memo'));
    window.scrollTo(0, 0);
  };

  afficher();
  window.scrollTo(0, 0);
}
