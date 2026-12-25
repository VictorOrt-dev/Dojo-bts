// Aucun bouton mort, seconde moitié : chaque exercice (cas, bancs, isolement, dépannages, logique câblée) et les autres
// écrans. Le promeneur est dans boutons.mjs ; deux suites, pour partager le temps.
import { promener } from './boutons.mjs';

export default ctx => promener(ctx, ['cas', 'banc', 'isolement', 'dépannage', 'logique', 'autres écrans']);
