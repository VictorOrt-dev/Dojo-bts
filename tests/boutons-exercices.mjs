// Aucun bouton mort, seconde moitié : chaque exercice (cas, bancs, isolement, dépannages, logique câblée) et les autres
// écrans. Le promeneur est dans boutons.mjs ; deux suites, pour partager le temps.
import { promener } from './boutons.mjs';
import { nouvellePage } from './outils.mjs';

export default async function (ctx) {
  await promener(ctx, ['cas', 'banc', 'isolement', 'dépannage', 'logique', 'autres écrans']);

  // Le promeneur replie la console quand elle gêne : ici, sans la replier, le bas de la page doit rester atteignable.
  const { contexte, page: p } = await nouvellePage(ctx.navigateur, { profil: 'debutant', serviceWorkers: 'block' });
  await p.goto(`${ctx.url}#/credits`); await p.waitForSelector('#vue > *');
  await p.evaluate(() => { location.hash = '#/entrainement/banc?tuto=1'; });
  await p.waitForSelector('.console-banc');
  const place = () => p.evaluate(() => {
    window.scrollTo(0, document.documentElement.scrollHeight);
    const dernier = [...document.querySelectorAll('#vue :is(button, summary)')].filter(e => e.checkVisibility() && !e.closest('.console-banc')).at(-1);
    return Math.round(document.querySelector('.console-banc').getBoundingClientRect().top - dernier.getBoundingClientRect().bottom);
  });
  let marge = await place();
  for (let i = 0; i < 20 && marge < 0; i++) { await p.waitForTimeout(50); marge = await place(); }
  ctx.t.ok(marge >= 0, `guide du banc, premier affichage : la dernière commande de la page se dégage de la console${marge < 0 ? ` — marge ${marge} px` : ''}`);
  await contexte.close();
}
