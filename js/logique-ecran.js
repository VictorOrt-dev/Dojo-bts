// Écran « Logique câblée » (#/entrainement/logique) : un exercice par schéma du bâtiment et de l'industrie, en 4 étapes.
// Schéma avec un moteur : deux onglets, « Commande » (les boutons, les bobines) et « Puissance · le moteur ».
// Prédire (ce que fait la cible après une manœuvre), Observer (manœuvrer librement, voir courant et tension),
// Comprendre (le chemin du courant), Compléter (un câblage qui marche mais dangereux compte comme une erreur de sécurité).
// Les bonnes réponses viennent du moteur (js/logique.js), jamais des données.

import { simuler, avancerTemps, commandes, dessinerLogique, evaluer, variante, tracer, derouler } from './logique.js';
import { gagnerXP, noterReponse, noterSession } from './xp.js';
import { estCritique } from './securite.js';
import { afficherBilan } from './entrainement.js';
import { frontispice, typo } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, libelleGain } from './refaire.js';
import { esc } from './util.js';
import { badgeStatut } from './statuts.js';
import { blocRisque, ligneNorme } from './tuteur.js';
import { chargerLogique } from './logique-donnees.js';
import { jouerAutomate } from './automate-ecran.js';
import { COULEUR_TENSION, symbole } from './symboles.js';

const XP_BONNE = 10;
const TOUCHES = ['A', 'B', 'C', 'D'];
const ETAPES = ['Prédire', 'Observer', 'Comprendre', 'Compléter'];
const DUREE_APPUI = 700;

// Ce que chaque danger veut dire, en clair. Plusieurs raisons peuvent s'ajouter (ex. coupure du neutre + lampe éteinte
// restée sous tension) : on garde les textes distincts.
const DANGERS = {
  'coupure-neutre': 'La commande coupe le neutre au lieu de la phase. Éteinte, la lampe reste reliée à la phase : en changeant l\'ampoule, tu peux la toucher. Règle : la commande coupe toujours la phase.',
  'eteint-sous-tension': 'Lampe éteinte, elle reste reliée à la phase : la toucher peut t\'électriser.',
  'court-circuit': 'Court-circuit : deux conducteurs à des potentiels différents (la phase et le neutre ou le PE, deux phases, le 24 V et le 0 V) sont reliés sans récepteur entre eux. La protection doit couper aussitôt, et l\'arc peut brûler et projeter du métal fondu.',
  'marche-intempestive': 'Le moteur tourne alors que le schéma juste l\'arrête : l\'arrêt n\'a plus d\'effet. On ne peut plus stopper la machine, même en cas d\'accident.',
  'moteur-bloque': 'Le moteur est sous tension mais ne tourne pas : il chauffe, avec un risque d\'incendie. Le relais thermique doit déclencher.',
  'courant-pe': 'Le courant revient par le conducteur de protection (vert-jaune, PE). Le PE ne porte aucun courant en service normal : il est là pour protéger les personnes en cas de défaut.',
  'pe-actif': 'Règle : le PE ne se raccorde qu\'aux masses et aux bornes de terre, jamais à un appareil comme conducteur actif.',
  'neutre-pe': 'Le neutre est relié au conducteur de protection : une partie du courant revient par le PE : le différentiel peut déclencher sans raison apparente, ou ne plus protéger correctement. Neutre et PE ne se relient jamais dans le circuit.'
};
const SECURITE = 'Ce schéma montre ce qu\'il prévoit, pas l\'installation réelle. Avant de toucher, on identifie le circuit, on le coupe, on condamne et on vérifie l\'absence de tension (VAT) avec un détecteur bipolaire, jamais un tournevis testeur. Intervenir sur une installation demande une formation et une habilitation.';
const LEGENDE = `<p class="legende-logique">
  <span><svg width="34" height="10" aria-hidden="true"><defs><marker id="sens-legende" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M1 0.8 L4.6 3 L1 5.2" fill="none" stroke="#0057B8" stroke-width="1.4"/></marker></defs><polyline points="2,5 17,5 32,5" fill="none" stroke="#0057B8" stroke-width="3" marker-mid="url(#sens-legende)"/></svg> courant (les chevrons donnent le sens)</span>
  <span><svg width="34" height="10" aria-hidden="true"><line x1="2" y1="5" x2="32" y2="5" stroke="${COULEUR_TENSION}" stroke-width="1.6" stroke-dasharray="3 3"/></svg> sous tension, sans courant : danger au toucher</span>
  <span class="petit">Fil non marqué : ce schéma n'y prévoit pas de tension. Un appareil dessiné en noir peut être sous tension : regarde les fils qui y arrivent. Ce n'est pas une preuve : sur le terrain, tout fil est sous tension tant qu'il n'est pas vérifié. Les couleurs montrent l'état, pas la couleur du fil.</span>
</p>`;

