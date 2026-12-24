// Mode « Schéma électrique » (#/entrainement/schema) : relier le symbole, l'aspect réel et la fonction de chaque
// appareil. Un catalogue consultable, et des séances de 10 questions tirées du catalogue (schema-donnees.js) :
//   symbole → nom · aspect réel → nom · symbole → aspect réel (choix en images) · aspect réel → fonction.
// genererSeance est pure (tests/progression.mjs, U23) ; le reste dessine.

import { APPAREILS } from './schema-donnees.js';
import { chargerQuestions } from './donnees.js';
import { gagnerXP, noterSession } from './xp.js';
import { afficherBilan, enteteSession } from './entrainement.js';
import { deuxChiffres, frontispice, typo } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { esc } from './util.js';
import { planche, sourceVisuel } from './photos.js';
import { moduleParId } from './progression.js';
import { badgeStatut, noteCorrection } from './statuts.js';

export const TAILLE = 10;
const XP_BONNE = 10;
const TOUCHES = ['A', 'B', 'C', 'D'];
export const TYPES = {
  'symbole-nom': 'Que représente ce symbole ?',
  'aspect-nom': 'Quel est cet appareil ?',
  'symbole-aspect': 'Quel appareil réel correspond à ce symbole ?',
  'aspect-fonction': 'À quoi sert cet appareil dans l\'installation ?'
};

/** Fonction d'un appareil : texte propre, ou rôle d'une question existante. */
export const fonctionDe = (a, roles) => a.fonction ?? roles[a.fonctionDe] ?? '';

/** Types de questions possibles pour un appareil. */
export function typesPossibles(a, roles = {}) {
  return [a.symbole && 'symbole-nom', a.materiel && 'aspect-nom', a.symbole && a.materiel && 'symbole-aspect', a.materiel && fonctionDe(a, roles) && 'aspect-fonction'].filter(Boolean);
}

/**
 * Séance de n questions distinctes (appareil, type). Les leurres d'une question sur un symbole n'ont jamais le même
 * symbole que la bonne réponse (bobine du contacteur / du relais, voyant / lampe).
 * @param {typeof APPAREILS} appareils @param {Record<string, string>} roles @param {(l: any[]) => any[]} hasard
 */
export function genererSeance(appareils, roles, hasard = melanger, n = TAILLE) {
  const paires = hasard(appareils.flatMap(a => typesPossibles(a, roles).map(type => ({ a, type }))));
  const choisies = [];
  const vus = new Set();
  for (const p of paires) {   // un appareil au plus deux fois par séance
    const k = p.a.id;
    if (choisies.filter(x => x.a.id === k).length >= 2 || vus.has(`${k}:${p.type}`)) continue;
    vus.add(`${k}:${p.type}`); choisies.push(p);
    if (choisies.length === n) break;
  }
  return choisies.map(({ a, type }) => {
    const surSymbole = type.startsWith('symbole');
    const leurres = hasard(appareils.filter(x => x.id !== a.id && (!surSymbole || x.symbole !== a.symbole)
      && (type !== 'symbole-aspect' || x.materiel) && (type !== 'aspect-fonction' || fonctionDe(x, roles)))).slice(0, 3);
    const option = x => type === 'symbole-aspect' ? { valeur: x.id, image: x.materiel, libelle: x.nom }
      : type === 'aspect-fonction' ? { valeur: x.id, libelle: fonctionDe(x, roles) } : { valeur: x.id, libelle: x.nom };
    return {
      id: `${a.id}:${type}`, type, appareil: a, enonce: TYPES[type],
      image: surSymbole ? a.symbole : a.materiel, choix: hasard([a, ...leurres].map(option)), bonne: a.id
    };
  });
}

const vignette = (src, alt) => `<img src="${esc(sourceVisuel(src))}" alt="${esc(alt)}" loading="lazy">`;

async function roles() {
  const qs = await chargerQuestions();
  return Object.fromEntries(qs.map(q => [q.id, q.role]));
}

