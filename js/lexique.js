// Lexique tactile : les termes techniques fondamentaux, définis en moins de 20 mots, sans autre jargon si possible.
// Sur chaque écran, la première occurrence de chaque terme devient un mot souligné en pointillé : le toucher ouvre sa
// définition. Le Carnet donne le lexique complet (#/entrainement/lexique).
// La recherche des termes (trouver, termePour) est pure : outils/audit.mjs et tests/unitaires.mjs l'utilisent sans
// navigateur. L'annotation des écrans et la bulle ne touchent au DOM qu'à l'appel.

import { esc } from './util.js';
import { frontispice } from './mise-en-page.js';

// motifs : expressions cherchées (« i » : sans tenir compte des majuscules). Les sigles restent sensibles à la casse.
export const LEXIQUE = [
  { id: 'tension', terme: 'Tension', motifs: [{ re: 'tensions?', i: true }], def: 'Différence de « pression » électrique entre deux points, en volts (V). C\'est elle qui pousse le courant.' },
  { id: 'courant', terme: 'Courant', motifs: [{ re: 'courants?', i: true }, { re: 'intensités?', i: true }], def: 'Électricité qui circule dans un circuit fermé, en ampères (A). C\'est lui qui chauffe, brûle et électrise.' },
  { id: 'phase', terme: 'Phase', motifs: [{ re: 'phases?', i: true }], def: 'Conducteur sous tension par rapport à la terre : marron (BN), noir (BK) ou gris (GY). Dangereux au toucher.' },
  { id: 'neutre', terme: 'Neutre', motifs: [{ re: '(?<!blanc\\s(?:=\\s)?)neutres?', i: true }], def: 'Conducteur bleu clair (BU) où revient le courant. Peut être sous tension : jamais touché sans consignation, par un habilité.' },
  { id: 'pe', terme: 'PE (terre de protection)', motifs: [{ re: 'PE' }, { re: 'vert-jaune', i: true }, { re: 'terre de protection', i: true }], def: 'Conducteur vert-jaune (GNYE) relié aux carcasses métalliques : il évacue un courant de défaut vers la terre.' },
  { id: 'multimetre', terme: 'Multimètre', motifs: [{ re: 'multimètres?', i: true }], def: 'Appareil qui mesure tension (V), courant (A) et résistance (Ω). Pointe rouge sur le point testé, COM en référence.' },
  { id: 'loz', terme: 'LoZ', motifs: [{ re: 'LoZ' }], def: 'Fonction basse impédance du multimètre : une tension fantôme tombe à 0 V, une vraie tension reste.' },
  { id: 'fantome', terme: 'Tension fantôme', motifs: [{ re: 'tensions? fantômes?', i: true }, { re: 'fantômes?', i: true }], def: 'Tension lue sur un fil coupé ou en l\'air, captée des fils voisins. Elle disparaît en LoZ.' },
  { id: 'vat', terme: 'VAT', motifs: [{ re: 'VAT' }, { re: 'vérifications? d\'absence de tension', i: true }], def: 'Vérification d\'absence de tension, par un habilité : détecteur bipolaire essayé avant et après. Jamais multimètre ni testeur.' },
  { id: 'consignation', terme: 'Consignation', motifs: [{ re: 'consign(?:ation|ations|er|é|ée|és|ées|e|es|ons|ez)', i: true }], def: 'Séparer, cadenasser, identifier, vérifier l\'absence de tension, mise à la terre si nécessaire. Empêche de remettre le courant. Pro habilité.' },
  { id: 'habilitation', terme: 'Habilitation', motifs: [{ re: 'habilitations?', i: true }, { re: 'habilité(?:e|s|es)?', i: true }], def: 'Titre signé par l\'employeur après formation (B1, BR, H0V…) : il dit quels travaux électriques tu peux faire.' },
  { id: 'tbt', terme: 'TBT (très basse tension)', motifs: [{ re: 'TBTS?' }, { re: 'très basse tension', i: true }], def: 'Très basse tension : jusqu\'à 50 V alternatif ou 120 V continu, comme une commande en 24 V.' },
  { id: 'bt', terme: 'BT (basse tension)', motifs: [{ re: 'BT' }, { re: 'basse tension', i: true }], def: 'Basse tension : de 50 à 1 000 V alternatif. Prises, éclairage, moteurs 230 / 400 V.' },
  { id: 'hta', terme: 'HTA (haute tension A)', motifs: [{ re: 'HTA' }, { re: 'haute tension', i: true }], def: 'Haute tension A : de 1 000 à 50 000 V, celle qui arrive aux postes de transformation (20 kV).' },
  { id: 'contacteur', terme: 'Contacteur', motifs: [{ re: 'contacteurs?', i: true }], def: 'Interrupteur commandé par une bobine : il ouvre ou ferme à distance la puissance d\'un moteur.' },
  { id: 'bobine', terme: 'Bobine', motifs: [{ re: 'bobines?', i: true }], def: 'Électroaimant d\'un contacteur ou d\'un relais (bornes A1-A2) : alimentée, elle fait coller les contacts.' },
  { id: 'relais-thermique', terme: 'Relais thermique', motifs: [{ re: 'relais thermiques?', i: true }], def: 'Protège un moteur contre la surcharge : un bilame chauffe et coupe la commande par son contact 95-96.' },
  { id: 'sectionneur', terme: 'Sectionneur', motifs: [{ re: 'sectionneurs?', i: true }], def: 'Appareil qui isole un circuit avec une coupure visible. Ne s\'ouvre pas en charge ; se cadenasse pour consigner.' },
  { id: 'disjoncteur', terme: 'Disjoncteur', motifs: [{ re: 'disjoncteurs?', i: true }], def: 'Protection qui coupe seule en cas de surcharge ou de court-circuit, puis se réarme d\'un geste.' },
  { id: 'differentiel', terme: 'Différentiel (DDR)', motifs: [{ re: 'DDR' }, { re: 'différentiels?', i: true }], def: 'Coupe dès qu\'un courant fuit vers la terre, par exemple à travers une personne (30 mA).' },
  { id: 'fusible', terme: 'Fusible', motifs: [{ re: 'fusibles?', i: true }], def: 'Fil calibré qui fond et coupe le circuit si le courant est trop fort. Il se remplace, sans réparation.' },
  { id: 'am-gg', terme: 'aM / gG (fusibles)', motifs: [{ re: 'aM' }, { re: 'gG' }], def: 'Lettres d\'un fusible : gG protège les câbles, aM les moteurs en tolérant leur pointe de démarrage.' },
  { id: 'no', terme: 'NO (contact à fermeture)', motifs: [{ re: 'NO' }], def: 'Contact ouvert au repos, qui se ferme quand on actionne l\'appareil (bouton Marche, contact 13-14).' },
  { id: 'nf', terme: 'NF (contact à ouverture)', motifs: [{ re: 'NF(?! ?(?:C|EN|X)\\b)' }], def: 'Contact fermé au repos, qui s\'ouvre quand on actionne l\'appareil (bouton Arrêt, contact 95-96).' },
  { id: 'com', terme: 'COM', motifs: [{ re: 'COM' }], def: 'Borne commune du multimètre (fil noir) : la référence de la mesure, souvent posée au neutre ou au 0 V.' },
  { id: 'volumes', terme: 'Volumes (salle de bains)', motifs: [{ re: 'volumes? [012]', i: true }], def: 'Zones autour d\'une baignoire ou d\'une douche à receveur : 0 dedans, 1 au-dessus, 2 jusqu\'à 60 cm autour.' },
  { id: 'ol', terme: 'OL', motifs: [{ re: 'OL' }], def: '« Over Limit », hors calibre. En Ω : circuit ouvert, le courant ne passe pas.' },
  { id: 'slt', terme: 'Schémas TT, TN, IT', motifs: [{ re: 'schémas? de liaison à la terre', i: true }, { re: 'SLT' }, { re: 'TN-[CS]' }, { re: 'TT' }, { re: 'TN' }, { re: 'IT' }], def: 'Schéma de liaison à la terre : la façon de relier le neutre et les masses à la terre.' },
  { id: 'selectivite', terme: 'Sélectivité', motifs: [{ re: 'sélectivités?', i: true }, { re: 'sélecti(?:f|fs|ve|ves)', i: true }], def: 'Seule la protection juste en amont du défaut coupe : le reste de l\'installation reste alimenté.' },
  { id: 'cat', terme: 'CAT II, III, IV', motifs: [{ re: 'CAT (?:IV|III|II)' }], def: 'Catégorie de mesure d\'un appareil : sa tenue aux surtensions selon l\'endroit où l\'on mesure.' },
  { id: 'megohmmetre', terme: 'Mégohmmètre', motifs: [{ re: 'mégohmmètres?', i: true }], def: 'Mesure l\'isolement hors tension : injecte 250 à 1 000 V continu et lit des mégohms (MΩ).' },
  { id: 'pince', terme: 'Pince ampèremétrique', motifs: [{ re: 'pinces? ampèremétriques?', i: true }, { re: 'pinces?', i: true }], def: 'Mesure le courant d\'un conducteur sans le couper : sa mâchoire entoure un seul fil.' },
  { id: 'bornier', terme: 'Bornier', motifs: [{ re: 'borniers?', i: true }], def: 'Rangée de bornes repérées (X1 : 1, X1 : 2…) où arrivent les câbles : un point de mesure idéal.' },
  { id: 'variateur', terme: 'Variateur', motifs: [{ re: 'variateurs?', i: true }], def: 'Électronique qui règle la vitesse d\'un moteur. Ses condensateurs restent chargés après la coupure.' },
  { id: 'court-circuit', terme: 'Court-circuit', motifs: [{ re: 'courts?-circuits?', i: true }], def: 'Contact direct entre deux conducteurs : courant énorme, arc, la protection doit couper aussitôt.' },
  { id: 'irve', terme: 'IRVE (borne de recharge)', motifs: [{ re: 'IRVE' }, { re: 'bornes? de recharge', i: true }], def: 'Recharge des véhicules électriques. Au-delà de 3,7 kW, posée par un installateur qualifié IRVE ; en dessous, par un électricien.' },
  { id: 'pv', terme: 'Photovoltaïque (PV)', motifs: [{ re: 'PV' }, { re: 'photovoltaïques?', i: true }], def: 'Panneaux qui produisent du courant continu dès qu\'il fait jour, même onduleur coupé.' },
  { id: 'onduleur', terme: 'Onduleur', motifs: [{ re: 'onduleurs?', i: true }], def: 'Transforme le courant continu (panneaux, batterie) en alternatif 230 / 400 V pour le réseau.' },
  { id: 'surcharge', terme: 'Surcharge', motifs: [{ re: 'surcharges?', i: true }], def: 'Courant un peu trop fort mais durable (trop d\'appareils, moteur freiné) : le câble chauffe lentement.' },
  // V1 présentable · 2 : le verdict des erreurs de sécurité, puis les mots et repères de la logique câblée de l'industrie.
  { id: 'erreur-securite', terme: 'Erreur de sécurité', motifs: [{ re: 'erreurs? de sécurité', i: true }], def: 'Erreur qui, en vrai, pourrait blesser ou tuer. Rien ne la compense : ton module attend l\'exercice refait sans erreur.' },
  // Pas « couplage » seul (« couplage capacitif » d'une tension fantôme), ni « étoile » seule (point étoile), ni le primaire
  // ou le secondaire d'un transformateur (« primaire en triangle » : 20 kV, pas 400 V).
  { id: 'couplage', terme: 'Couplage étoile, triangle', motifs: [{ re: 'couplages? (?:en )?(?:étoile|triangle)', i: true }, { re: 'étoile-triangle', i: true }, { re: '(?<!(?:primaire|secondaire|HTA) )en (?:étoile|triangle)', i: true }], def: 'Relier 3 enroulements : en étoile, 230 V chacun ; en triangle, 400 V (réseau 230/400 V). La plaque décide.' },
  // Pas les bornes U1, V2… : U1, U2 sont aussi des tensions dans les calculs.
  { id: 'enroulement', terme: 'Enroulement', motifs: [{ re: 'enroulements?', i: true }, { re: 'bobinages?', i: true }], def: 'Bobinage de cuivre d\'un moteur ou d\'un transformateur. Un moteur triphasé en a 3 : U1-U2, V1-V2, W1-W2.' },
  { id: 'auto-maintien', terme: 'Auto-maintien', motifs: [{ re: 'auto-?maintien', i: true }], def: 'Contact NO du contacteur, en parallèle du bouton Marche : il garde la bobine alimentée quand on relâche.' },
  { id: 'verrouillage', terme: 'Verrouillage', motifs: [{ re: '(?:inter)?verrouillages?', i: true }], def: 'Empêche deux appareils de se fermer ensemble : contact NF croisé (électrique), levier ou serrure à clé (mécanique).' },
  // Seulement « … à » / « … au » (temporisé au travail, à la retombée) : ni le court retard d'un disjoncteur, ni un fusible aM.
  { id: 'temporisation', terme: 'Temporisation (travail, repos)', motifs: [{ re: 'temporis(?:ations?|é|ée|és|ées)(?= (?:à|au) )', i: true }], def: 'Contact qui change avec un retard réglé : au travail, après l\'arrivée du courant ; au repos, après sa coupure.' },
  // Seulement après un contacteur, un relais ou une bobine ; jamais « reste collé » (contacts soudés) ni « retomber en défaut ».
  { id: 'coller', terme: 'Coller, retomber', motifs: [{ re: '(?<=(?:K[MA]\\d*|contacteurs?|relais|bobines?|électrovannes?) )(?:coll(?:e|ent)|retomb(?:e|ent))', i: true }], def: 'Coller : la bobine attire la partie mobile, les contacts changent d\'état. Retomber : bobine coupée, retour au repos.' },
  // KM, KA seulement : Q1, F1, S1, M1 sont aussi une puissance réactive, une sortie d'automate, un câble (-W1)… dans d'autres textes.
  { id: 'reperes', terme: 'Repères (Q, F, KM, KA, S, M)', motifs: [{ re: 'K[MA]\\d*' }], def: 'Repère d\'un appareil (usage français) : Q sectionneur ou disjoncteur, F protection, KM contacteur, KA relais, S bouton, M moteur.' },
  { id: 'cos-phi', terme: 'cos φ (facteur de puissance)', motifs: [{ re: 'cos φ' }, { re: 'facteurs? de puissance', i: true }], def: 'Part de la puissance apparente (kVA) qui travaille vraiment (kW), de 0 à 1. Moteur chargé : environ 0,8.' },
  { id: 'kva', terme: 'kVA (puissance apparente)', motifs: [{ re: 'kVA' }, { re: 'puissances? apparentes?', i: true }], def: 'Toute la puissance que le câble et le transformateur doivent porter, utile et réactive ensemble (pas additionnées simplement).' },
  { id: 'kvar', terme: 'kvar (puissance réactive)', motifs: [{ re: 'kvar' }, { re: 'puissances? réactives?', i: true }, { re: 'réactif' }], def: 'Puissance qui magnétise moteurs et transformateurs : aucun travail utile, mais elle charge les câbles.' },
  // Mots de la commande industrielle et du moteur (parcours industrie joué par avocat-debutant, 2026-12-24).
  { id: 'automate', terme: 'Automate', motifs: [{ re: 'automates?(?: programmables?)?', i: true }], def: 'Petit ordinateur industriel : il lit ses entrées (boutons, détecteurs), suit un programme et commande ses sorties.' },
  { id: 'detecteur', terme: 'Détecteur (de pièce)', motifs: [{ re: 'détecteurs? (?:inductifs?|capacitifs?|photoélectriques?|de proximité|de position)', i: true }], def: 'Appareil qui repère un objet et envoie un signal électrique, souvent à l\'automate. L\'inductif ne voit que le métal.' },
  { id: 'pnp-npn', terme: 'PNP, NPN', motifs: [{ re: 'PNP' }, { re: 'NPN' }], def: 'Sortie d\'un détecteur. Active, une sortie PNP donne du +24 V, une sortie NPN se relie au 0 V.' },
  { id: 'triphase', terme: 'Triphasé', motifs: [{ re: 'triphasée?s?', i: true }], def: 'Alimenté par trois phases décalées. Réseau courant : 400 V entre deux phases, 230 V entre phase et neutre.' },
  { id: 'asynchrone', terme: 'Asynchrone (moteur)', motifs: [{ re: 'asynchrones?', i: true }], def: 'Moteur le plus courant en industrie : il tourne un peu moins vite que le champ magnétique de ses enroulements.' },
  { id: 'shunter', terme: 'Shunter', motifs: [{ re: 'shunt(?:er|e|ent|é|ée|és|ées)', i: true }], def: 'Relier deux points par un fil pour sauter un contact ou un appareil. Jamais sur une sécurité ou une protection.' },
  { id: 'flottant', terme: 'Circuit flottant', motifs: [{ re: 'circuits? (?:de commande )?flottants?', i: true }], def: 'Circuit non relié à la terre : un premier défaut y passe inaperçu, le suivant peut démarrer la machine.' }
];

