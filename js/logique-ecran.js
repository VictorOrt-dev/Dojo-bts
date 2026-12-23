// Écran « Logique câblée » (#/entrainement/logique) : un exercice par schéma du bâtiment, en 4 étapes.
// Prédire (ce que fait la cible après une manœuvre), Observer (manœuvrer librement, voir courant et tension),
// Comprendre (le chemin du courant), Compléter (un câblage qui marche mais dangereux compte comme une erreur de sécurité).
// Les bonnes réponses viennent du moteur (js/logique.js), jamais des données.

import { simuler, avancerTemps, commandes, dessinerLogique, evaluer, variante, tracer, derouler } from './logique.js';
import { gagnerXP, noterReponse, noterSession } from './xp.js';
import { estCritique } from './securite.js';
import { afficherBilan } from './entrainement.js';
import { frontispice, typo } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { esc } from './util.js';
import { badgeStatut } from './statuts.js';
import { blocRisque, ligneNorme } from './tuteur.js';
import { chargerLogique } from './logique-donnees.js';
import { COULEUR_TENSION } from './symboles.js';

const XP_BONNE = 10;
const TOUCHES = ['A', 'B', 'C', 'D'];
const ETAPES = ['Prédire', 'Observer', 'Comprendre', 'Compléter'];
const DUREE_APPUI = 700;

// Ce que chaque danger veut dire, en clair. Plusieurs raisons peuvent s'ajouter (ex. coupure du neutre + lampe éteinte
// restée sous tension) : on garde les textes distincts.
const DANGERS = {
  'coupure-neutre': 'La commande coupe le neutre au lieu de la phase. Éteinte, la lampe reste reliée à la phase : en changeant l\'ampoule, tu peux la toucher. Règle : la commande coupe toujours la phase.',
  'eteint-sous-tension': 'Lampe éteinte, elle reste reliée à la phase : la toucher peut t\'électriser.',
  'court-circuit': 'Court-circuit : la phase est reliée directement au neutre ou au PE, sans récepteur entre les deux. La protection doit couper aussitôt, et l\'arc peut brûler et projeter du métal fondu.',
  'courant-pe': 'Le courant revient par le conducteur de protection (vert-jaune, PE). Le PE ne porte aucun courant en service normal : il est là pour protéger les personnes en cas de défaut.',
  'pe-actif': 'Règle : le PE ne se raccorde qu\'aux masses et aux bornes de terre, jamais à un appareil comme conducteur actif.',
  'neutre-pe': 'Le neutre est relié au conducteur de protection : une partie du courant revient par le PE : le différentiel peut déclencher sans raison apparente, ou ne plus protéger correctement. Neutre et PE ne se relient jamais dans le circuit.'
};
const SECURITE = 'Ce schéma montre ce qu\'il prévoit, pas l\'installation réelle. Avant de toucher, on identifie le circuit, on le coupe, on condamne et on vérifie l\'absence de tension (VAT) avec un détecteur bipolaire, jamais un tournevis testeur. Intervenir sur une installation demande une formation et une habilitation.';
const LEGENDE = `<p class="legende-logique">
  <span><svg width="34" height="10" aria-hidden="true"><defs><marker id="sens-legende" viewBox="0 0 6 6" refX="3" refY="3" markerWidth="4" markerHeight="4" orient="auto"><path d="M1 0.8 L4.6 3 L1 5.2" fill="none" stroke="#0057B8" stroke-width="1.4"/></marker></defs><polyline points="2,5 17,5 32,5" fill="none" stroke="#0057B8" stroke-width="3" marker-mid="url(#sens-legende)"/></svg> courant (les chevrons donnent le sens)</span>
  <span><svg width="34" height="10" aria-hidden="true"><line x1="2" y1="5" x2="32" y2="5" stroke="${COULEUR_TENSION}" stroke-width="1.6" stroke-dasharray="3 3"/></svg> sous tension, sans courant : danger au toucher</span>
  <span class="petit">Non marqué : ce schéma n'y prévoit pas de tension. Ce n'est pas une preuve : sur le terrain, tout fil est sous tension tant qu'il n'est pas vérifié. Les couleurs montrent l'état, pas la couleur du fil.</span>
</p>`;

