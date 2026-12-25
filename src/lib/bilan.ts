import type { VERDICTS } from './schemas';

type Verdict = (typeof VERDICTS)[number];

/** Sous ce nombre de phrases tranchées, un pourcentage ne voudrait rien dire : on ne montre que le compte. */
export const SEUIL = 5;

/** Le bilan d'un candidat ne compte que ses propres phrases : celles des autres figures de son camp sont à part. */
export const separer = <T extends { fonction?: string | undefined }>(phrases: T[]) => ({ siennes: phrases.filter((v) => !v.fonction), camp: phrases.filter((v) => v.fonction) });

export interface Bilan {
  total: number;
  compte: Record<Verdict, number>;
  /** Phrases tranchées : toutes, sauf les invérifiables. */
  tranchees: number;
  exactes: number;
  /** Part des phrases vraies ou plutôt vraies parmi celles tranchées. Absente sous le seuil. */
  part?: number;
}

export function bilan(verdicts: Verdict[]): Bilan {
  const compte: Bilan['compte'] = { vrai: 0, plutot_vrai: 0, trompeur: 0, faux: 0, inverifiable: 0 };
  for (const v of verdicts) compte[v]++;
  const total = verdicts.length;
  const tranchees = total - compte.inverifiable;
  const exactes = compte.vrai + compte.plutot_vrai;
  return { total, compte, tranchees, exactes, ...(tranchees >= SEUIL && { part: Math.round((100 * exactes) / tranchees) }) };
}
