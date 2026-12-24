// Écran du dépannage en 7 étapes (lot 4 · 4.3) : la liste des scénarios (data/depannage.json), puis une intervention
// jouée par le moteur pur js/depannage.js (symptôme → risques → hypothèses → contrôles → résultats → interprétation →
// conclusion). L'écran ne fait qu'afficher : toutes les règles (sécurité, preuve) sont dans le moteur.
// Le rapport est enregistré (lot 4 · 4.4) : XP, suivi, révision espacée, mise en pratique du module (D8), mémo.

import { ETAPES, demarrer, jouer, rapport } from './depannage.js';
import { renderVariateur } from './variateur-ecran.js';
import { chargerDepannages } from './donnees.js';
import { badgeStatut, noteCorrection } from './statuts.js';
import { mentionSimulation } from './simulation.js';
import { frontispice, typo } from './mise-en-page.js';
import { DIFFICULTES, etiquetteNiveau } from './difficulte.js';
import { pucesDomaines } from './domaines.js';
import { blocRisque, risqueComplet, ligneNorme, enSavoirPlus } from './tuteur.js';
import { melanger } from './hasard.js';
import { estARefaire, signalerCorrection, demanderConfiance, blocSurFaux, SANS_XP } from './refaire.js';
import { esc } from './util.js';
import { gagnerXP, noterReponse, noterSession, statsMode } from './xp.js';
import { estCritique } from './securite.js';
import { zoneMemo, remplirMemo } from './memos.js';
import { modulesMaitrises, feterMaitrisesPratique } from './fete-module.js';

const NOMS_ETAPES = { symptome: 'Symptôme', risques: 'Risques', hypotheses: 'Hypothèses', controles: 'Contrôles', resultats: 'Résultats', interpretation: 'Interprétation', conclusion: 'Conclusion' };
const t = texte => esc(typo(texte));

