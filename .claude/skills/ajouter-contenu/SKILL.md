---
name: ajouter-contenu
description: Ajouter un contenu pédagogique à Elec learning. Couvre la question de reconnaissance, le cas de panne, le calcul flash, la panne de banc, le scénario d'isolement et la fiche mémo, avec les formats, les règles d'écriture, le statut au registre (jamais « Validé »), le rattachement à un module, la fiche mémo, les normes, le hors ligne et les tests. À utiliser dès qu'on crée ou complète un exercice ou un mémo, jamais pour modifier un contenu existant sans demande explicite.
argument-hint: "<type : reco | panne | calcul | banc | isolement | memo> <sujet>"
---

# Ajouter un contenu : $ARGUMENTS

Contenu ≠ code : le contenu va dans `data/*.json`, ou dans `GENERATEURS` de `js/calcul.js` pour un calcul. Ne modifie
aucun contenu existant et ne renomme aucun `id`. L'exactitude technique prime : en cas de doute sur une valeur ou une
norme, le dire au porteur plutôt que d'inventer.

## 1. Format (sections du README)

| Type | Fichier | Section du README |
|---|---|---|
| Reconnaissance | `data/reconnaissance.json` (+ image `img/reco/sym-*.svg` ou `mat-*.svg`) | « Format d'une question de reconnaissance » |
| Cas de panne | `data/pannes.json` | « Format d'un cas de panne » (embranchements au niveau III) |
| Calcul flash | `GENERATEURS` de `js/calcul.js` | « Calculs Flash » |
| Panne de banc | `data/banc-*.json › pannes` (pistes cohérentes avec le circuit) | « Banc de mesure » |
| Isolement | `data/isolement.json` | « Mesure d'isolement » |
| Fiche mémo | `data/memos.json` (`id`, `titre`, `domaine`, `cibles`, `texte` ≤ 100 mots) | « Fiches mémo » |

`id` neuf, unique, en minuscules avec tirets (préfixes `sym-`, `mat-`, `reco-` en reconnaissance). Il est définitif.

## 2. Règles d'écriture (vérifiées par les tests et l'audit)

- `domaines` (ids de `js/domaines.js` : `tbt-cc`, `mono-bt`, `tri`, `securite`, `hta` ; le premier est le principal),
  `risque` (ce que l'erreur coûte à l'humain ou à la machine) et `norme` sur chaque élément.
- `norme` : sa norme doit exister dans `EDITIONS` de `js/normes.js` (ajouter une ligne avec l'édition sinon). Règle de
  citation de la NF C 15-100 et de l'IEC 60364-4-41 : README › « Normes et audit d'intégrité ».
- Reconnaissance :
  - exactement 3 `faux`, chacun avec son `pourquoiPas` ;
  - des fausses pistes crédibles, des erreurs que fait vraiment un technicien ;
  - pas de biais de longueur : la plus longue proposition ≤ 1,45 × la plus courte, la bonne réponse la plus longue
    dans 35 % des questions au plus ;
  - image muette : aucun repère, calibre ni marquage écrit.
- Cas de panne :
  - une seule réponse `bon` par étape, `danger` pour un geste dangereux ;
  - conclusion complète : `cause`, `remede`, `lecon`, `piege`, `risque`, `norme`.
- Correction en deux temps : première phrase du `pourquoiPas` courte (22 mots visés, jamais coupée), `risque` de 53 mots au plus,
  affiché en entier (D14). Ton de tuteur de terrain, tutoiement, virgule décimale.
- Calcul :
  - `creer()` renvoie les valeurs attendues, avec ses `erreurs` types ;
  - ajouter la valeur attendue recalculée indépendamment dans le test A (`tests/non-regression.mjs`).

## 3. Statut au registre (`data/statuts.json`), obligatoire

- Ajouter `"<mode>:<id>"` dans l'objet `elements` du registre, avec `mode` parmi `reco`, `calcul`, `panne`, `banc`,
  `isolement` et `memo`.
  Exemple : `"reco:mat-exemple": { "pedagogique": { "statut": "en-relecture" }, "technique": { "statut": "en-relecture" } }`.
- Un nouveau contenu porte `"relecture": true` dans ses données (reconnaissance, cas, panne de banc) et `en-relecture`
  sur les deux dimensions, comme le lot de décembre 2026. `a-verifier` est réservé au contenu existant jamais relu
  (légende du registre) : ne pas l'utiliser pour un contenu nouveau.
- JAMAIS `valide` : seul le porteur l'inscrit, avec `par` (le nom d'une personne) et `le` (AAAA-MM-JJ), après une
  relecture humaine. Un audit, un script ou une IA ne valide jamais (`VALIDEURS_INTERDITS`, `js/statuts.js`).
- Ne pas ajouter de champ `dimensions` : la règle automatique de 2.1 s'applique tant que le formateur n'a pas validé
  un classement.

## 4. Rattacher et relier

- Module : ajouter l'`id` dans le tableau du bon module de `js/modules-donnees.js` (`reco`, `calcul`, `panne`, `banc`,
  `isolement`, et `memos` pour une fiche mémo) selon ses objectifs « Je sais… » et son niveau. Signaler un module
  qui reste sous 8 questions rapides.
- Fiche mémo : chaque question, calcul, cas et mesure doit être la cible d'une fiche (`cibles` d'un mémo existant, ou
  nouvelle fiche, qui reçoit alors son propre statut `memo:<id>`).
- Hors ligne : toute nouvelle image ou tout nouveau fichier va dans `FICHIERS` de `sw.js`.
- Identifiant figé : ajouter l'`id` dans la bonne catégorie de `tests/ids-figes.json` (et la clé `"<mode>:<id>"` dans
  `registre`), sinon la suite `identifiants` échoue. On y ajoute, on n'en retire jamais (le garde-fou le refuse).

## 5. Vérifier

```bash
npm run audit && npm run lint
node tests/lancer.mjs unitaires identifiants non-regression statuts fiabilite dimensions debutant
```

- Des tests comptent le contenu : 242 statuts, 30 en relecture, 212 à vérifier (`statuts`, `fiabilite`) ; 178
  éléments de modules (`dimensions`). Le README prévoit qu'un tel test se met à jour avec le contenu. Mettre alors la
  NOUVELLE VALEUR EXACTE, jamais une condition plus lâche (`>=`), et lister chaque compteur modifié dans le bilan.
- Puis la suite complète (skill `etape-lot`, étape 5). Commiter `docs/audit-conformite.md`, que l'audit réécrit.
- Mettre à jour les nombres cités dans le README (« Contenu en relecture », couverture). `docs/etat.md` ne recopie
  plus de chiffres : le tableau de bord (`node outils/tableau-de-bord.mjs`) les lit à la source.
