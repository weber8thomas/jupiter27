/**
 * Cinq zones égales, une par bloc de la grille des nuances du ministère de l’Intérieur
 * (circulaires de 2026). Personne n’est classé à l’intérieur d’une zone : aucune source
 * publique accessible ne le fait pour les douze, et nous ne l’inventons pas.
 */
export const BLOCS = ['extreme_gauche', 'gauche', 'centre', 'droite', 'extreme_droite'] as const;
export type Bloc = (typeof BLOCS)[number];

export const NOMS_BLOCS: Record<Bloc, string> = {
  extreme_gauche: 'Extrême gauche',
  gauche: 'Gauche',
  centre: 'Centre',
  droite: 'Droite',
  extreme_droite: 'Extrême droite',
};

/** Milieu de la zone sur un axe de 0 (à gauche) à 10 (à droite) : 1, 3, 5, 7 ou 9. */
export const position = (bloc: Bloc) => BLOCS.indexOf(bloc) * 2 + 1;

/**
 * Deux encres, comme en risographie : plus de rouge à gauche, plus de bleu à droite.
 * Leur part vient de la place sur l’axe (0 à gauche, 10 à droite), jamais choisie à la main.
 */
export function parts(place: number): { rouge: number; bleu: number } {
  const bleu = Math.min(10, Math.max(0, place)) / 10;
  return { rouge: 1 - bleu, bleu };
}

/** Rayon des points d’une trame de maille `maille` pour couvrir la part voulue. Au maximum, les points se touchent et forment un aplat. */
export function rayonPoint(part: number, maille: number): number {
  return Number((maille * Math.sqrt(part ** 1.25 / Math.PI) * (1 + 0.24 * part)).toFixed(2));
}
