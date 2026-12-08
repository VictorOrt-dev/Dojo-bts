---
name: bilan-etape
description: Rédiger le bilan d'une étape d'Elec learning pour le porteur, avant sa décision de fusion (ou après la vérification de production). Il contient le statut, les règles appliquées, les changements visibles, les fichiers, les chiffres des tests, les mutations, les assertions ajoutées ou modifiées, les incidents, les limites et les décisions à prendre. À utiliser à la fin de chaque étape, et chaque fois que le porteur demande un bilan.
argument-hint: "<numéro d'étape, ex. 2.4>"
---

# Bilan de l'étape $ARGUMENTS

Le porteur décide de la fusion sur ce bilan : il doit pouvoir le faire sans ouvrir le code. Écrire en français, en le
tutoyant, avec des phrases complètes et des chiffres exacts, sans enjoliver. Tout ce qui a raté se dit, même corrigé.

## Avant d'écrire : rassembler des faits vérifiés

```bash
git status --short                       # rien d'oublié, rien de non commité
git log --oneline main..HEAD             # les commits de l'étape
git diff --stat main...HEAD              # fichiers touchés
git diff main...HEAD -- tests/ | grep -E '^[-+].*t\.ok\(' | head -50   # assertions ajoutées / retirées / modifiées
git diff main...HEAD -- js/circuit.js data/ js/modules-donnees.js js/seuils.js   # doit être vide, sauf accord
```

- Vérifier que le commit poussé est bien celui qui a été testé (`git rev-parse HEAD` = commit du journal de tests).
- Nouvelle règle pédagogique, ou règle modifiée (seuil, définition, ce qui compte pour la maîtrise) ? Elle a son
  entrée dans `docs/decisions.md`, au format des autres (statut, règle, où, effet, questions au formateur, validation
  laissée vide). Sinon, l'ajouter avant d'écrire le bilan, et la citer dans « Règles appliquées ».
- Chiffres : bilan du journal de la suite complète et sortie de `comparer.mjs` (skill `etape-lot`) face à main.
- Une assertion existante modifiée : citer l'ancienne et la nouvelle, la raison, et dire si de la couverture est perdue.
  Si elle n'a pas reçu d'accord, la présenter comme une DEMANDE d'accord, pas comme un fait accompli.

## Plan du bilan (titres en gras, dans cet ordre)

1. **Statut** : une phrase. « Étape x.y prête sur la branche `…` (commits `…`), en attente de ton accord. Rien n'est
   fusionné ni déployé. »
2. **Règles appliquées** : les définitions ou décisions retenues (avec les choix d'interprétation annoncés), et les
   invariants respectés (24 h, 80 %, prérequis, option A ; `circuit.js` ; identifiants ; statuts).
3. **Ce qui change pour l'apprenant** : écrans et textes visibles, avant / après. Ce qui ne change PAS (maîtrise des
   sauvegardes existantes, XP, insignes) et la preuve (test de caractérisation).
4. **Fichiers** : tableau `Fichier | Changement`, nouveaux fichiers signalés, ajout dans `sw.js` et `jsconfig.json`.
5. **Tests** :
   - main N → branche M vérifications, 0 échec, durée ;
   - nouvelles vérifications par suite ;
   - assertions existantes modifiées (ancienne / nouvelle / raison) ou « aucune » ;
   - lint, types, audit ;
   - mutations faites et vérifications qui les ont détectées.
6. **Incidents** : échecs rencontrés, leur cause prouvée et leur correction (commit séparé). « Aucun » si aucun.
7. **Limites** : ce que l'étape ne fait pas, ce qui reste heuristique, ce qui n'est vérifié qu'en local.
8. **Décisions pour toi** : questions numérotées, chacune avec ses options et ma recommandation.
9. **Suite** : « Après ton accord : fusion (pull request), CI, vérification de production, puis je te propose
   l'étape suivante sans la commencer. »

## Après la vérification de production (bilan final)

Ajouter : le commit déployé et la version servie (12 caractères) ; le résultat de `production.mjs` (skill
`verifier-production`), avec ses vérifications ✔ / ✘ et ce qu'elles prouvent ; l'état de `docs/etat.md` mis à jour ;
la prochaine étape proposée, sans la commencer.

Un bilan long ou destiné à être partagé peut aussi être publié comme document ; le bilan reste toujours dans la
réponse elle-même.