export async function renderLogique({ vue, definirTitre, params }) {
  definirTitre('Logique câblée');
  const { schemas, exercices } = await chargerLogique();
  const ex = exercices.find(e => e.id === params?.get('e'));
  if (ex?.type === 'automate') {
    const rejouer = () => jouerAutomate({ vue, ex, bandeau, rejouer });
    return rejouer();
  }
  if (ex) return jouer(vue, ex, schemas.find(s => s.id === ex.schema), exercices);
  const groupe = (nom, liste) => `<h2 class="section-titre">${nom}</h2>
    <div class="liste-pratique">${liste.map(e => `<a class="ligne" href="#/entrainement/logique?e=${encodeURIComponent(e.id)}">
      <div><p class="ligne-meta"><span class="pastille-module">${esc(e.module)}</span> ${nom}</p><h2 class="ligne-titre">${esc(e.titre)}</h2></div>
      <span class="ligne-fin">4 étapes</span></a>`).join('')}</div>`;
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Logique câblée', titre: 'Appuie, et regarde', italique: 'le courant', chapo: 'Sur le schéma, prédis ce que fait la lampe ou le moteur, manœuvre les appareils, puis complète le câblage.' })}
    ${groupe('Bâtiment', exercices.filter(e => !industrie(e)))}
    ${groupe('Industrie', exercices.filter(industrie))}
    <p class="discret petit espace">Exercices nouveaux, en relecture : à vérifier avec ton formateur.</p>`;
}

const industrie = e => e.module.startsWith('I');
const MOTEURS = new Set(['moteur-triphase', 'moteur-6-bornes']);
const PARTIES = [['commande', 'Commande'], ['puissance', 'Puissance']];
/** Abscisse qui sépare la puissance (à gauche) de la commande (à droite), ou null sans moteur. */
function separation(def) {
  if (!def.appareils.some(a => MOTEURS.has(a.symbole))) return null;
  // Avant les appareils de commande et l'étiquette de leurs potentiels (24V, 0V, écrite à gauche du point : 30 suffisent
  // pour 3 caractères ; une étiquette plus longue demanderait plus).
  const commande = (def.potentiels ?? []).filter(p => !['L1', 'L2', 'L3', 'N', 'PE'].includes(p.nom)).map(p => p.x - 30);
  const x = Math.min(...def.appareils.filter(a => symbole(a.symbole)?.famille !== 'puissance').map(a => a.x - 45), ...commande);
  return Number.isFinite(x) ? x : null;
}
/** Le schéma recadré sur une partie (viewBox), pour qu'il reste lisible sur un téléphone. */
function recadrer(svg, def, partie) {
  const x = separation(def);
  const m = svg.match(/viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)" width="[\d.]+"/);
  if (x === null || !partie || !m) return svg;
  const [x0, y0, l, h] = m.slice(1).map(Number);
  const [g, d] = partie === 'puissance' ? [x0, x] : [x, x0 + l];
  return svg.replace(m[0], `viewBox="${g} ${y0} ${d - g} ${h}" width="${d - g}"`);
}
const onglets = (def, partie) => (separation(def) === null ? '' : `<nav class="segments deux onglets-logique" aria-label="Partie du schéma">${PARTIES.map(([id, l]) =>
  `<a href="#" data-partie="${id}"${partie === id ? ' aria-current="true"' : ''}>${l}</a>`).join('')}</nav>`);
const bandeau = n => `<div class="logique-etapes"${n > 1 ? ' data-commence' : ''}><ol aria-hidden="true">${ETAPES.map((e, i) => `<li class="${i + 1 === n ? 'en-cours' : i + 1 < n ? 'fait' : ''}"><span>${i + 1}</span></li>`).join('')}</ol>
  <p class="logique-etape-nom">Étape ${n} sur 4 · <strong>${ETAPES[n - 1]}</strong></p></div>`;
const cadre = (svg, legende = true) => `<figure class="logique-cadre">${svg}${legende ? LEGENDE : ''}</figure>`;
const notes = def => (def.textes?.length ? `<ul class="logique-notes">${def.textes.map(t => `<li>${esc(typo(t.t))}</li>`).join('')}</ul>` : '');

/** Phrase d'état, sans jamais dire « hors tension » : éteinte et sans tension prévue = « éteinte » seulement. */
function etatTexte(res) {
  const moteurs = Object.entries(res.moteurs ?? {}).map(([rep, m]) => (m.tourne
    ? `<strong>${esc(rep)} tourne</strong>, sens ${m.sens === 'inverse' ? 'inverse' : 'direct'}${m.couplage ? `, couplé en ${m.couplage === 'etoile' ? 'étoile' : 'triangle'}` : ''}.`
    : res.recepteurs[rep]?.sousTension ? `<strong>${esc(rep)} sous tension mais bloqué</strong> : il chauffe.` : `<strong>${esc(rep)} à l'arrêt.</strong>`));
  const phrases = Object.entries(res.recepteurs).filter(([rep]) => !res.moteurs?.[rep]).map(([rep, e]) => (e.allume ? `<strong>${esc(rep)} allumée.</strong>`
    : e.sousTension ? `<strong>${esc(rep)} éteinte</strong>, mais encore reliée à la phase.` : `<strong>${esc(rep)} éteinte.</strong>`));
  const bobines = Object.entries(res.bobines).map(([rep, on]) => `Bobine ${esc(rep)} ${on ? 'alimentée' : 'au repos'}.`);
  const tempo = Object.entries(res.tempos).filter(([, t]) => t).map(([rep]) => `${esc(rep)} : temporisation en cours.`);
  const alertes = res.anomalies.includes('court-circuit') ? ['<strong>Court-circuit !</strong>'] : [];
  return [...alertes, ...moteurs, ...phrases, ...bobines, ...tempo].join(' ');
}