export async function renderDepannage({ vue, definirTitre, params, auNettoyage }) {
  definirTitre('Dépannage');
  const scenarios = await chargerDepannages();
  const s = scenarios.find(x => x.id === params?.get('s'));
  if (s?.type === 'variateur') return renderVariateur({ vue, s, auNettoyage });
  if (s) return intervenir(vue, s, scenarios);
  const suivi = statsMode('depannage').elements;
  const statut = id => suivi[id]?.reussites ? '<span class="etat-lu">Réussi</span>' : suivi[id]?.essais ? 'Fait' : 'À faire';
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Dépannage en 7 étapes', titre: 'La démarche', italique: 'du dépanneur', chapo: 'Lire le symptôme, repérer les risques, poser les hypothèses, choisir ses contrôles, lire les résultats, puis trouver la cause et la prouver. Un geste dangereux fait échouer l\'intervention, même si la cause est juste.' })}
    ${DIFFICULTES.filter(d => scenarios.some(x => x.niveau === d.n)).map(d => `
      <section>
        <h3 class="section-titre"><span class="section-num">${d.romain}</span><span>${esc(d.nom)}</span></h3>
        ${scenarios.filter(x => x.niveau === d.n).map(x => `
          <a class="ligne ligne-depannage" href="#/entrainement/depannage?s=${encodeURIComponent(x.id)}">
            <div>
              <p class="ligne-meta">${pucesDomaines(x.domaines)}${etiquetteNiveau(x.niveau)}</p>
              <h2 class="ligne-titre">${t(x.titre)}</h2>
            </div>
            <span class="ligne-fin">${statut(x.id)}</span>
          </a>`).join('')}
      </section>`).join('')}`;
}

function intervenir(vue, s, scenarios) {
  let etat = demarrer();
  let dernier = null;          // retour du dernier geste
  const journal = [];          // contrôles faits et refusés, dans l'ordre
  const ordreRisques = melanger(s.risques.map((_, i) => i));
  const ordreHyp = melanger(s.hypotheses.map(h => h.id));
  const ordreCtl = melanger(s.controles.map(c => c.id));
  const choisis = new Set();   // sélection en cours (risques, hypothèses, résultats)
  let surFaux = false;         // « Sûr » de la cause, et faux
  const nomHyp = id => s.hypotheses.find(h => h.id === id)?.texte ?? id;

  const agir = action => {
    const r = jouer(s, etat, action);
    if (r.etat.etape !== etat.etape) choisis.clear();
    // Un contrôle refusé (sécurité, état exigé, déjà fait) n'est pas un contrôle fait : il reste au journal, marqué comme tel.
    const refus = r.retour.ton === 'danger' ? 'Erreur de sécurité, sans résultat : ' : 'Refusé : ';
    if (action.type === 'controle') journal.push(`${r.etat.faits.length > etat.faits.length ? '' : refus}${s.controles.find(c => c.id === action.id)?.texte} : ${r.retour.texte}`);
    etat = r.etat;
    dernier = r.retour;
    afficher();
    vue.querySelector('#dep-retour')?.focus();
  };

  const bascules = (liste, attr) => `<div class="choix choix-multiple">${liste.map(([val, texte]) =>
    `<button class="choix-btn" type="button" ${attr}="${esc(String(val))}" aria-pressed="${choisis.has(String(val))}"><span>${t(texte)}</span></button>`).join('')}</div>`;

  const panneau = () => {
    switch (etat.etape) {
      case 'symptome':
        return '<button id="dep-suivant" class="btn principal" type="button">J\'ai lu : repérer les risques</button>';
      case 'risques':
        return `<p>Coche les risques réels de cette intervention.</p>${bascules(ordreRisques.map(i => [i, s.risques[i].texte]), 'data-choix')}
          <button id="dep-valider" class="btn principal" type="button">Valider les risques</button>`;
      case 'hypotheses':
        return `<p>Coche les causes plausibles, à départager ensuite.</p>${bascules(ordreHyp.map(id => [id, nomHyp(id)]), 'data-choix')}
          <button id="dep-valider" class="btn principal" type="button">Valider mes hypothèses</button>`;
      case 'controles':
        return `<p class="dep-installation">Installation : <strong>${etat.consigne ? 'consignée (hors tension, vérifiée)' : 'sous tension'}</strong> · ${etat.minutes} min d'intervention</p>
          <button id="dep-consigne" class="btn" type="button">${etat.consigne ? 'Déconsigner (remettre sous tension)' : 'Consigner et vérifier l\'absence de tension'}</button>
          <p class="discret">Mesures sous tension : réservées à une personne habilitée pour le mesurage (BR ou BE Mesurage), avec ses équipements de protection (gants isolants, écran facial) et un appareil dont la catégorie et la tension assignée conviennent (CAT III au moins dans un tableau).</p>
          <div class="choix">${ordreCtl.map(id => { const c = s.controles.find(x => x.id === id); const fait = etat.faits.includes(id); return `<button class="choix-btn${fait ? ' fait' : ''}" type="button" data-controle="${esc(id)}"><span>${t(c.texte)}${c.minutes ? ` <span class="discret">· ${c.minutes} min</span>` : ''}${fait ? ' <span class="discret">· fait ✓</span>' : ''}${c.etat === 'service' ? '<span class="discret dep-condition">Se fait sous tension</span>' : ''}</span></button>`; }).join('')}</div>
          <button id="dep-finir" class="btn principal" type="button">J'ai assez de résultats</button>`;
      case 'resultats':
        return `<p>D'après tes résultats, quelles hypothèses sont écartées ?</p>${bascules(ordreHyp.filter(id => etat.hypotheses.includes(id)).map(id => [id, nomHyp(id)]), 'data-choix')}
          <button id="dep-valider" class="btn principal" type="button">Valider ma lecture</button>`;
      case 'interpretation':
        return `<p>Quelle est la cause ?</p><div class="choix">${ordreHyp.filter(id => etat.hypotheses.includes(id)).map(id =>
          `<button class="choix-btn" type="button" data-cause="${esc(id)}"><span>${t(nomHyp(id))}</span></button>`).join('')}</div>`;
      default: return '';
    }
  };

  const afficher = () => {
    if (etat.etape === 'conclusion') return conclure();
    const rang = ETAPES.indexOf(etat.etape);
    vue.innerHTML = `
      <header class="frontispice">
        <p class="surtitre">Dépannage ${etiquetteNiveau(s.niveau, { long: true })}</p>
        <h2 class="titre-chapitre">${t(s.titre)}</h2>
        ${badgeStatut(`depannage:${s.id}`)}
        ${mentionSimulation()}
      </header>
      <p class="reco-domaines">${pucesDomaines(s.domaines)}</p>
      <ol class="etapes-depannage" aria-label="Les 7 étapes">${ETAPES.map((e, i) =>
        `<li${i === rang ? ' aria-current="step"' : i < rang ? ' class="faite"' : ''}>${NOMS_ETAPES[e]}</li>`).join('')}</ol>
      <div class="bon-intervention"><p class="lecon-titre">Symptôme</p><p>${t(s.symptome)}</p></div>
      ${dernier ? retourHtml(dernier) : ''}
      <section class="dep-etape"${rang ? ' data-commence' : ''} aria-labelledby="dep-titre-etape">
        <h3 id="dep-titre-etape" class="surtitre">${rang + 1} · ${NOMS_ETAPES[etat.etape]}</h3>
        ${panneau()}
      </section>
      ${journal.length ? `<details class="approfondir journal" open><summary>Ton journal (${journal.length})</summary>
        <ol>${journal.map(j => `<li>${t(j)}</li>`).join('')}</ol></details>` : ''}`;

    vue.querySelector('#dep-suivant')?.addEventListener('click', () => agir({ type: 'lire' }));
    vue.querySelectorAll('[data-choix]').forEach(b => b.addEventListener('click', () => {
      const v = b.dataset.choix;
      if (choisis.has(v)) choisis.delete(v); else choisis.add(v);
      b.setAttribute('aria-pressed', String(choisis.has(v)));
    }));
    vue.querySelector('#dep-valider')?.addEventListener('click', () => {
      const choix = [...choisis];
      if (etat.etape === 'risques') agir({ type: 'risques', choix: choix.map(Number) });
      else if (etat.etape === 'hypotheses') agir({ type: 'hypotheses', choix });
      else agir({ type: 'resultats', ecartees: choix });
    });
    vue.querySelector('#dep-consigne')?.addEventListener('click', () => agir({ type: etat.consigne ? 'deconsigner' : 'consigner' }));
    vue.querySelectorAll('[data-controle]').forEach(b => b.addEventListener('click', () => agir({ type: 'controle', id: b.dataset.controle })));
    vue.querySelector('#dep-finir')?.addEventListener('click', () => agir({ type: 'finir' }));
    vue.querySelectorAll('[data-cause]').forEach(b => b.addEventListener('click', () => {
      const cause = b.dataset.cause;
      const repondre = sur => { surFaux = sur && cause !== s.cause; agir({ type: 'interpreter', cause }); };
      if (dernier?.ton === 'erreur') return repondre(false);   // l'app vient de corriger sa lecture : la question n'aurait plus de sens
      vue.querySelectorAll('[data-cause]').forEach(x => x.classList.toggle('choisie', x === b));
      demanderConfiance(b.closest('.choix'), repondre);
    }));
  };

  const conclure = () => {
    const r = rapport(s, etat);
    const c = s.conclusion;
    // XP : rien sans réussite (D7 : cause prouvée, aucun geste dangereux) ; bonus sans erreur ni contrôle inutile.
    const refait = estARefaire('depannage', s.id);   // avant noterReponse
    const xp = r.reussi && !refait ? 30 + (r.erreurs.length || r.inutiles.length ? 0 : 20) : 0;
    if (xp) gagnerXP(xp);
    const maitrisesAvant = modulesMaitrises();
    // Un risque oublié n'est pas un geste, et le citer donnerait la réponse de l'exercice à refaire.
    noterReponse('depannage', s.id, r.reussi, { critique: estCritique('depannage', { alertes: r.dangers.length }), geste: r.dangers.find(d => !d.startsWith('Risque oublié')), surFaux });
    noterSession('depannage', r.reussi ? 1 : 0, undefined, undefined, r.dangers.length > 0);
    feterMaitrisesPratique(maitrisesAvant);   // annonce différée : elle s'affiche par-dessus le rapport
    // « De pro » : réussi (D7) ET sans erreur de raisonnement ; réussi avec des erreurs : le dire.
    // Une erreur de sécurité passe avant le diagnostic : le titre l'annonce d'abord (parcours d'avocat-debutant, 2026-12-16).
    const nDangers = r.dangers.length;
    const diagnostic = r.prouvee ? 'cause prouvée' : etat.cause === s.cause ? 'bonne cause, pas encore prouvée' : 'cause à revoir';
    const message = r.reussi ? (r.erreurs.length ? 'Cause trouvée et prouvée, raisonnement à revoir.' : 'Dépannage de pro.')
      : nDangers ? `${nDangers > 1 ? `${nDangers} erreurs` : 'Une erreur'} de sécurité : intervention ratée.`
      : etat.cause === s.cause ? 'Bonne cause, pas encore prouvée.' : 'Cause à revoir.';
    const autre = scenarios[scenarios.indexOf(s) + 1]; // après un échec, « Refaire » passe avant la suite
    const restante = dernier?.details?.find(d => d.startsWith('Rien n\'a écarté'));
    vue.innerHTML = `
      <section class="bilan" id="dep-retour" tabindex="-1">
        <p class="surtitre">Rapport d'intervention</p>
        <p class="bilan-message">${message}</p>
        ${!r.reussi && nDangers ? `<p class="bilan-diagnostic">Diagnostic : ${diagnostic}.</p>` : ''}
        <p class="bilan-xp">${refait ? SANS_XP : xp ? `+${xp} XP` : 'Pas d\'XP cette fois'}</p>
      </section>
      ${nDangers ? `<div class="alerte-securite"><p class="lecon-titre">Erreurs de sécurité</p><ul>${r.dangers.map(d => `<li>${t(d)}</li>`).join('')}</ul></div>` : ''}
      ${surFaux ? blocSurFaux() : ''}
      ${mentionSimulation({ detail: true })}
      ${noteCorrection(`depannage:${s.id}`, { titre: `Dépannage : ${s.titre}` })}
      <ul class="stats">
        <li><span>Temps d'intervention</span><span class="mono">${r.minutes} min</span></li>
        <li><span>Erreurs de sécurité</span><span class="mono">${nDangers}</span></li>
        <li><span>Erreurs de raisonnement</span><span class="mono">${r.erreurs.length}</span></li>
        <li><span>Contrôles inutiles</span><span class="mono">${r.inutiles.length}</span></li>
      </ul>
      ${r.erreurs.length ? `<div class="diagnostic"><p class="lecon-titre">Raisonnement</p><ul>${r.erreurs.map(d => `<li>${t(d)}</li>`).join('')}</ul></div>` : ''}
      ${r.inutiles.length ? `<div class="diagnostic"><p class="lecon-titre">Contrôles qui n'ont rien appris</p><ul>${r.inutiles.map(id => `<li>${t(s.controles.find(x => x.id === id)?.texte ?? id)}</li>`).join('')}</ul></div>` : ''}
      ${restante ? `<div class="diagnostic"><p class="lecon-titre">Pas encore prouvée</p><p>${t(restante)}</p></div>` : ''}
      <div class="essentiel">
        <div class="lecon"><p class="lecon-titre">Ce qu'il y avait</p><p>${t(c.cause)}</p></div>
        <div class="lecon"><p class="lecon-titre">La leçon</p><p>${t(c.lecon)}</p></div>
        ${blocRisque(c.risque, { court: true })}
      </div>
      ${r.reussi ? '' : zoneMemo('depannage', s.id)}
      ${enSavoirPlus(`
        <div class="lecon"><p class="lecon-titre">Le remède</p><p>${t(c.remede)}</p></div>
        <div class="piege-terrain"><p class="lecon-titre">Le piège</p><p>${t(c.piege)}</p></div>
        ${risqueComplet(c.risque)}
        ${ligneNorme(c.norme)}`, 'En savoir plus : remède, piège, norme')}
      ${journal.length ? `<details class="approfondir journal"><summary>Ton journal (${journal.length})</summary><ol>${journal.map(j => `<li>${t(j)}</li>`).join('')}</ol></details>` : ''}
      <div class="actions pousse-bas">
        ${!r.reussi ? `<a class="btn principal" href="#/entrainement/depannage?s=${encodeURIComponent(s.id)}&r=${Date.now()}">Refaire ce dépannage</a>` : ''}
        ${autre ? `<a class="btn${r.reussi ? ' principal' : ''}" href="#/entrainement/depannage?s=${encodeURIComponent(autre.id)}">Dépannage suivant</a>` : ''}
        ${r.reussi ? `<a class="btn${autre ? '' : ' principal'}" href="#/entrainement/depannage?s=${encodeURIComponent(s.id)}&r=${Date.now()}">Refaire ce dépannage</a>` : ''}
        <a class="btn" href="#/entrainement/depannage">Tous les dépannages</a>
      </div>`;
    signalerCorrection(vue, 'depannage', s.id, refait, !r.erreurs.length);
    remplirMemo(vue.querySelector('.zone-memo'));
    window.scrollTo(0, 0);
  };

  afficher();
}

const TONS = { ok: 'lecon', info: 'bon-intervention', erreur: 'diagnostic', danger: 'alerte-securite' };
function retourHtml(r) {
  return `<div id="dep-retour" class="dep-retour ${TONS[r.ton]}" data-ton="${r.ton}" role="status" tabindex="-1">
    <p>${t(r.texte)}</p>${r.details?.length ? `<ul>${r.details.map(d => `<li>${t(d)}</li>`).join('')}</ul>` : ''}</div>`;
}
