// Serveur local de développement : npm run serveur (port 8000, ou PORT=…). Le service worker reste en mode « dev »
// (réseau d'abord) : chaque modification se voit au rechargement.
import { demarrerServeur } from '../tests/outils.mjs';

const port = Number(process.env.PORT) || 8000;
const serveur = await demarrerServeur(undefined, { port });
console.log(`Elec learning : ${serveur.url}`);
