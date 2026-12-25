// Mode Cas de panne : interventions de dépannage pas à pas, sans chrono.
// À chaque étape, on choisit une démarche ; chaque choix est expliqué. Une démarche fausse ou
// dangereuse ne bloque pas : on lit pourquoi, puis on choisit autre chose.
// Le contenu vient de data/pannes.json.

import { gagnerXP, noterReponse, noterSession, statsMode, BAREME } from './xp.js';
import { estCritique } from './securite.js';
import { DIFFICULTES, difficulte, etiquetteNiveau } from './difficulte.js';
import { bornier } from './atelier.js';
import { frontispice, typo, deuxChiffres } from './mise-en-page.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, demanderConfiance, blocSurFaux, SANS_XP } from './refaire.js';
import { esc } from './util.js';
import { domaine, filtrerParDomaine, pucesDomaines, barreDomaines } from './domaines.js';
import { blocRisque, ligneNorme, enSavoirPlus, resume, MOTS_POURQUOI } from './tuteur.js';
import { zoneMemo, remplirMemo } from './memos.js';
import { conseilCas, progressionNiveau } from './parcours.js';
import { chargerPannes } from './donnees.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import { mentionSimulation } from './simulation.js';
import * as stockage from './storage.js';
import { modulesMaitrises, feterMaitrisesPratique } from './fete-module.js';
import { MODULES } from './modules-donnees.js';
import { lienModule } from './progression.js';

// suite : le choix permet-il de passer à l'étape suivante ?
const VERDICTS = {
  bon: { tampon: 'Bonne démarche.', classe: 'est-juste', bloc: 'lecon', titre: 'Pourquoi c\'est la bonne démarche', suite: true, borne: 'juste' },
  acceptable: { tampon: 'Possible, mais…', classe: 'est-moyen', bloc: 'piege-terrain', titre: 'Ce qui serait mieux', suite: true, borne: 'moyen' },
  mauvais: { tampon: 'Pas encore.', classe: 'est-faux', bloc: 'diagnostic', titre: 'Pourquoi ce n\'est pas ça', suite: false, borne: 'faux' },
  danger: { tampon: 'Danger.', classe: 'est-danger', bloc: 'alerte-securite', titre: 'Pourquoi c\'est dangereux', suite: false, borne: 'faux' }
};

export async function renderPanne({ vue, definirTitre, params }) {
  definirTitre('Cas de panne');
  const cas = await chargerPannes();
  const choisi = cas.find(c => c.id === params?.get('c'));
  if (choisi) jouer(vue, choisi, cas);
  else afficherListe(vue, cas, domaine(params?.get('d'))?.id ?? '');
}

