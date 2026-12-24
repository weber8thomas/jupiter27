/**
 * Deux encres, comme en risographie : plus de rouge à gauche, plus de bleu à droite.
 * Leur part vient de la place sur l'axe (0 à gauche, 10 à droite), jamais choisie à la main.
 */
export function parts(position: number): { rouge: number; bleu: number } {
  const bleu = Math.min(10, Math.max(0, position)) / 10;
  return { rouge: 1 - bleu, bleu };
}

/** Rayon des points d'une trame de maille `maille` pour couvrir la part voulue. Au maximum, les points se touchent et forment un aplat. */
export function rayonPoint(part: number, maille: number): number {
  return Number((maille * Math.sqrt(part ** 1.25 / Math.PI) * (1 + 0.24 * part)).toFixed(2));
}
