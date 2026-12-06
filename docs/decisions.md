# Décisions pédagogiques à valider par le formateur

Règles automatiques proposées pendant la refonte et appliquées dans l'app à titre provisoire. Seul un formateur peut
les valider : une règle validée porte son nom et la date (AAAA-MM-JJ), comme le statut « Validé » des contenus
(`CLAUDE.md`, invariant 5). Un audit, un script ou une IA ne valide jamais. Pour changer une règle, le formateur note
sa décision ici ; le changement de code suit, sur une branche, avec l'accord du porteur.

## D1 · Qualité des réussites (lot 2 · étape 2.3)

**Statut : en attente de validation par le formateur.** Proposée le 2026-12-05, fusionnée avec l'accord du porteur
le 2026-12-06. Règles : `js/reussites.js` ; enregistrement : `js/banc.js`, `js/socle.js` ; effet sur la maîtrise :
`js/progression.js` ; tests : `tests/reussites.mjs`.

### « Avec aide »

- **Règle** : une réussite obtenue après avoir reçu une aide avant de conclure.
- **Où l'aide existe** : au banc de mesure, au moins un indice demandé pendant la panne ; au socle des 4 piliers, la
  bonne réponse au mini-quiz posé juste après la leçon (la leçon vient d'être lue).
- **Ailleurs** (reconnaissance, calculs, cas de panne, mesure d'isolement, examen blanc), aucune aide n'existe avant
  la réponse : la correction et la fiche mémo n'apparaissent qu'après. Ces réussites sont autonomes.
- **Effet** : pour maîtriser un module, la mise en pratique (cas de panne, panne de banc ou mesure d'isolement) doit
  être réussie sans aide. Une réussite avec indices valide toujours l'étape « Banc » du parcours, et son XP ne change
  pas (au banc, chaque indice retire déjà 5 XP, avant comme après l'étape 2.3) ; la fiche du module l'affiche
  « Réussi avec aide ».
- **Questions au formateur** : un seul indice suffit-il pour parler d'aide, ou faut-il distinguer les niveaux
  d'indice ? La bonne réponse au quiz juste après la leçon est-elle bien une réussite « avec aide » ?

### « 24 h plus tard » (réussite différée)

- **Règle** : une réussite sans aide alors que la tentative précédente sur le même exercice date d'au moins 24 h :
  la notion est retenue, pas seulement gardée en mémoire immédiate.
- **Tentative précédente** : date enregistrée depuis l'étape 2.3 ; pour un exercice plus ancien, date déduite de la
  révision espacée ; inconnue sinon (la réussite n'est alors pas comptée comme différée).
- **Effet** : comptée et affichée dans le Carnet (« Qualité des réussites ») ; n'entre pas dans la maîtrise d'un
  module (décision ouverte, `docs/etat.md`).
- **Questions au formateur** : 24 h est-il le bon délai ? C'est celui des séances espacées (`js/seuils.js`). Faut-il
  un délai plus long (une semaine) pour parler de rétention ?

### « Situation jamais vue » (transfert)

- **Règle** : une réussite sans aide, du premier coup, sur une situation pratique jamais tentée auparavant : un cas
  de panne, une panne de banc ou une mesure d'isolement sans aucun essai enregistré.
- **Exclusions** : la panne du guide du banc, montrée pas à pas, n'est jamais une situation nouvelle. Une question
  de reconnaissance ou un calcul n'est jamais un transfert.
- **Effet** : date enregistrée et affichée dans le Carnet ; n'entre pas dans la maîtrise d'un module.
- **Questions au formateur** : « jamais tentée » suffit-il, ou faut-il une situation d'un autre module ou d'un autre
  contexte (bâtiment, industrie) que celui où la notion a été apprise ?

### Non-rétroactivité

Les réussites enregistrées avant l'étape 2.3 comptent comme autonomes (l'aide n'était pas notée). Les réussites
différées et les transferts ne sont comptés qu'à partir de l'étape 2.3.

### Validation

- Validé par : — (nom du formateur)
- Le : — (AAAA-MM-JJ)
- Décision et remarques : —
