// Export de la sauvegarde dans un fichier JSON (interface : feuille de partage, lien de téléchargement).
// Le contenu vient de storage.js (donneesExport), qui note aussi la date de l'export mené à bout (noterExport).
// Sur mobile : feuille de partage (Enregistrer dans Fichiers, Drive, mail…). Sinon : téléchargement.

import * as stockage from './storage.js';

// Renvoie false si l'élève a annulé le partage (rien n'est noté), true sinon.
export async function exporter() {
  const contenu = stockage.donneesExport();
  const nom = `elec-learning-${new Date().toISOString().slice(0, 10)}.json`;
  const fichier = new File([contenu], nom, { type: 'application/json' });

  const mobile = matchMedia('(pointer: coarse)').matches;
  let partage = false;
  if (mobile && navigator.canShare?.({ files: [fichier] })) {
    try {
      await navigator.share({ files: [fichier], title: 'Sauvegarde Elec learning' });
      partage = true;
    } catch (err) {
      if (err.name === 'AbortError') return false; // l'utilisateur a annulé
      // Autre erreur : on se rabat sur le téléchargement.
    }
  }
  if (!partage) {
    const url = URL.createObjectURL(fichier);
    const lien = Object.assign(document.createElement('a'), { href: url, download: nom });
    document.body.append(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  stockage.noterExport();
  return true;
}
