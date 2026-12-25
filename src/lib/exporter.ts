import { extname, posix } from 'node:path';

/**
 * Rend une page indépendante de l'endroit où elle est servie. Le site public utilise des adresses
 * comme `/candidats/x` ; la préversion privée vit dans un sous-dossier, sans règles de serveur.
 */
export function relativiser(html: string, fichier: string): string {
  const base = posix.dirname(fichier);
  const relatif = (adresse: string) => {
    const [chemin = '', ancre] = adresse.split('#');
    const cible = chemin === '/' ? 'accueil.html' : chemin.slice(1) + (extname(chemin) ? '' : '.html');
    return (posix.relative(base, cible) || posix.basename(cible)) + (ancre === undefined ? '' : `#${ancre}`);
  };
  const racine = posix.relative(base, '.');
  return html
    .replace('<meta charset="utf-8">', `<meta charset="utf-8"><script src="${relatif('/apercu.js')}" data-page="${fichier}"></script>`)
    .replace(/\b(href|src|component-url|renderer-url)="(\/(?!\/)[^"]*)"/g, (_, attribut: string, adresse: string) => {
      const r = relatif(adresse);
      return `${attribut}="${attribut.endsWith('-url') && !r.startsWith('.') ? `./${r}` : r}"`;
    })
    .replace('data-racine="/" data-ext=""', `data-racine="${racine ? `${racine}/` : ''}" data-ext=".html" data-video="lien"`)
    // Dans une page privée, un lecteur vidéo ne peut pas s'afficher : le lien s'ouvre sur YouTube.
    .replaceAll('Regarder ici', 'Regarder sur YouTube')
    .replaceAll('Lire la vidéo', 'Voir la vidéo sur YouTube');
}

/** Les feuilles de style et leurs polices sont dans le même dossier. */
export const relativiserCss = (css: string) => css.replace(/url\((["']?)\/fichiers\//g, 'url($1./');

/**
 * Pour GitHub Pages : le site vit sous `/<dépôt>/`, et chaque adresse nomme son fichier. Sans cela,
 * `/candidats` hésiterait entre la page et le dossier du même nom.
 */
export function prefixer(texte: string, adresse: string): string {
  const racine = new URL(adresse).pathname.replace(/\/$/, '');
  const complete = (a: string) => {
    const [chemin = '', ancre] = a.split('#');
    return (chemin === '/' || extname(chemin) ? chemin : `${chemin}.html`) + (ancre === undefined ? '' : `#${ancre}`);
  };
  return texte
    .replace(/\b(href|src|component-url|renderer-url)="(\/(?!\/)[^"]*)"/g, (_, attribut: string, a: string) => `${attribut}="${racine}${complete(a)}"`)
    .replace(/(?<=(?:href|content)="|<loc>)(https:[^"<]*)(?=["<])/g, (a) => (a.startsWith(`${adresse}/`) ? adresse + complete(a.slice(adresse.length)) : a))
    .replace('data-racine="/" data-ext=""', `data-racine="${racine}/" data-ext=".html"`);
}