// Expressions compilées : le terme ne doit pas être collé à une autre lettre ou un chiffre (« BT » ≠ « TBT »).
const BORD_AVANT = '(?<![\\p{L}\\p{N}])', BORD_APRES = '(?![\\p{L}\\p{N}])';
const COMPILES = LEXIQUE.map(t => ({ t, res: t.motifs.map(m => new RegExp(`${BORD_AVANT}(?:${m.re})${BORD_APRES}`, `gu${m.i ? 'i' : ''}`)) }));

export const terme = id => LEXIQUE.find(t => t.id === id) ?? null;

// Première occurrence d'un terme (hors `exclus`) dans un texte, à partir de `depuis` : { id, debut, fin } ou null. À
// égalité de position, le plus long l'emporte (« basse tension » avant « tension »). Le texte avant `depuis` reste visible
// des bords de mot et des motifs qui regardent en arrière (« KM1 colle »).
export function trouver(texte, exclus = new Set(), depuis = 0) {
  let meilleur = null;
  for (const { t, res } of COMPILES) {
    if (exclus.has(t.id)) continue;
    for (const re of res) {
      re.lastIndex = depuis;
      const m = re.exec(texte);
      if (!m) continue;
      const c = { id: t.id, debut: m.index, fin: m.index + m[0].length };
      if (!meilleur || c.debut < meilleur.debut || (c.debut === meilleur.debut && c.fin > meilleur.fin)) meilleur = c;
    }
  }
  return meilleur;
}

