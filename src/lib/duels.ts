import { casePubliee, type FicheCandidat, type FicheTheme, type Positions } from './contenu';

export interface Duel {
  theme: FicheTheme;
  point: FicheTheme['points'][number];
  camps: [FicheCandidat, FicheCandidat];
}

/**
 * Un désaccord par thème pour l'accueil. À chaque fois, on prend les deux personnes les moins
 * montrées jusque-là parmi celles qui répondent différemment : personne n'est mis en avant.
 */
export function duels(themes: FicheTheme[], positions: Positions, candidats: FicheCandidat[]): Duel[] {
  const vus = new Map(candidats.map((c) => [c.id, 0]));
  const sortie: Duel[] = [];
  for (const theme of themes) {
    let meilleur: (Duel & { poids: number }) | undefined;
    for (const point of theme.points) {
      const cle = `${theme.id}/${point.id}`;
      const presents = candidats.flatMap((c) => {
        const p = casePubliee(positions, cle, c.id);
        return p ? [{ c, groupe: p.groupe }] : [];
      });
      for (const a of presents)
        for (const b of presents) {
          if (a.groupe >= b.groupe) continue;
          const poids = vus.get(a.c.id)! + vus.get(b.c.id)!;
          if (!meilleur || poids < meilleur.poids) meilleur = { theme, point, camps: candidats.indexOf(a.c) < candidats.indexOf(b.c) ? [a.c, b.c] : [b.c, a.c], poids };
        }
    }
    if (!meilleur) continue;
    for (const c of meilleur.camps) vus.set(c.id, vus.get(c.id)! + 1);
    sortie.push({ theme: meilleur.theme, point: meilleur.point, camps: meilleur.camps });
  }
  return sortie;
}