export async function renderSchema({ vue, definirTitre, params }) {
  definirTitre('Schéma électrique');
  const R = await roles();
  if (params?.get('seance') === '1') return jouer(vue, definirTitre, R);
  const catalogue = params?.get('vue') === 'catalogue';
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Schéma électrique', titre: 'Symbole, appareil,', italique: 'fonction', chapo: 'Ce que tu lis sur le schéma, ce que tu vois dans l\'armoire, ce que l\'appareil fait dans l\'installation : les trois à la fois.' })}
    <div class="segments choix-schema" role="group" aria-label="Affichage">
      <a href="#/entrainement/schema"${catalogue ? '' : ' aria-current="true"'}>Séance</a>
      <a href="#/entrainement/schema?vue=catalogue"${catalogue ? ' aria-current="true"' : ''}>Catalogue (${APPAREILS.length})</a>
      <a href="#/entrainement/logique">Logique câblée</a>
    </div>
    ${catalogue ? `
      <ul class="catalogue">${APPAREILS.map(a => {
        const m = moduleParId(a.module);
        return `<li class="fiche-appareil" id="app-${a.id}">
          <div class="fiche-visuels">
            <figure>${a.symbole ? vignette(a.symbole, `Symbole : ${a.nom}`) : '<span class="symbole-absent">Symbole à fournir par le formateur</span>'}<figcaption>Symbole${a.symboleARelire ? ' · à vérifier' : ''}</figcaption></figure>
            <figure>${vignette(a.materiel, `Aspect réel : ${a.nom}`)}<figcaption>Aspect réel</figcaption></figure>
          </div>
          <h3 class="fiche-nom">${esc(a.nom)}</h3>
          <p class="fiche-fonction">${esc(typo(fonctionDe(a, R)))}</p>
          <p class="fiche-meta"><a href="#/entrainement/module?m=${a.module}"><span class="pastille-module">${esc(a.module)}</span> ${esc(m?.titre ?? '')}</a></p>
          ${badgeStatut(`appareil:${a.id}`)}
        </li>`;
      }).join('')}</ul>` : `
      <section class="schema-intro">
        <ul class="stats">
          ${Object.entries(TYPES).map(([, t]) => `<li><span>${esc(t)}</span></li>`).join('')}
        </ul>
        <p class="discret petit">10 questions tirées des ${APPAREILS.length} appareils du catalogue. Les symboles et les fonctions marqués « En relecture » sont nouveaux : à vérifier avec ton formateur.</p>
        <div class="actions"><a class="btn principal" href="#/entrainement/schema?seance=1">Commencer une séance</a></div>
      </section>`}`;
}

function jouer(vue, definirTitre, R) {
  const questions = genererSeance(APPAREILS, R);
  const s = { index: 0, score: 0, xp: 0, resultats: [] };
  const afficher = () => {
    const q = questions[s.index];
    const enImages = q.type === 'symbole-aspect';
    vue.innerHTML = `
      <p class="niveau-seance"><span class="pastille-module">Schéma électrique</span></p>
      ${enteteSession(s.index + 1, s.score, s.resultats, questions.length)}
      <figure class="reco-visuel ${q.type.startsWith('symbole') ? 'symbole' : 'materiel'}">${planche(q.image)}</figure>
      ${badgeStatut(`appareil:${q.appareil.id}`)}
      <h2 class="question">${esc(q.enonce)}</h2>
      <div class="choix${enImages ? ' choix-images' : ''}">
        ${q.choix.map((c, i) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${TOUCHES[i]}</span>${enImages ? `<span class="choix-image">${vignette(c.image, c.libelle)}</span>` : `<span>${esc(typo(c.libelle))}</span>`}</button>`).join('')}
      </div>
      <div id="explication" aria-live="polite"></div>`;
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => repondre(Number(b.dataset.i))));
    window.scrollTo(0, 0);   // l'image d'abord : c'est elle, la question
  };
  const repondre = i => {
    const q = questions[s.index];
    const juste = q.choix[i].valeur === q.bonne;
    vue.querySelectorAll('.choix-btn').forEach((b, j) => {
      b.disabled = true;
      if (q.choix[j].valeur === q.bonne) b.classList.add('juste'); else if (j === i) b.classList.add('faux');
    });
    s.resultats.push(juste);
    vue.querySelector('.session-entete').dataset.commence = '';
    if (juste) {
      s.score++; s.xp += XP_BONNE; gagnerXP(XP_BONNE);
      const score = vue.querySelector('.session-score');
      if (score) score.textContent = `Score ${deuxChiffres(s.score)}`;   // le compteur vers lequel file l'étincelle de l'XP
    }
    const derniere = s.index === questions.length - 1;
    vue.querySelector('#explication').innerHTML = `
      <section class="explication ${juste ? 'est-juste' : 'est-faux'}">
        <p class="verdict"><span class="tampon">${juste ? 'Juste.' : 'Pas encore.'}</span>${juste ? `<span class="gain">+${XP_BONNE} XP</span>` : ''}</p>
        <div class="essentiel">
          ${juste ? '' : `<p class="attendu">C'était : <strong>${esc(q.appareil.nom)}</strong>.</p>`}
          <div class="fiche-reponse">
            ${q.appareil.symbole ? vignette(q.appareil.symbole, 'Symbole') : ''}${vignette(q.appareil.materiel, 'Aspect réel')}
          </div>
          <div class="lecon"><p class="lecon-titre">Dans l'installation</p><p>${esc(typo(fonctionDe(q.appareil, R)))}</p></div>
        </div>
        ${noteCorrection(`appareil:${q.appareil.id}`, { titre: `Schéma : ${q.appareil.nom}` })}
        <div class="action-collee"><button id="suivant" class="btn principal" type="button">${derniere ? 'Voir le rapport' : 'Question suivante'}</button></div>
      </section>`;
    vue.querySelector('#suivant').addEventListener('click', () => {
      s.index++;
      if (s.index < questions.length) return afficher();
      noterSession('schema', s.score);
      afficherBilan(vue, { score: s.score, total: questions.length, xpGagne: s.xp, onRejouer: () => jouer(vue, definirTitre, R),
        suite: { href: '#/entrainement/schema?vue=catalogue', libelle: 'Revoir le catalogue' }, rejouerLibelle: 'Une autre séance' });
    });
  };
  afficher();
}