// Le terme du lexique qui couvre exactement ce fragment (« consigner », « HTA »…), ou null.
export function termePour(fragment) {
  const r = trouver(fragment);
  return r && r.debut === 0 && r.fin === fragment.length ? r.id : null;
}

// ---------- Écran : annotation et bulle ----------

// Là où un mot ne doit pas devenir touchable : commandes (un bouton dans un bouton est interdit), listes, afficheurs,
// schémas, et les épreuves sans aide (examen blanc, positionnement : [data-sans-lexique]).
const EXCLUS = 'button, a, select, option, summary, label, input, textarea, svg, code, pre, dialog, .terme, .nixie, .tabbar, .topbar, .puce-domaine, .pastille-module, .bilan-score, [data-sans-lexique], .frontispice, .titre-chapitre, .mention-simulation';

// Texte invisible pour l'instant : dans un volet replié ou une zone masquée. On attend qu'il s'ouvre.
const cache = el => !!el.closest('[hidden]') || [...ancetres(el)].some(a => a.tagName === 'DETAILS' && !a.open && !el.closest('summary'));
function* ancetres(el) { for (let a = el; a; a = a.parentElement) yield a; }

// Rend touchable la première occurrence de chaque terme dans la racine (un écran).
export function annoter(racine) {
  if (!racine || racine.querySelector('[data-sans-lexique]')) return;
  const deja = new Set([...racine.querySelectorAll('.terme')].map(b => b.dataset.terme));
  const noeuds = [];
  const marcheur = document.createTreeWalker(racine, NodeFilter.SHOW_TEXT, {
    acceptNode: n => n.nodeValue.trim().length > 1 && !n.parentElement?.closest(EXCLUS) && !cache(n.parentElement) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT
  });
  while (marcheur.nextNode()) noeuds.push(marcheur.currentNode);
  for (let n of noeuds) {
    // On cherche dans le texte d'origine du nœud (le mot d'avant reste lisible), `base` étant le début du reste.
    const texte = n.nodeValue;
    let r, base = 0;
    while (deja.size < LEXIQUE.length && (r = trouver(texte, deja, base))) {
      const mot = n.splitText(r.debut - base);
      const suite = mot.splitText(r.fin - r.debut);
      // Un vrai élément de texte (pas un bouton, qui se comporte en bloc dans la ligne et laisserait la ponctuation
      // partir à la ligne suivante), touchable et accessible au clavier.
      const b = document.createElement('span');
      b.setAttribute('role', 'button');
      b.tabIndex = 0;
      b.className = 'terme';
      b.dataset.terme = r.id;
      b.setAttribute('aria-haspopup', 'dialog');
      b.textContent = mot.nodeValue;
      mot.replaceWith(b);
      deja.add(r.id);
      n = suite;
      base = r.fin;
    }
  }
}

