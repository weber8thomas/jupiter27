/** Couleur et hachures calculées depuis la place sur l'axe (0 à gauche, 10 à droite), jamais choisies à la main. */
const REPERES: [position: number, l: number, c: number, h: number][] = [
  [0, 0.53, 0.2, 24], // rouge
  [2.5, 0.66, 0.15, 5], // rose
  [5, 0.68, 0.115, 80], // ocre
  [6, 0.64, 0.045, 245], // gris bleu
  [7.5, 0.55, 0.13, 253], // bleu
  [10, 0.27, 0.08, 264], // bleu nuit
];

function melange(position: number): [number, number, number] {
  const p = Math.min(10, Math.max(0, position));
  const i = Math.max(1, REPERES.findIndex(([x]) => x >= p));
  const [x0, l0, c0, h0] = REPERES[i - 1]!;
  const [x1, l1, c1, h1] = REPERES[i]!;
  const t = (p - x0) / (x1 - x0);
  // Mélange en coordonnées cartésiennes : on passe par des teintes ternes plutôt que par le vert.
  const ab = (c: number, h: number) => [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)] as const;
  const [a0, b0] = ab(c0, h0);
  const [a1, b1] = ab(c1, h1);
  return [l0 + (l1 - l0) * t, a0 + (a1 - a0) * t, b0 + (b1 - b0) * t];
}

const oklab = (l: number, a: number, b: number) => `oklab(${l.toFixed(3)} ${a.toFixed(3)} ${b.toFixed(3)})`;

export function couleur(position: number): { trait: string; fond: string } {
  const [l, a, b] = melange(position);
  return { trait: oklab(l, a, b), fond: oklab(0.88 - (1 - l) * 0.08, a * 0.42, b * 0.42) };
}

/** Second indice, pour ne jamais dépendre de la seule couleur : l'angle des hachures suit aussi la position. */
export function angleHachures(position: number): number {
  return Math.round(-60 + Math.min(10, Math.max(0, position)) * 12);
}
