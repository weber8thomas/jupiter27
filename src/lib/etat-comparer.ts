/**
 * L'état de la page Comparer tient dans l'adresse, après le #, pour pouvoir la partager :
 *   #education--melenchon--philippe        deux à quatre personnes côte à côte
 *   #education--melenchon--philippe--ecarts seulement les réponses différentes
 *   #education--point--parcoursup          tout le monde sur un point
 *   #choix--melenchon--philippe            même chose, sans thème choisi
 * Le navigateur n'envoie jamais cette partie de l'adresse au serveur.
 */
export interface Etat {
  theme: string;
  vue: 'cote' | 'tous';
  point: string;
  choix: string[];
  /** Côte à côte : seulement les réponses différentes. */
  ecarts: boolean;
}
export interface Reperes {
  themes: { id: string; points: { id: string }[] }[];
  candidats: { id: string }[];
}
export const MAX_CHOIX = 4;

export function lireEtat(ancre: string, reperes: Reperes, carnet: string[] = []): Etat {
  const [premier = '', ...reste] = ancre.replace(/^#/, '').split('--');
  const theme = reperes.themes.find((t) => t.id === premier) ?? reperes.themes[0]!;
  const connus = (ids: string[]) => [...new Set(ids)].filter((id) => reperes.candidats.some((c) => c.id === id)).slice(0, MAX_CHOIX);
  const parPoint = reste[0] === 'point';
  const point = theme.points.find((p) => parPoint && p.id === reste[1]) ?? theme.points[0]!;
  const demandes = parPoint ? [] : connus(reste);
  const choix = demandes.length ? demandes : connus(carnet);
  return { theme: theme.id, point: point.id, choix, vue: parPoint || choix.length < 2 ? 'tous' : 'cote', ecarts: !parPoint && reste.includes('ecarts') };
}

export const ecrireEtat = (e: Etat) => `#${(e.vue === 'cote' ? [e.theme, ...e.choix, ...(e.ecarts ? ['ecarts'] : [])] : [e.theme, 'point', e.point]).join('--')}`;

/** Compare des étiquettes de groupe. Il faut au moins deux réponses pour dire quelque chose. */
export function accord(groupes: (string | undefined)[]): 'proches' | 'differentes' | 'incomplet' {
  const connus = groupes.filter((g) => g !== undefined);
  if (new Set(connus).size > 1) return 'differentes';
  return connus.length === groupes.length ? 'proches' : 'incomplet';
}
