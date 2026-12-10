#!/bin/sh
# Graphify (github.com/Graphify-Labs/graphify) : après une compaction, rappelle que le graphe existe et remet à zéro
# ses rappels de la session (« graphify hook-guard compact »). Ne fait rien, sans erreur ni sortie, tant qu'il n'y a pas
# de graphe (graphify-out/graph.json, ignoré par git) ou que graphify n'est pas installé : cas d'une session cloud.
# Le plugin lançait en plus « uvx --from graphifyy… » avant chaque Bash, Grep, Read et Glob (téléchargement depuis
# PyPI) : non repris, voir .claude/OUTILS-TIERS.md. Ne bloque jamais (code de sortie 0), 8 s au plus.
# Usage (hook SessionStart « compact » de .claude/settings.json) : sh graphify-garde.sh compact
racine="${CLAUDE_PROJECT_DIR:-$(pwd)}"
[ "$1" = compact ] || exit 0
[ -f "$racine/graphify-out/graph.json" ] || exit 0
command -v graphify >/dev/null 2>&1 || exit 0
cd "$racine" 2>/dev/null || exit 0
if command -v timeout >/dev/null 2>&1; then timeout 8 graphify hook-guard compact; else graphify hook-guard compact; fi
exit 0
