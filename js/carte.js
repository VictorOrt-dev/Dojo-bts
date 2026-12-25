// Carte des modules (#/entrainement/carte) et fiche d'un module (#/entrainement/module?m=S01).
// Toute la logique vient de progression.js ; ce fichier ne fait que dessiner.

import * as stockage from './storage.js';
import { PARCOURS } from './modules-donnees.js';
import { carte, etatModule, moduleParId, lienSeance, texteManque, texteCritiques, parcoursSuivis, resumeParcours, ordreDecouverte, libelleMaitrise } from './progression.js';
import { assurerMigration } from './contenu.js';
import { frontispice } from './mise-en-page.js';
import { esc } from './util.js';
import { chargerPannes, chargerDepannages, chargerBanc } from './donnees.js';
import { CIRCUITS } from './banc-profils.js';
import { badgeStatut, compterStatuts } from './statuts.js';
import { MODES_MODULE } from './progression.js';
import { reussiSeul } from './reussites.js';
import { exercicesDuModule } from './logique-donnees.js';

export const STATUTS = {
  verrouille: { libelle: 'Conseillé plus tard', icone: 'cadenas' },
  ouvert: { libelle: 'À découvrir', icone: 'point' },
  'en-cours': { libelle: 'En cours', icone: 'demi' },
  maitrise: { libelle: 'Maîtrisé', icone: 'coche' },
  'a-revoir': { libelle: 'À revoir', icone: 'retour' }
};

const ICONES = {
  cadenas: '<path d="M7 11V8a5 5 0 0 1 10 0v3"/><rect x="5" y="11" width="14" height="10" rx="2"/>',
  point: '<circle cx="12" cy="12" r="4"/>',
  demi: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor"/>',
  coche: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  retour: '<path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v4h4"/>'
};
export const icone = nom => `<svg class="icone" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nom]}</svg>`;

export const etoiles = (n, total = 3) => `<span class="etoiles" role="img" aria-label="${n} étoile${n > 1 ? 's' : ''} sur ${total}">${
  Array.from({ length: total }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'pleine' : ''}" aria-hidden="true"><path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8L12 16.8l-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/></svg>`).join('')}</span>`;

// Anneau de progression (0 à 1), animé à l'apparition par CSS.
export const anneau = (part, contenu = '', taille = 56) => {
  const r = 22, c = 2 * Math.PI * r;
  return `<span class="anneau" style="--part: ${Math.max(0, Math.min(1, part)).toFixed(3)}; --taille: ${taille}px" aria-hidden="true">
    <svg viewBox="0 0 52 52"><circle class="anneau-fond" cx="26" cy="26" r="${r}"/><circle class="anneau-valeur" cx="26" cy="26" r="${r}" stroke-dasharray="${c.toFixed(2)}" style="--c: ${c.toFixed(2)}"/></svg>
    <span class="anneau-contenu">${contenu}</span></span>`;
};

const nomParcours = id => PARCOURS.find(p => p.id === id)?.nom ?? id;

// Une ligne de la carte : un module, son état, ses étoiles, sa progression.
export function noeudModule(e, { compact = false } = {}) {
  const s = STATUTS[e.statut];
  const fiabilite = e.maitrise ? (e.confirme ? ' confirme' : ' provisoire') : '';
  const libelle = e.statut === 'maitrise' ? libelleMaitrise(e) : s.libelle;
  const part = e.total ? e.vus / e.total : e.pratiqueReussie ? 1 : 0;
  const prerequis = e.statut === 'verrouille' ? `<span class="noeud-prerequis">Après ${e.module.prerequis.map(esc).join(', ')}</span>` : '';
  return `
    <a class="noeud noeud-${e.statut}${fiabilite}${compact ? ' compact' : ''}" href="#/entrainement/module?m=${e.module.id}" data-module="${e.module.id}">
      <span class="noeud-pastille" aria-hidden="true">${icone(s.icone)}</span>
      <span class="noeud-corps">
        <span class="noeud-tete"><span class="noeud-id mono">${esc(e.module.id)}</span><span class="noeud-statut">${esc(libelle)}</span></span>
        <span class="noeud-titre">${esc(e.module.titre)}</span>
        ${compact ? '' : `<span class="noeud-jauge" aria-hidden="true"><span style="--part: ${part.toFixed(3)}"></span></span>`}
        ${prerequis}
      </span>
      ${etoiles(e.etoiles)}
    </a>`;
}

export async function renderCarte({ vue, definirTitre }) {
  definirTitre('Parcours');
  await assurerMigration();
  const etat = stockage.lire();
  const etats = carte(etat);
  const suivis = parcoursSuivis(etat);
  const resume = resumeParcours(etat);
  const choix = etat.parcoursChoisi ?? 'les-deux';
  const ordre = ordreDecouverte(suivis);
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Parcours', titre: 'Ta carte', italique: 'des modules', chapo: 'Le socle d\'abord, puis le bâtiment et l\'industrie. Trois étoiles : tout vu, deux séances réussies à 24 h d\'écart, une mise en pratique réussie.' })}
    <p class="surtitre" id="question-parcours">Que veux-tu apprendre ?</p>
    <div class="segments choix-parcours" role="group" aria-labelledby="question-parcours">
      ${[['les-deux', 'Les deux'], ['habitat', 'Bâtiment'], ['industrie', 'Industrie']].map(([id, l]) => `<button type="button" data-parcours="${id}" aria-pressed="${choix === id}">${l}</button>`).join('')}
    </div>
    <div class="resume-parcours">
      ${resume.filter(r => suivis.includes(r.parcours)).map(r => `
        <div class="resume-carte">
          ${anneau(r.maitrises / r.total, `<b>${r.maitrises}</b><small>/${r.total}</small>`)}
          <span><span class="resume-nom">${esc(nomParcours(r.parcours))}</span><span class="resume-detail">${r.etoiles}/${r.total * 3} étoiles</span></span>
        </div>`).join('')}
    </div>
    ${PARCOURS.filter(p => suivis.includes(p.id)).map(p => `
      <section class="carte-parcours carte-p-${p.id}">
        <h3 class="carte-titre"><span>${esc(p.nom)}</span><small>${esc(p.desc)}</small></h3>
        <ol class="chemin">${ordre.filter(id => moduleParId(id).parcours === p.id).map(id => `<li>${noeudModule(etats.find(e => e.module.id === id))}</li>`).join('')}</ol>
      </section>`).join('')}
    <p class="discret petit espace">« Conseillé plus tard » n'est jamais un verrou : un module reste ouvrable, ses prérequis sont seulement recommandés.</p>`;
  vue.querySelectorAll('[data-parcours]').forEach(b => b.addEventListener('click', () => {
    stockage.modifier(e => { e.parcoursChoisi = b.dataset.parcours; });
    renderCarte({ vue, definirTitre });
  }));
}