export async function renderLogique({ vue, definirTitre, params }) {
  definirTitre('Logique câblée');
  const { schemas, exercices } = await chargerLogique();
  const ex = exercices.find(e => e.id === params?.get('e'));
  if (ex) return jouer(vue, ex, schemas.find(s => s.id === ex.schema), exercices);
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Logique câblée', titre: 'Appuie, et regarde', italique: 'le courant', chapo: 'Sur le schéma, prédis ce que fait la lampe, manœuvre les appareils, puis complète le câblage.' })}
    <div class="liste-pratique">${exercices.map(e => `<a class="ligne" href="#/entrainement/logique?e=${encodeURIComponent(e.id)}">
      <div><p class="ligne-meta"><span class="pastille-module">${esc(e.module)}</span> Bâtiment</p><h2 class="ligne-titre">${esc(e.titre)}</h2></div>
      <span class="ligne-fin">4 étapes</span></a>`).join('')}</div>
    <p class="discret petit espace">Exercices nouveaux, en relecture : à vérifier avec ton formateur.</p>`;
}

const bandeau = n => `<div class="logique-etapes"><ol aria-hidden="true">${ETAPES.map((e, i) => `<li class="${i + 1 === n ? 'en-cours' : i + 1 < n ? 'fait' : ''}"><span>${i + 1}</span></li>`).join('')}</ol>
  <p class="logique-etape-nom">Étape ${n} sur 4 · <strong>${ETAPES[n - 1]}</strong></p></div>`;
const cadre = (svg, legende = true) => `<figure class="logique-cadre">${svg}${legende ? LEGENDE : ''}</figure>`;
const notes = def => (def.textes?.length ? `<ul class="logique-notes">${def.textes.map(t => `<li>${esc(typo(t.t))}</li>`).join('')}</ul>` : '');

/** Phrase d'état, sans jamais dire « hors tension » : éteinte et sans tension prévue = « éteinte » seulement. */
function etatTexte(res) {
  const phrases = Object.entries(res.recepteurs).map(([rep, e]) => (e.allume ? `<strong>${esc(rep)} allumée.</strong>`
    : e.sousTension ? `<strong>${esc(rep)} éteinte</strong>, mais encore reliée à la phase.` : `<strong>${esc(rep)} éteinte.</strong>`));
  const bobines = Object.entries(res.bobines).map(([rep, on]) => `Bobine ${esc(rep)} ${on ? 'alimentée' : 'au repos'}.`);
  const tempo = Object.entries(res.tempos).filter(([, t]) => t).map(([rep]) => `${esc(rep)} : temporisation en cours.`);
  const alertes = res.anomalies.includes('court-circuit') ? ['<strong>Court-circuit !</strong>'] : [];
  return [...alertes, ...phrases, ...bobines, ...tempo].join(' ');
}

function jouer(vue, ex, def, exercices) {
  const s = { score: 0, xp: 0, total: 2, essaisCompleter: 0 };
  const titre = `<p class="niveau-seance"><span class="pastille-module">${esc(ex.module)} · ${esc(ex.titre)}</span></p>`;
  const gagner = () => { s.score++; s.xp += XP_BONNE; gagnerXP(XP_BONNE); };

  const predire = () => {
    const p = ex.predire;
    const options = melanger(p.options.map((o, i) => ({ ...o, i })));
    const attendu = JSON.stringify(tracer(def, p.manoeuvres, p.cible));
    vue.innerHTML = `${titre}${bandeau(1)}
      ${cadre(dessinerLogique(def, simuler(def), { halo: p.halo }))}${notes(def)}
      ${badgeStatut(`logique:${ex.id}`)}
      <h2 class="question">${esc(typo(p.question))}</h2>
      <div class="choix">${options.map((o, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${TOUCHES[i]}</span><span>${esc(typo(o.libelle))}</span></button>`).join('')}</div>
      <div id="explication" aria-live="polite"></div>`;
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => {
      const choisi = options[Number(b.dataset.i)];
      const juste = JSON.stringify(choisi.trace) === attendu;
      vue.querySelectorAll('.choix-btn').forEach((x, j) => {
        x.disabled = true;
        if (JSON.stringify(options[j].trace) === attendu) x.classList.add('juste'); else if (x === b) x.classList.add('faux');
      });
      if (juste) gagner();
      const bonne = options.find(o => JSON.stringify(o.trace) === attendu);
      vue.querySelector('#explication').innerHTML = `
        <section class="explication ${juste ? 'est-juste' : 'est-faux'}">
          <p class="verdict"><span class="tampon">${juste ? 'Juste.' : 'Pas encore.'}</span>${juste ? `<span class="gain">+${XP_BONNE} XP</span>` : ''}</p>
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
    const poussoir = rep => def.appareils.some(a => a.repere === rep && a.symbole.startsWith('bp-'));
    vue.innerHTML = `${titre}${bandeau(2)}
      <div id="schema-vivant">${cadre(dessinerLogique(def, res))}</div>
      <p class="etat-circuit" role="status" id="etat-circuit">${etatTexte(res)}</p>
      <div class="commandes">${cmds.map(rep => `<button class="commande" type="button" data-rep="${esc(rep)}"${poussoir(rep) ? '' : ' aria-pressed="false"'}>
        <span class="rep">${esc(rep)}</span><span class="commande-texte">${poussoir(rep) ? 'Poussoir · appuyer' : 'Interrupteur · basculer'}</span></button>`).join('')}
        <button class="commande temps" type="button" id="temps" hidden><span class="rep">⏱</span><span class="commande-texte">Laisser passer le temps réglé</span></button>
      </div>
      <p class="discret petit">Essaie librement : chaque appareil se commande ici, le schéma suit.</p>
      <div class="actions"><button id="pourquoi" class="btn principal" type="button">Pourquoi ?</button></div>`;
    const maj = () => {
      res = simuler(def, { actionnes: [...actionnes], avant: etat });
      etat = res.etat;
      vue.querySelector('#schema-vivant').innerHTML = cadre(dessinerLogique(def, res));
      vue.querySelector('#etat-circuit').innerHTML = etatTexte(res);
      vue.querySelector('#temps').hidden = !Object.values(res.tempos).some(Boolean);
    };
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
    vue.innerHTML = `${titre}${bandeau(3)}
      ${cadre(dessinerLogique(def, montre))}
      <section class="explication est-juste">
        <p class="verdict"><span class="tampon">Le chemin du courant</span></p>
        ${ex.comprendre.map(t => `<p>${esc(typo(t))}</p>`).join('')}
        <p class="discret petit">${esc(typo(SECURITE))}</p>
        <div class="action-collee"><button id="suivant" class="btn principal" type="button">Je complète le schéma</button></div>
      </section>`;
    vue.querySelector('#suivant').addEventListener('click', completer);
  };

  const completer = () => {
    const c = ex.completer;
    const base = variante(def, c.base);
    const choix = melanger(c.choix.map(x => ({ ...x })));
    vue.innerHTML = `${titre}${bandeau(4)}
      <div id="schema-complet">${cadre(dessinerLogique(base, null, { points: c.points ?? [] }), false)}</div>
      <h2 class="question">${esc(typo(c.question))}</h2>
      <div class="choix">${choix.map((x, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${TOUCHES[i]}</span><span>${esc(typo(x.libelle))}</span></button>`).join('')}</div>
      <div id="explication" aria-live="polite"></div>`;
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => {
      const x = choix[Number(b.dataset.i)];
      const propose = variante(base, x.variante);
      const avis = evaluer(def, propose);
      s.essaisCompleter++;
      vue.querySelectorAll('.choix-btn').forEach(y => { y.disabled = true; });
      b.classList.add(avis.verdict === 'juste' ? 'juste' : 'faux');
      if (avis.verdict === 'juste' && s.essaisCompleter === 1) gagner();
      // Premier essai seulement (comme « Refaire » ailleurs) : une erreur de sécurité attend sur le module jusqu'à ce
      // que l'exercice soit refait juste du premier coup.
      if (s.essaisCompleter === 1) noterReponse('schema', ex.id, avis.verdict === 'juste', { critique: estCritique('logique', { alertes: avis.verdict === 'danger' ? 1 : 0 }) });
      vue.querySelector('#schema-complet').innerHTML = cadre(dessinerLogique(propose, avis.exemple));
      const danger = avis.verdict === 'danger';
      // Un court-circuit se dit seul ; la coupure du neutre dit déjà que la lampe éteinte reste reliée à la phase.
      const raisons = avis.raisons.includes('court-circuit') ? ['court-circuit']
        : avis.raisons.filter(r => DANGERS[r] && !(r === 'eteint-sous-tension' && avis.raisons.includes('coupure-neutre')));
      const textes = danger ? raisons.map(r => DANGERS[r]) : [];
      vue.querySelector('#explication').innerHTML = `
        <section class="explication ${danger ? 'est-danger' : avis.verdict === 'juste' ? 'est-juste' : 'est-faux'}">
          <p class="verdict"><span class="tampon">${danger ? 'Erreur de sécurité' : avis.verdict === 'juste' ? 'Juste.' : 'Pas encore.'}</span>${danger ? '<span class="gain">Danger</span>' : avis.verdict === 'juste' && s.essaisCompleter === 1 ? `<span class="gain">+${XP_BONNE} XP</span>` : ''}</p>
          <p>${esc(typo(x.pourquoi))}</p>
          ${textes.map(t => `<p><strong>${esc(typo(t))}</strong></p>`).join('')}
          ${danger ? `${raisons.includes('court-circuit') ? '' : '<p>Même quand il fonctionne, un câblage dangereux compte comme une erreur.</p>'}${blocRisque(ex.risque)}${ligneNorme(ex.norme)}` : ''}
          <div class="action-collee"><button id="suivant" class="btn principal" type="button">${avis.verdict === 'juste' ? 'Terminer' : 'Refaire'}</button></div>
        </section>`;
      vue.querySelector('#suivant').addEventListener('click', () => (avis.verdict === 'juste' ? fin() : completer()));
    }));
  };

  const fin = () => {
    noterSession('schema', s.score);
    const i = exercices.indexOf(ex);
    const suivant = exercices[i + 1];
    afficherBilan(vue, {
      score: s.score, total: s.total, xpGagne: s.xp, onRejouer: () => jouer(vue, ex, def, exercices), rejouerLibelle: 'Refaire cet exercice',
      suite: suivant ? { href: `#/entrainement/logique?e=${encodeURIComponent(suivant.id)}`, libelle: `Exercice suivant : ${suivant.titre}` } : { href: '#/entrainement/logique', libelle: 'Tous les exercices' }
    });
  };

  predire();
}
