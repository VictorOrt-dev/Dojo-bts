// Sonde : les garde-fous de Claude Code sont-ils actifs dans cette session ?
//
// Le garde-fou (.claude/hooks/garde-fous.mjs) refuse toute commande qui lance ce script avec node : ce refus prouve
// qu'il voit les commandes avant qu'elles s'exécutent. Si ce script s'exécute, aucun garde-fou ne les voit.
// Usage : node outils/sonde-garde-fous.mjs (code 1 s'il s'exécute).

console.error([
  'GARDE-FOUS INACTIFS : cette sonde aurait dû être refusée avant de s\'exécuter.',
  'Cause probable : la session ne s\'est pas ouverte dans le dépôt (Claude Code ne lit .claude/settings.json que dans',
  'le dossier de départ de la session, par exemple quand le dépôt a été cloné en cours de route).',
  'Remède : node outils/activer-garde-fous.mjs <dossier de départ de la session>, puis relancer cette sonde.',
  'Tant qu\'elle s\'exécute : ne rien modifier dans le dépôt, et prévenir le porteur.',
].join('\n'));
process.exit(1);