export async function renderModule({ vue, definirTitre, params }) {
  const m = moduleParId(params?.get('m'));
  if (!m) { location.replace('#/entrainement/carte'); return; }
  definirTitre(`Module ${m.id}`);
  const contenu = await assurerMigration();
  const etat = stockage.lire();
  const e = carte(etat).find(x => x.module.id === m.id) ?? etatModule(etat, m);
  const [cas, memos, iso, depannages, logique, bancs] = await Promise.all([
    chargerPannes().catch(() => []),
    fetch('data/memos.json').then(r => r.json()).catch(() => []),
    fetch('data/isolement.json').then(r => r.json()).catch(() => []),
    chargerDepannages().catch(() => []),
    exercicesDuModule(m.id).catch(() => []),
    m.banc.length ? Promise.all(CIRCUITS.map(c => chargerBanc(c.id).then(b => ({ nom: c.court, pannes: b.pannes })).catch(() => ({ nom: '', pannes: [] })))) : []
  ]);
  const titreMemo = id => (Array.isArray(memos) ? memos : memos.memos ?? []).find(x => x.id === id)?.titre ?? id;
  const titreIso = id => (Array.isArray(iso) ? iso : iso.scenarios ?? []).find(x => x.id === id)?.titre ?? id;
  const titreCas = id => cas.find(c => c.id === id)?.titre ?? id;
  const niveau = (mode, id) => (mode === 'depannage' ? depannages : contenu[mode])?.find(x => x.id === id)?.niveau;
  const el = (mode, id) => etat.stats?.[mode]?.elements?.[id];
  const machine = id => { const nom = bancs.find(b => b.pannes.some(p => p.id === id))?.nom; return nom ? ` · ${nom.toLowerCase()}` : ''; };
  // Lot 2 · 2.3 : une réussite seulement avec aide (indices) est distinguée ; elle ne compte pas pour la maîtrise.
  const etatEl = (mode, id) => el(mode, id)?.critique ? '<span class="etat-critique">Erreur de sécurité</span>'
    : reussiSeul(el(mode, id)) ? '<span class="etat-lu">Réussi</span>'
    : el(mode, id)?.reussites > 0 ? '<span class="etat-aide">Réussi avec aide</span>' : el(mode, id)?.essais ? 'Fait' : 'À faire';
  // Par niveau croissant (cas et dépannages ; banc et mesure, sans niveau affiché, à la suite, dans leur ordre).
  const pratique = [
    ...m.panne.map(id => ({ href: `#/entrainement/panne?c=${encodeURIComponent(id)}`, titre: titreCas(id), type: 'Cas de panne', mode: 'panne', id })),
    // Banc : la panne reste cachée (son identifiant la trahirait) ; seuls son rang et sa machine sont affichés.
    ...m.banc.map((id, i) => ({ href: `#/entrainement/banc?panne=${encodeURIComponent(id)}`, titre: `Panne cachée n° ${i + 1}`, type: `Banc de mesure${machine(id)}`, mode: 'banc', id })),
    ...m.isolement.map(id => ({ href: `#/entrainement/isolement?s=${encodeURIComponent(id)}`, titre: titreIso(id), type: 'Mesure d\'isolement', mode: 'isolement', id })),
    ...m.depannage.map(id => ({ href: `#/entrainement/depannage?s=${encodeURIComponent(id)}`, titre: depannages.find(x => x.id === id)?.titre ?? id, type: 'Dépannage', mode: 'depannage', id }))
  ].sort((a, b) => (niveau(a.mode, a.id) ?? 9) - (niveau(b.mode, b.id) ?? 9));
  // Erreurs critiques en attente (lot 2 · 2.2) : l'exercice à réussir de nouveau. Un cas, une panne ou une mesure se
  // refait directement ; une question (ou, d'une sauvegarde modifiée à la main, un calcul) revient dans la révision.
  const aRefaire = e.critiques.map(c => {
    const exercice = pratique.find(p => p.mode === c.mode && p.id === c.id);
    if (exercice) return { ...exercice, action: 'À refaire' };
    if (c.mode === 'logique') return { href: `#/entrainement/logique?e=${encodeURIComponent(c.id)}`, type: 'Logique câblée', titre: logique.find(x => x.id === c.id)?.titre ?? c.id, action: 'À refaire' };
    return c.mode === 'calcul'
      ? { href: '#/entrainement/revision', type: 'Calcul', titre: 'Calcul à reprendre', action: 'Dans ta révision' }
      : { href: '#/entrainement/revision', type: 'Question de reconnaissance', titre: 'Question de sécurité manquée', action: 'Dans ta révision' };
  });
  // Questions vues, séances faites ou la suivante pas encore comptée (D14) : la pratique est la prochaine étape.
  const seanceFaite = e.vus === e.total && (e.seancesReussies >= e.seancesRequises || e.prochaineLe > Date.now());
  const aPratiquer = seanceFaite && !e.maitrise && e.pratiqueRequise && !e.pratiqueReussie && pratique.find(p => !reussiSeul(el(p.mode, p.id)));
  const s = STATUTS[e.statut];
  vue.innerHTML = `
    <header class="module-tete module-${m.parcours}">
      <p class="surtitre">${esc(nomParcours(m.parcours))} · module ${esc(m.id)}</p>
      <h2 class="module-titre">${esc(m.titre)}</h2>
      <p class="module-etat${e.maitrise ? (e.confirme ? ' confirme' : ' provisoire') : ''}"><span class="chip chip-${e.statut}" data-maitrise="${e.maitrise ? (e.confirme ? 'confirme' : 'provisoire') : ''}">${icone(s.icone)} ${esc(e.statut === 'maitrise' ? libelleMaitrise(e) : s.libelle)}</span> ${etoiles(e.etoiles)}</p>
      ${e.maitrise ? `<p class="note-maitrise">${e.confirme ? 'Maîtrise confirmée : tout le contenu du module est validé, sur le plan pédagogique comme sur le plan technique et normatif.' : `Maîtrise provisoire : ${e.aValider} contenu${e.aValider > 1 ? 's' : ''} du module ${e.aValider > 1 ? 'restent' : 'reste'} à valider (pédagogie, technique et normes). Elle deviendra confirmée après validation par un formateur.`}</p>` : ''}
      ${e.statut === 'verrouille' ? `<p class="conseil">Conseillé après ${m.prerequis.map(p => `<a href="#/entrainement/module?m=${p}">${p} · ${esc(moduleParId(p).titre)}</a>`).join(', ')}. Tu peux commencer quand même.</p>` : ''}
    </header>

    <section class="module-carte">
      <div class="module-jauges">
        ${e.total ? `<div class="jauge-ligne"><span>Questions vues</span><b class="mono">${e.vus}/${e.total}</b><span class="jauge" aria-hidden="true"><span style="--part: ${(e.vus / e.total).toFixed(3)}"></span></span></div>
        <div class="jauge-ligne"><span>Séances réussies (24 h d'écart)</span><b class="mono">${e.seancesReussies}/${e.seancesRequises}</b><span class="jauge" aria-hidden="true"><span style="--part: ${(e.seancesReussies / e.seancesRequises).toFixed(3)}"></span></span></div>` : ''}
        ${e.pratiqueRequise ? `<div class="jauge-ligne"><span>Mise en pratique${e.pratiqueReussie ? '' : ' sans aide'}</span><b>${e.pratiqueReussie ? 'réussie' : e.pratiqueAssistee ? 'réussie avec aide' : 'à réussir'}</b><span class="jauge" aria-hidden="true"><span style="--part: ${e.pratiqueReussie ? 1 : e.pratiqueAssistee ? 0.5 : 0}"></span></span></div>` : ''}
      </div>
      ${e.maitrise || e.aRevoir || e.pratiqueRequise || e.prochaineLe || aRefaire.length ? `<p class="module-manque">${esc(texteManque(e))}</p>` : ''}
      ${aRefaire.length ? `<section class="securite-attente" aria-labelledby="securite-attente-titre">
        <h3 id="securite-attente-titre" class="securite-attente-titre">${esc(texteCritiques(aRefaire.length))} à corriger</h3>
        <p class="securite-attente-note">Une erreur de sécurité ne se compense pas par d'autres réussites : ${e.maitrise ? 'le module reste maîtrisé, mais repasse « à revoir »' : 'le module ne peut pas être maîtrisé'} tant que l'exercice n'est pas réussi de nouveau, sans erreur.</p>
        <div class="liste-pratique">${aRefaire.map(p => `<a class="ligne" href="${p.href}"><div><p class="ligne-meta">${esc(p.type)}</p><h2 class="ligne-titre">${esc(p.titre)}</h2></div><span class="ligne-fin">${esc(p.action)}</span></a>`).join('')}</div>
      </section>` : ''}
      <div class="actions-module">
        ${aPratiquer ? `<a class="btn principal" href="${aPratiquer.href}">Mise en pratique : ${esc(aPratiquer.type.toLowerCase())}</a>` : ''}
        ${e.total ? `<a class="btn${aPratiquer ? '' : ' principal'}" href="${lienSeance(etat, m)}">Séance du module</a>` : ''}
        ${m.reco.length && m.calcul.length ? `<a class="btn" href="#/entrainement/reco?m=${m.id}">Questions</a><a class="btn" href="#/entrainement/calcul?m=${m.id}">Calculs</a>` : ''}
      </div>
    </section>

    <section>
      <h3 class="surtitre espace">Objectifs</h3>
      ${badgeStatut(`module:${m.id}`)}
      <ul class="objectifs">${m.objectifs.map(o => `<li>${esc(o)}</li>`).join('')}</ul>
      <p class="discret petit">Objectifs à relire avec le formateur. Rattachement au référentiel : à compléter.</p>
      ${(c => `<p class="statuts-module">Contenu du module : ${c.valide} validé${c.valide > 1 ? 's' : ''}, ${c['en-relecture']} en relecture, ${c['a-verifier']} à vérifier.</p>`)(compterStatuts(MODES_MODULE.flatMap(mode => m[mode].map(id => `${mode}:${id}`))))}
    </section>

    ${pratique.length ? `<section>
      <h3 class="surtitre espace">Mise en pratique</h3>
      <div class="liste-pratique">${pratique.map(p => `<a class="ligne" href="${p.href}"><div><p class="ligne-meta">${esc(p.type)}${niveau(p.mode, p.id) ? ` · niveau ${'I'.repeat(niveau(p.mode, p.id))}` : ''}</p><h2 class="ligne-titre">${esc(p.titre)}</h2></div><span class="ligne-fin">${etatEl(p.mode, p.id)}</span></a>`).join('')}</div>
    </section>` : ''}

    ${m.renvois?.length ? `<section>
      <h3 class="surtitre espace">À voir aussi</h3>
      <p class="discret petit">Mesures d'isolement du module S07 : elles comptent dans S07, pas dans ce module.</p>
      <div class="liste-pratique">${m.renvois.map(id => `<a class="ligne" href="#/entrainement/isolement?s=${encodeURIComponent(id)}"><div><p class="ligne-meta">Mesure d'isolement · module S07</p><h2 class="ligne-titre">${esc(titreIso(id))}</h2></div><span class="ligne-fin">${etatEl('isolement', id)}</span></a>`).join('')}</div>
    </section>` : ''}

    ${logique.length ? `<section>
      <h3 class="surtitre espace">Logique câblée</h3>
      <div class="puces-liens">${logique.map(x => `<a class="btn petit-btn" href="#/entrainement/logique?e=${encodeURIComponent(x.id)}">${esc(x.titre)}${el('schema', x.id)?.critique ? ' · <span class="etat-critique">Erreur de sécurité</span>' : ''}</a>`).join('')}</div>
    </section>` : ''}

    ${m.memos.length ? `<section>
      <h3 class="surtitre espace">Fiches mémo</h3>
      <div class="puces-liens">${m.memos.map(id => `<a class="btn petit-btn" href="#/entrainement/memos?m=${encodeURIComponent(id)}">${esc(titreMemo(id))}</a>`).join('')}</div>
    </section>` : ''}

    <div class="actions pousse-bas"><a class="btn" href="#/entrainement/carte">Carte des modules</a></div>`;
}