function jouer(vue, ex, def, exercices) {
  const refait = estARefaire('schema', ex.id);
  const s = { score: 0, xp: 0, total: 2, essaisCompleter: 0, danger: false };
  let partie = separation(def) === null ? null : 'commande';
  const dessin = (d, r, o) => recadrer(dessinerLogique(d, r, o), def, partie);
  /** Onglets Commande / Puissance : redessinent le schéma de l'étape en cours. */
  const brancherOnglets = redessiner => vue.querySelectorAll('[data-partie]').forEach(a => a.addEventListener('click', ev => {
    ev.preventDefault();
    partie = /** @type {HTMLElement} */ (a).dataset.partie ?? partie;
    vue.querySelectorAll('[data-partie]').forEach(b => (b === a ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
    redessiner();
  }));
  const titre = `<p class="niveau-seance"><span class="pastille-module">${esc(ex.module)} · ${esc(ex.titre)}</span></p>`;
  const gagner = () => { s.score++; if (!refait) { s.xp += XP_BONNE; gagnerXP(XP_BONNE); } };
  const gain = libelleGain(refait ? 0 : XP_BONNE, { raison: '' });

  const predire = () => {
    const p = ex.predire;
    const options = melanger(p.options.map((o, i) => ({ ...o, i })));
    const attendu = JSON.stringify(tracer(def, p.manoeuvres, p.cible));
    partie &&= 'commande';
    vue.innerHTML = `${titre}${bandeau(1)}${onglets(def, partie)}
      <div id="schema-predire">${cadre(dessin(def, simuler(def), { halo: p.halo }))}</div>
      <p class="discret petit schema-avant">Schéma dessiné avant toute manœuvre, déjà sous tension. À toi d'imaginer la suite.</p>
      ${badgeStatut(`logique:${ex.id}`)}
      <h2 class="question">${esc(typo(p.question))}</h2>
      <div class="choix">${options.map((o, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${TOUCHES[i]}</span><span>${esc(typo(o.libelle))}</span></button>`).join('')}</div>
      <div id="explication" aria-live="polite"></div><div id="notes-schema"></div>`;   // les notes donnent la réponse : elles attendent
    brancherOnglets(() => { vue.querySelector('#schema-predire').innerHTML = cadre(dessin(def, simuler(def), { halo: p.halo })); });
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => {
      const choisi = options[Number(b.dataset.i)];
      const juste = JSON.stringify(choisi.trace) === attendu;
      vue.querySelectorAll('.choix-btn').forEach((x, j) => {
        x.disabled = true;
        if (JSON.stringify(options[j].trace) === attendu) x.classList.add('juste'); else if (x === b) x.classList.add('faux');
      });
      vue.querySelector('.logique-etapes').dataset.commence = '';
      if (juste) gagner();
      vue.querySelector('#notes-schema').innerHTML = notes(def);
      const bonne = options.find(o => JSON.stringify(o.trace) === attendu);
      vue.querySelector('#explication').innerHTML = `
        <section class="explication ${juste ? 'est-juste' : 'est-faux'}">
          <p class="verdict"><span class="tampon">${juste ? 'Juste.' : 'Pas encore.'}</span>${juste ? gain : ''}</p>
          ${juste ? '' : `<p class="attendu">C'était : <strong>${esc(typo(bonne.libelle))}</strong></p>`}
          <p>Fais-le toi-même : manœuvre les appareils et regarde le courant.</p>
          <div class="action-collee"><button id="suivant" class="btn principal" type="button">Observer</button></div>
        </section>`;
      vue.querySelector('#suivant').addEventListener('click', observer);
    }));
  };

  let etat = {}, actionnes = new Set(), res = null;
  const observer = () => {
    etat = {}; actionnes = new Set(); res = simuler(def);
    const cmds = commandes(def);
    // Poussoir : revient seul au relâchement. Le relais thermique aussi (shortcut: réarmé seul au bout de DUREE_APPUI,
    // alors qu'un vrai relais reste déclenché jusqu'au réarmement à la main ; à modéliser si un exercice porte sur le réarmement).
    const poussoir = rep => def.appareils.some(a => a.repere === rep && (a.symbole.startsWith('bp-') || a.symbole === 'contact-thermique'));
    const marcheArret = def.appareils.some(a => a.symbole === 'bp-arret');   // sinon (éclairage), un poussoir reste un poussoir
    const libelle = rep => {
      const sym = def.appareils.find(a => a.repere === rep && ['contact-thermique', 'commutateur'].includes(a.symbole))?.symbole;
      return sym === 'contact-thermique' ? 'Relais thermique · simuler une surcharge' : sym === 'commutateur' ? 'Commutateur · tourner'
        : marcheArret && poussoir(rep) ? `${def.appareils.some(a => a.repere === rep && a.symbole === 'bp-arret') ? 'Arrêt' : 'Marche'} · appuyer`
        : poussoir(rep) ? 'Poussoir · appuyer' : 'Interrupteur · basculer';
    };
    const travail = [...new Set(def.appareils.filter(a => a.symbole === 'bobine-travail').map(a => a.repere))];
    vue.innerHTML = `${titre}${bandeau(2)}${onglets(def, partie)}
      <div id="schema-vivant">${cadre(dessin(def, res))}</div>
      <p class="etat-circuit" role="status" id="etat-circuit">${etatTexte(res)}</p>
      <div class="commandes">${cmds.map(rep => `<button class="commande" type="button" data-rep="${esc(rep)}"${poussoir(rep) ? '' : ' aria-pressed="false"'}>
        <span class="rep">${esc(rep)}</span><span class="commande-texte">${libelle(rep)}</span></button>`).join('')}
        <button class="commande temps" type="button" id="temps" hidden><span class="rep">⏱</span><span class="commande-texte">Laisser passer le temps réglé</span></button>
      </div>
      <p class="discret petit">Essaie librement : chaque appareil se commande ici, le schéma suit.</p>
      <div class="actions"><button id="pourquoi" class="btn principal" type="button">Pourquoi ?</button></div>`;
    const maj = () => {
      res = simuler(def, { actionnes: [...actionnes], avant: etat });
      etat = res.etat;
      vue.querySelector('#schema-vivant').innerHTML = cadre(dessin(def, res));
      vue.querySelector('#etat-circuit').innerHTML = etatTexte(res);
      // « Laisser passer le temps » : une temporisation au repos en cours, ou une bobine temporisée au travail alimentée.
      vue.querySelector('#temps').hidden = !Object.values(res.tempos).some(Boolean) && !travail.some(k => res.bobines[k] && !etat.echus?.[k]);
    };
    brancherOnglets(() => { vue.querySelector('#schema-vivant').innerHTML = cadre(dessin(def, res)); });
    vue.querySelectorAll('.commande[data-rep]').forEach(b => b.addEventListener('click', () => {
      const rep = b.dataset.rep;
      if (poussoir(rep)) {
        if (actionnes.has(rep)) return;
        actionnes.add(rep); b.classList.add('enfoncee'); maj();
        setTimeout(() => { actionnes.delete(rep); b.classList.remove('enfoncee'); if (b.isConnected) maj(); }, DUREE_APPUI);
      } else {
        if (actionnes.has(rep)) actionnes.delete(rep); else actionnes.add(rep);
        b.setAttribute('aria-pressed', String(actionnes.has(rep)));
        b.classList.toggle('enfoncee', actionnes.has(rep));
        maj();
      }
    }));
    vue.querySelector('#temps').addEventListener('click', () => { etat = avancerTemps(etat); maj(); });
    vue.querySelector('#pourquoi').addEventListener('click', comprendre);
  };

  const comprendre = () => {
    // Le chemin du courant : la manœuvre de la prédiction qui allume la cible, pas l'état laissé par « Observer ».
    const etats = derouler(def, ex.predire.manoeuvres);
    const montre = etats.find(r => r.recepteurs[ex.predire.cible]?.allume) ?? etats.at(-1) ?? res;
    vue.innerHTML = `${titre}${bandeau(3)}${onglets(def, partie)}
      <div id="schema-comprendre">${cadre(dessin(def, montre))}</div>
      <section class="explication est-juste">
        <p class="verdict"><span class="tampon">Le chemin du courant</span></p>
        ${ex.comprendre.map(t => `<p>${esc(typo(t))}</p>`).join('')}
        <p class="discret petit">${esc(typo(SECURITE))}</p>
        <div class="action-collee"><button id="suivant" class="btn principal" type="button">Je complète le schéma</button></div>
      </section>`;
    brancherOnglets(() => { vue.querySelector('#schema-comprendre').innerHTML = cadre(dessin(def, montre)); });
    vue.querySelector('#suivant').addEventListener('click', completer);
  };

  const completer = () => {
    const c = ex.completer;
    const base = variante(def, c.base);
    const choix = melanger(c.choix.map(x => ({ ...x })));
    const x0 = separation(def);
    // À la première présentation seulement : « Refaire » garde l'onglet que l'apprenant a choisi.
    if (x0 !== null && !s.essaisCompleter) partie = (c.points ?? [])[0]?.x < x0 ? 'puissance' : 'commande';
    let montre = () => cadre(dessin(base, null, { points: c.points ?? [] }), false);
    vue.innerHTML = `${titre}${bandeau(4)}${onglets(def, partie)}
      <div id="schema-complet">${montre()}</div>
      <h2 class="question">${esc(typo(c.question))}</h2>
      <div class="choix">${choix.map((x, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${TOUCHES[i]}</span><span>${esc(typo(x.libelle))}</span></button>`).join('')}</div>
      <div id="explication" aria-live="polite"></div>`;
    brancherOnglets(() => { vue.querySelector('#schema-complet').innerHTML = montre(); });
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => {
      const x = choix[Number(b.dataset.i)];
      const propose = variante(base, x.variante);
      const avis = evaluer(def, propose, c);
      s.essaisCompleter++;
      vue.querySelectorAll('.choix-btn').forEach(y => { y.disabled = true; });
      b.classList.add(avis.verdict === 'juste' ? 'juste' : 'faux');
      if (avis.verdict === 'juste' && s.essaisCompleter === 1) gagner();
      // Premier essai seulement (comme « Refaire » ailleurs) : une erreur de sécurité attend sur le module jusqu'à ce
      // que l'exercice soit refait juste du premier coup.
      if (s.essaisCompleter === 1) noterReponse('schema', ex.id, avis.verdict === 'juste', { critique: estCritique('logique', { alertes: avis.verdict === 'danger' ? 1 : 0 }), geste: x.libelle });
      montre = () => cadre(dessin(propose, avis.exemple));
      vue.querySelector('#schema-complet').innerHTML = montre();
      const danger = avis.verdict === 'danger';
      if (danger) s.danger = true;
      // Un court-circuit se dit seul ; la coupure du neutre dit déjà que la lampe éteinte reste reliée à la phase.
      const raisons = avis.raisons.includes('court-circuit') ? ['court-circuit']
        : avis.raisons.filter(r => DANGERS[r] && !(r === 'eteint-sous-tension' && avis.raisons.includes('coupure-neutre')));
      // Un court-circuit reste expliqué en entier, même en erreur ordinaire (commande 24 V protégée, D15).
      const explique = danger || raisons.includes('court-circuit');
      const textes = explique ? raisons.map(r => DANGERS[r]) : [];
      vue.querySelector('#explication').innerHTML = `
        <section class="explication ${danger ? 'est-danger' : avis.verdict === 'juste' ? 'est-juste' : 'est-faux'}">
          <p class="verdict"><span class="tampon">${danger ? 'Erreur de sécurité' : avis.verdict === 'juste' ? 'Juste.' : 'Pas encore.'}</span>${danger ? '<span class="gain">Danger</span>' : avis.verdict === 'juste' && s.essaisCompleter === 1 ? (refait ? '<span class="gain">Erreur corrigée</span>' : gain) : ''}</p>
          <p>${esc(typo(x.pourquoi))}</p>
          ${textes.map(t => `<p><strong>${esc(typo(t))}</strong></p>`).join('')}
          ${explique ? `${raisons.includes('court-circuit') ? '' : '<p>Même quand il fonctionne, un câblage dangereux compte comme une erreur.</p>'}${blocRisque(x.risque ?? ex.risque)}${ligneNorme(ex.norme)}` : ''}
          <div class="action-collee"><button id="suivant" class="btn principal" type="button">${avis.verdict === 'juste' ? 'Terminer' : 'Refaire'}</button></div>
        </section>`;
      vue.querySelector('#suivant').addEventListener('click', () => (avis.verdict === 'juste' ? fin() : completer()));
    }));
  };

  const fin = () => {
    noterSession('schema', 0, undefined, undefined, s.danger);   // la séance compte ; le record (sur 10) reste celui du quiz « Schéma électrique »
    const famille = exercices.filter(e => industrie(e) === industrie(ex));
    const suivant = famille[famille.indexOf(ex) + 1];
    afficherBilan(vue, {
      score: s.score, total: s.total, xpGagne: s.xp, onRejouer: () => jouer(vue, ex, def, exercices), rejouerLibelle: 'Refaire cet exercice', refait,
      suite: suivant ? { href: `#/entrainement/logique?e=${encodeURIComponent(suivant.id)}`, libelle: `Exercice suivant : ${suivant.titre}` } : { href: '#/entrainement/logique', libelle: 'Tous les exercices' }
    });
    // L'exercice se termine toujours juste (on refait jusqu'au bout) : le score dit seulement ce qui l'a été du premier coup.
    if (s.score < s.total) vue.querySelector('.bilan-message').textContent = `Exercice terminé${s.danger ? ', avec un geste dangereux à revoir' : ''}. Le score compte les réponses justes du premier coup : refais-le pour le gagner.`;
    signalerCorrection(vue, 'schema', ex.id, refait, s.score === s.total);
  };

  predire();
}