function afficherListe(vue, tousLesCas, dom) {
  const cas = filtrerParDomaine(tousLesCas, dom);
  const suivi = statsMode('panne').elements;
  const etat = id => suivi[id]?.reussites ? '<span class="etat-lu">Sans faute</span>' : suivi[id]?.essais ? 'Faite' : 'À faire';
  vue.innerHTML = `
    ${frontispice({
      surtitre: 'Cas de panne',
      titre: 'Interventions',
      italique: 'pas à pas',
      chapo: 'Des pannes de terrain. À chaque étape, choisis ta démarche : la sécurité d\'abord, puis la méthode. Le tuteur explique chaque choix, et ce qu\'il aurait coûté.'
    })}
    ${barreDomaines({
      actif: dom,
      href: d => (d ? `#/entrainement/panne?d=${d}` : '#/entrainement/panne'),
      compter: d => filtrerParDomaine(tousLesCas, d).length
    })}
    ${DIFFICULTES.filter(d => cas.some(c => c.niveau === d.n)).map(d => `
      <section>
        <h3 class="section-titre"><span class="section-num">${d.romain}</span><span>${esc(d.nom)}</span></h3>
        ${(p => dom ? '' : `<p class="progression-niveau${p.valide ? ' valide' : ''}">${esc(p.valide && !p.ancien ? 'Cas de ce niveau validés' : `Pour valider ce niveau : ${p.texte}`)}</p>`)(progressionNiveau(stockage.lire(), 'panne', d.n, tousLesCas))}
        ${cas.filter(c => c.niveau === d.n).map(c => `
          <a class="ligne ligne-panne" href="#/entrainement/panne?c=${encodeURIComponent(c.id)}">
            <div>
              <p class="ligne-meta">${pucesDomaines(c.domaines)}${etiquetteNiveau(c.niveau)}</p>
              <h2 class="ligne-titre">${esc(typo(c.titre))}</h2>
              ${(m => m ? `<p class="conseil">${esc(m)}</p>` : '')(conseilCas(stockage.lire(), c, tousLesCas))}
            </div>
            <span class="ligne-fin">${etat(c.id)}</span>
          </a>`).join('')}
      </section>`).join('')}`;
}

// Embranchements (niveau III) : une étape peut porter un `id` et `branche: true` (hors du chemin normal) ; un choix
// peut porter `vers` (id de l'étape suivante, quel que soit son verdict) et `consequence` ({ texte, minutes }) :
// la machine change d'état, le choix ne se rattrape pas, et le rapport chiffre ce qu'il a coûté.
const principales = c => c.etapes.filter(e => !e.branche);
const indexDe = (c, id) => c.etapes.findIndex(e => e.id === id);
// Étape suivante sur le chemin normal (les étapes « branche » ne se rejoignent que par `vers`).
function suivante(c, i) {
  for (let j = i + 1; j < c.etapes.length; j++) if (!c.etapes[j].branche) return j;
  return -1;
}

const horaire = m => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${String(m % 60).padStart(2, '0')}` : ''}` : `${m} min`;

function jouer(vue, c, tousLesCas) {
  const diff = difficulte(c.niveau);
  const partie = {
    etape: 0,
    numero: 1,        // rang de l'étape jouée (les embranchements allongent le parcours)
    consequences: [], // { texte, minutes } : ce que les choix ont coûté
    reussies: 0,      // étapes réussies du premier coup
    alertes: 0,       // choix dangereux
    geste: '',        // le premier choix dangereux, rappelé dans « Mes erreurs »
    surFaux: false,   // « Sûr », mais faux
    confiance: null,  // « Sûr » (vrai) ou « Pas sûr » : demandé une fois, à la dernière décision du cas
    resultats: [],    // état de chaque borne : 'juste' | 'moyen' | 'faux'
    tentes: new Set(),
    ordre: []
  };

  // Nombre d'étapes affiché : le chemin normal, allongé des embranchements déjà parcourus.
  const total = () => Math.max(principales(c).length, partie.numero + (c.etapes[partie.etape].branche ? 1 : principales(c).filter((_, k, l) => c.etapes.indexOf(l[k]) > partie.etape).length));

  const afficherEtape = () => {
    const e = c.etapes[partie.etape];
    partie.tentes = new Set();
    partie.ordre = melanger(e.choix.map((_, i) => i)); // la bonne démarche n'est jamais toujours en A
    const bon = `<div class="bon-intervention"><p class="lecon-titre">Bon d'intervention</p><p>${esc(typo(c.contexte))}</p></div>`;
    vue.innerHTML = `
      <p class="niveau-seance">${etiquetteNiveau(c.niveau, { long: true })}</p>
      <header class="frontispice frontispice-panne">
        <p class="surtitre">Cas de panne</p>
        <p class="reco-domaines">${pucesDomaines(c.domaines)}</p>
        <h2 class="titre-chapitre">${esc(typo(c.titre))}</h2>
        ${badgeStatut(`panne:${c.id}`)}
        ${mentionSimulation()}
      </header>
      ${partie.etape === 0 ? bon : `<details class="approfondir"><summary>Relire le bon d'intervention</summary>${bon}</details>`}
      <div class="session-entete">
        <div class="session-chiffres">
          <span>Étape ${deuxChiffres(partie.numero)}/${deuxChiffres(total())}</span>
          <span class="session-score">${partie.alertes ? `${partie.alertes} alerte${partie.alertes > 1 ? 's' : ''} sécurité` : ''}</span>
        </div>
        ${bornier(partie.numero - 1, partie.resultats, total())}
      </div>
      ${e.branche ? '<p class="etat-machine">Conséquence de ton choix : la situation a changé.</p>' : ''}
      <section class="etape${e.branche ? ' etape-branche' : ''}"${partie.numero > 1 ? ' data-commence' : ''}>
        <p class="situation">${esc(typo(e.situation))}</p>
        <h3 class="question">${esc(typo(e.question))}</h3>
        <div class="choix">
          ${partie.ordre.map((i, rang) => `<button class="choix-btn" type="button" data-i="${i}"><span class="choix-touche">${'ABCD'[rang]}</span><span>${esc(typo(e.choix[i].texte))}</span></button>`).join('')}
        </div>
        <div id="retour-choix"></div>
      </section>`;
    vue.querySelectorAll('.choix-btn').forEach(b => b.addEventListener('click', () => toucher(Number(b.dataset.i), b)));
    window.scrollTo(0, 0);
  };

  // Dernière décision du cas : « Sûr » ou « Pas sûr » avant le verdict ; toucher un autre choix reste possible.
  const toucher = (i, bouton) => {
    const e = c.etapes[partie.etape];
    vue.querySelector('.etape').dataset.commence = '';   // « Retour » demande désormais confirmation (app.js)
    if (partie.confiance !== null || suivante(c, partie.etape) !== -1 || e.choix.some(ch => ch.vers)) return choisir(i);
    vue.querySelectorAll('.choix-btn').forEach(b => b.classList.toggle('choisie', b === bouton));
    demanderConfiance(vue.querySelector('.etape .choix'), sur => { partie.confiance = sur; bouton.classList.remove('choisie'); choisir(i, sur); });
  };

  const choisir = (i, sur = false) => {
    const e = c.etapes[partie.etape];
    const ch = e.choix[i];
    const v = VERDICTS[ch.verdict];
    const premierChoix = partie.tentes.size === 0;
    partie.tentes.add(i);
    if (ch.verdict === 'danger') { partie.alertes++; partie.geste ||= ch.texte; }
    const surFaux = sur && !['bon', 'acceptable'].includes(ch.verdict);
    partie.surFaux ||= surFaux;
    if (premierChoix) {
      partie.resultats.push(v.borne);
      if (ch.verdict === 'bon') partie.reussies++;
      vue.querySelectorAll('.borne')[partie.numero - 1].className = `borne ${v.borne}`;
    }

    vue.querySelectorAll('.choix-btn').forEach(b => {
      const j = Number(b.dataset.i);
      b.disabled = true;
      if (j === i) b.classList.add(v.suite ? (ch.verdict === 'bon' ? 'juste' : 'moyen') : 'faux');
    });

    const cible = ch.vers ? indexDe(c, ch.vers) : v.suite ? suivante(c, partie.etape) : null;
    if (ch.consequence) partie.consequences.push(ch.consequence);
    const libelle = ch.vers ? 'Voir ce qui se passe' : v.suite ? (cible === -1 ? 'Voir le diagnostic final' : 'Étape suivante') : 'Choisir une autre démarche';
    const zone = vue.querySelector('#retour-choix');
    zone.innerHTML = `
      <section class="explication ${v.classe}">
        <p class="verdict"><span class="tampon">${v.tampon}</span>${ch.verdict === 'danger' ? '<span class="gain">Alerte sécurité</span>' : ''}</p>
        <div class="${v.bloc}"><p class="lecon-titre">${v.titre}</p><p>${esc(typo(ch.explication))}</p></div>
        ${surFaux ? blocSurFaux('Ce sera noté dans ton Carnet à la fin du cas.') : ''}
        ${['mauvais', 'danger'].includes(ch.verdict) ? zoneMemo('panne', c.id) : ''}
        ${ch.consequence ? `<div class="consequence"><p class="lecon-titre">Conséquence${ch.consequence.minutes ? ` · +${horaire(ch.consequence.minutes)} d'arrêt` : ''}</p><p>${esc(typo(ch.consequence.texte))}</p></div>` : ''}
        ${noteCorrection(`panne:${c.id}`, { titre: `Cas de panne : ${c.titre}` })}
        <div class="action-collee"><button id="suite" class="btn principal" type="button">${libelle}</button></div>
      </section>`;
    remplirMemo(zone.querySelector('.zone-memo'));
    zone.querySelector('#suite').addEventListener('click', () => {
      if (cible === null) return reessayer();
      if (cible === -1) return finir();
      partie.etape = cible;
      partie.numero++;
      afficherEtape();
    });
    zone.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  // Après une démarche fausse : les choix déjà tentés restent barrés, les autres redeviennent possibles.
  const reessayer = () => {
    vue.querySelector('#retour-choix').innerHTML = '';
    vue.querySelectorAll('.choix-btn').forEach(b => {
      if (partie.tentes.has(Number(b.dataset.i))) { b.classList.add('faux'); b.disabled = true; }
      else b.disabled = false;
    });
    vue.querySelector('.etape .question').scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const finir = () => {
    const parfait = partie.reussies === partie.numero && partie.alertes === 0 && !partie.consequences.length;
    const minutesPerdues = partie.consequences.reduce((t, k) => t + (k.minutes ?? 0), 0);
    const refait = estARefaire('panne', c.id);   // avant noterReponse
    const xp = refait ? 0 : partie.reussies * diff.xp + (parfait ? BAREME.sessionParfaite : 0);
    if (xp) gagnerXP(xp);
    const dejaValide = progressionNiveau(stockage.lire(), 'panne', c.niveau, tousLesCas).valide;
    const maitrisesAvant = modulesMaitrises();
    noterReponse('panne', c.id, parfait, { critique: estCritique('panne', { alertes: partie.alertes }), geste: partie.geste, surFaux: partie.surFaux });
    noterSession('panne', partie.reussies, c.niveau, undefined, partie.alertes > 0);
    feterMaitrisesPratique(maitrisesAvant);   // annonce différée : elle s'affiche par-dessus le bilan
    const progression = progressionNiveau(stockage.lire(), 'panne', c.niveau, tousLesCas);

    const cause = resume(c.conclusion.cause, MOTS_POURQUOI);
    // « Cas terminé » : certains cas n'ont pas de panne à trouver (consignation) ; un geste dangereux est nommé tel quel.
    const message = parfait ? 'Intervention exemplaire.' : partie.alertes ? 'Cas terminé, avec un geste dangereux : relis l\'alerte sécurité.' : 'Cas terminé.';
    // La suite reste dans le module : un cas pas encore réussi, sinon sa fiche. Cas hors module : le suivant de la liste.
    const mod = MODULES.find(m => m.panne.includes(c.id));
    const elements = stockage.lire().stats?.panne?.elements ?? {};
    const prochain = mod ? tousLesCas.find(x => x !== c && mod.panne.includes(x.id) && !(elements[x.id]?.reussites > 0)) : tousLesCas[tousLesCas.indexOf(c) + 1];
    vue.innerHTML = `
      <section class="bilan">
        <p class="surtitre">Diagnostic final</p>
        ${badgeStatut(`panne:${c.id}`)}
        <p class="bilan-score">${deuxChiffres(partie.reussies)}<small>/${deuxChiffres(partie.numero)}</small></p>
        <p class="bilan-message">${message}</p>
        <p class="bilan-xp">${refait ? SANS_XP : `+${xp} XP · étapes réussies du premier coup`}${partie.alertes ? ` · ${partie.alertes} alerte${partie.alertes > 1 ? 's' : ''} sécurité` : ''}</p>
        ${progression.valide && !dejaValide ? `<p class="tampon-valide" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>Cas de niveau ${difficulte(c.niveau).romain} validés</p>` : ''}
        ${progression.valide ? '' : `<p class="bilan-progression">Pour valider les cas de niveau ${difficulte(c.niveau).romain} : ${esc(progression.texte)}</p>`}
      </section>
      ${mentionSimulation({ detail: true })}
      <section class="rapport-panne">
        ${partie.consequences.length ? `<div class="consequence bilan-degats"><p class="lecon-titre">Ce que tes choix ont coûté${minutesPerdues ? ` · ${horaire(minutesPerdues)} d'arrêt en plus` : ''}</p><ul>${partie.consequences.map(k => `<li>${esc(typo(k.texte))}</li>`).join('')}</ul></div>` : ''}
        <div class="essentiel">
          <div class="lecon"><p class="lecon-titre">La cause</p><p>${esc(typo(cause.court))}</p></div>
          ${blocRisque(c.conclusion.risque)}
        </div>
        ${enSavoirPlus(`
          ${cause.complet ? '' : `<div class="lecon"><p class="lecon-titre">La cause, en détail</p><p>${esc(typo(c.conclusion.cause))}</p></div>`}
          <div class="lecon"><p class="lecon-titre">Le remède</p><p>${esc(typo(c.conclusion.remede))}</p></div>
          ${c.conclusion.piege ? `<div class="piege-terrain"><p class="lecon-titre">Le piège en armoire</p><p>${esc(typo(c.conclusion.piege))}</p></div>` : ''}
          <div class="${c.conclusion.piege ? 'lecon' : 'piege-terrain'}"><p class="lecon-titre">À retenir</p><p>${esc(typo(c.conclusion.lecon))}</p></div>
          ${ligneNorme(c.conclusion.norme)}`, 'En savoir plus : remède, piège, à retenir, norme')}
      </section>
      <div class="actions pousse-bas">
        ${prochain ? `<a class="btn principal" href="#/entrainement/panne?c=${encodeURIComponent(prochain.id)}">Cas suivant</a>` : mod ? `<a class="btn principal" href="${lienModule(mod)}">Retour au module</a>` : ''}
        <button id="recommencer" class="btn${prochain || mod ? '' : ' principal'}" type="button">Refaire ce cas</button>
        <a class="btn" href="#/entrainement/panne">Tous les cas</a>
      </div>`;
    signalerCorrection(vue, 'panne', c.id, refait);
    vue.querySelector('#recommencer').addEventListener('click', () => jouer(vue, c, tousLesCas));
    window.scrollTo(0, 0);
  };

  afficherEtape();
}
