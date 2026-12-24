/** Nom des sites où mènent les liens, quand ils ne portent pas le nom du média de l'interview. */
const SITES: Record<string, string> = {
  'youtube.com': 'YouTube',
  'lcp.fr': 'LCP',
  'franceinfo.fr': 'franceinfo',
  'francetvpro.fr': 'France TV Pro',
  'hespress.com': 'Hespress',
  'legrandcontinent.eu': 'Le Grand Continent',
  'sudradio.fr': 'Sud Radio',
  'tf1info.fr': 'TF1 Info',
  'publicsenat.fr': 'Public Sénat',
  'europe1.fr': 'Europe 1',
};
const lettres = (t: string) => t.normalize('NFD').replace(/\P{L}/gu, '').toLowerCase();

/** Dit où mène vraiment un lien : l'interview elle-même, ou l'article d'un autre site qui la rapporte. */
export function versSite(url: string, media: string): string {
  const hote = new URL(url).hostname.replace(/^www\./, '');
  const connu = Object.keys(SITES).find((s) => hote === s || hote.endsWith(`.${s}`));
  if (connu === 'youtube.com') return 'Ouvrir sur YouTube';
  const nom = connu ? SITES[connu]! : lettres(hote).startsWith(lettres(media)) ? media : hote;
  return `${lettres(media).startsWith(lettres(nom)) ? 'Ouvrir sur' : 'Compte rendu sur'} ${nom}`;
}
