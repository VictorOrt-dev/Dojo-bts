---
name: clore-session
description: Clore une session de travail sur Elec learning sans rien perdre. Vérifie que tout est commité et poussé sur la branche de travail (jamais sur main), que les processus de fond sont arrêtés et que docs/etat.md est à jour (40 lignes au plus). Rend un résumé final avec ce qui attend l'accord du porteur et ce qu'il doit décider. À utiliser quand le porteur dit qu'on s'arrête, en fin de journée, ou avant une longue pause.
---

# Clore la session

Le conteneur cloud est effacé après la session : ce qui n'est pas poussé est perdu, comme le scratchpad (journaux,
profil de production). Rien ne va sur main sans l'accord du porteur.

## 1. Rien en suspens

```bash
git status --short && git branch --show-current
git log --oneline origin/$(git branch --show-current)..HEAD 2>/dev/null || echo "branche jamais poussée"
git stash list
```

- Des changements à garder : les commiter sur la branche de travail, avec un message en français sur le modèle de
  `Lot N · x.y : …`. Ne jamais commiter de fichier temporaire ni de secret.
- Un travail inachevé se commite quand même, avec un message qui le dit (`… (en cours : reste …)`), sur sa branche.
- Pousser : `git push -u origin <branche>`. Jamais main : les garde-fous le refusent, et la règle s'applique même sans eux.
- Arrêter les processus de fond lancés pendant la session (serveur local, suites de tests, `gh run watch`).

## 2. Mettre à jour `docs/etat.md` (40 lignes au plus)

Sur la branche de travail ; si la session n'en a pas (on est sur main), en créer une d'abord :
`git switch -c etat-AAAA-MM-JJ`. Sections, dans cet ordre :
1. **En production** : ce qui est en ligne (lots, étapes), sans commit ni chiffres : ceux-là, c'est
   `node outils/tableau-de-bord.mjs` qui les donne à l'ouverture de chaque session.
2. **En attente de l'accord du porteur** : chaque branche poussée, ses commits et ses chiffres de tests.
3. **Prochaine étape proposée**.
4. **Feuille de route**.
5. **Décisions ouvertes**.

Écrire seulement ce qui est vérifié pendant la session (commandes ci-dessus, journaux de tests, `gh run list`,
`node outils/tableau-de-bord.mjs`), n'y recopier aucun identifiant de commit (la suite `outillage` le refuse), dater
le titre, retirer ce qui est réglé et garder le fichier sous 40 lignes (`wc -l docs/etat.md`). Commiter
(`État du projet : …`) et pousser.

Si une autre branche en attente modifie aussi `docs/etat.md`, le signaler : la seconde fusion demandera de réconcilier
le fichier.

## 3. Résumé final au porteur

- **Fait** : ce qui a été livré, avec branches, commits et chiffres des tests.
- **En attente de ton accord** : chaque branche, et ce qui se passera à l'accord (fusion, CI, vérification de
  production).
- **Décisions pour toi** : numérotées, avec ma recommandation.
- **Incidents ou limites** : ce qui a raté ou reste fragile, sans l'enjoliver.
- **Pour reprendre** : la première chose à faire à la prochaine session. Elle lit `CLAUDE.md` et `docs/etat.md`.