let bulle = null;
export function ouvrirTerme(id) {
  const t = terme(id);
  if (!t) return;
  if (!bulle) {
    bulle = document.createElement('dialog');
    bulle.className = 'bulle-lexique';
    bulle.setAttribute('aria-labelledby', 'bulle-lexique-titre');
    document.body.append(bulle);
    bulle.addEventListener('click', ev => {
      if (ev.target === bulle || ev.target.closest('[data-fermer]')) bulle.close();
      if (ev.target.closest('a')) bulle.close();
    });
  }
  bulle.innerHTML = `
    <p class="bulle-surtitre">Lexique</p>
    <h2 id="bulle-lexique-titre" class="bulle-terme">${esc(t.terme)}</h2>
    <p class="bulle-def">${esc(t.def)}</p>
    <div class="bulle-actions">
      <a class="btn" href="#/entrainement/lexique?t=${encodeURIComponent(t.id)}">Tout le lexique</a>
      <button type="button" class="btn principal" data-fermer>Compris</button>
    </div>`;
  bulle.showModal();
}

// Branche le lexique sur toute l'application : annotation à chaque rendu de l'écran, bulle au toucher.
export function brancherLexique() {
  document.addEventListener('click', ev => {
    const b = ev.target.closest?.('.terme');
    if (!b) return;
    ev.preventDefault();
    ouvrirTerme(b.dataset.terme);
  });
  document.addEventListener('keydown', ev => {
    const b = ev.target.closest?.('.terme');
    if (!b || (ev.key !== 'Enter' && ev.key !== ' ')) return;
    ev.preventDefault();
    ouvrirTerme(b.dataset.terme);
  });
  const observateur = new MutationObserver(() => {
    observateur.disconnect();
    try { annoter(document.getElementById('vue')); } finally { observateur.observe(document.body, { childList: true, subtree: true }); }
  });
  observateur.observe(document.body, { childList: true, subtree: true });
  // Un volet qui s'ouvre montre du texte jusque-là caché.
  document.addEventListener('toggle', ev => { if (ev.target.open) annoter(document.getElementById('vue')); }, true);
}

// ---------- Écran « Lexique » (depuis le Carnet ou la bulle) ----------
export function renderLexique({ vue, definirTitre, params }) {
  definirTitre('Lexique');
  const choisi = params?.get('t');
  const tries = [...LEXIQUE].sort((a, b) => a.terme.localeCompare(b.terme, 'fr'));
  vue.innerHTML = `
    ${frontispice({ surtitre: 'Carnet', titre: 'Le', italique: 'lexique', chapo: `${LEXIQUE.length} mots du métier, expliqués en une phrase. Partout dans l'app, un mot souligné en pointillé se touche pour voir sa définition.` })}
    <dl class="liste-lexique" data-sans-lexique>
      ${tries.map(t => `<div class="entree-lexique${t.id === choisi ? ' choisi' : ''}" id="lexique-${t.id}"><dt>${esc(t.terme)}</dt><dd>${esc(t.def)}</dd></div>`).join('')}
    </dl>
    <div class="actions pousse-bas"><a class="btn" href="#/profil">Retour au Carnet</a></div>`;
  if (choisi) requestAnimationFrame(() => vue.querySelector(`#lexique-${CSS.escape(choisi)}`)?.scrollIntoView({ block: 'center' }));
}
