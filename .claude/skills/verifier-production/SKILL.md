---
name: verifier-production
description: Vérifier la production d'Elec learning (https://victorort-dev.github.io/Dojo-bts/) autour d'une fusion dans main. Relevé avant fusion sur un profil persistant, suivi de la CI, puis contrôle après déploiement (mise à jour par le bandeau, version = commit, cache hors ligne complet, sauvegarde intacte, écrans, nouvel utilisateur, hors connexion) et scénario propre à l'étape. À utiliser juste avant et juste après chaque fusion acceptée par le porteur, ou quand il demande si la production va bien.
argument-hint: "[avant | apres <sha>] [étape]"
---

# Vérifier la production

Script commun : `.claude/skills/verifier-production/production.mjs` (Playwright, iPhone 13). Il écrit dans un dossier
de travail du scratchpad, noté `<D>` ci-dessous (par exemple `<scratchpad>/prod`), jamais dans le dépôt. Le relevé
« avant » et le profil persistant de `<D>` doivent être ceux de cette session.

## 1. Avant la fusion (accord reçu, ou dans le cadre de la délégation)

```bash
node .claude/skills/verifier-production/production.mjs avant <D>
```

Il note la version en ligne, la sauvegarde réelle du profil et la carte des modules, puis la prochaine séance. Au
premier usage, le profil reçoit une vraie sauvegarde v1 → v2 (`tests/sauvegardes/`), que l'app en ligne migre elle-même.

## 2. Fusion et CI

En session cloud, `gh pr create / merge / view` échouent (GraphQL refusé, HTTP 403) : l'API REST les remplace.

```bash
gh api repos/VictorOrt-dev/Dojo-bts/pulls -f title="<Lot N · x.y : …>" -f head=<branche> -f base=main -f body="<bilan>" -q .number
gh api repos/VictorOrt-dev/Dojo-bts/commits/<branche>/check-runs -q '.check_runs[] | "\(.name) \(.status) \(.conclusion)"'
gh api -X PUT repos/VictorOrt-dev/Dojo-bts/pulls/<n>/merge -f merge_method=merge   # le garde-fou demande la confirmation
gh run list --repo VictorOrt-dev/Dojo-bts --branch main --limit 3
gh run watch <id> --repo VictorOrt-dev/Dojo-bts --exit-status   # en arrière-plan : ≈ 11 min
```

`--merge` ajoute un commit de fusion, alors que l'historique de main était linéaire jusqu'ici : si le porteur préfère
`--rebase` (historique linéaire, mais GitHub réécrit les commits : nouveaux identifiants, à reporter dans le bilan et
`docs/etat.md`), l'utiliser. La version servie est toujours le commit de tête de main.

Les deux jobs doivent réussir : « Tests automatisés », puis « Déploiement GitHub Pages ». Si la CI échoue, rien n'est
publié : lire le journal (`gh run view <id> --log-failed`), le dire au porteur et proposer une correction sur une branche.

## 3. Après le déploiement

```bash
git fetch origin main            # sans lui, origin/main est l'ancien commit et la version attendue est fausse
SHA=$(git rev-parse origin/main | cut -c1-12)   # ou : gh api repos/VictorOrt-dev/Dojo-bts/pulls/<n> -q .merge_commit_sha | cut -c1-12
node .claude/skills/verifier-production/production.mjs apres $SHA <D> [<D>/scenario-<x.y>.mjs]
```

Contrôles communs :
- version servie = commit (attente jusqu'à 15 min, le cache de GitHub Pages dure 10 min) ;
- utilisateur existant :
  - bandeau « Nouvelle version prête » puis un seul cache ;
  - tous les fichiers de `sw.js` en cache ;
  - sauvegarde identique octet pour octet ;
  - carte et prochaine séance inchangées ;
  - 10 écrans, rien d'écrit ;
- nouvel utilisateur : sas, service worker, écrans, hors connexion ;
- aucune erreur JavaScript, aucune requête échouée.

## 4. Scénario propre à l'étape

Écrire `<D>/scenario-<x.y>.mjs`. Il exporte par défaut
`async ({ nav, devices, U, R, v, suivre, propre, net }) => { … }` : `nav` est un Chromium déjà lancé, `R` la racine du
dépôt, et `v(condition, message)` compte un contrôle. Il joue la fonction de l'étape au doigt sur la production
(nouveau contexte `devices['iPhone 13']`, choix du profil dans `#sas`), et vérifie aussi le même écran hors connexion.

Les attentes se calculent à partir des vraies données du dépôt (`data/*.json`, `js/modules-donnees.js` lus depuis `R`),
jamais à partir de valeurs devinées. Exemple de l'étape 2.2 : jouer le cas `commande-hs` avec un choix `danger`, voir
l'erreur critique sur la fiche du module I01, la refaire sans faute, voir l'erreur effacée.

## 5. Rapport au porteur

- Commit déployé, version servie, durée de la CI.
- Chaque contrôle ✔ / ✘ avec ce qu'il prouve. Un ✘ ne se tait jamais :
  - en chercher la cause (capture, `p.textContent('body')`) ;
  - dire si c'est la production ou le script ;
  - pour une régression en production, prévenir tout de suite et revenir en arrière par pull request (délégation :
    fusion sur CI verte et revue de Sourcery finie).
- Un changement attendu de la sauvegarde (nouveau champ écrit par l'étape) s'explique champ par champ.
- Ensuite : skill `bilan-etape` (bilan final) et mise à jour de `docs/etat.md`.
