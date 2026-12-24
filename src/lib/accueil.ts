import { jourAParis } from './calendrier';
import type { FicheCandidat, FicheTheme } from './contenu';

export interface Question {
  theme: FicheTheme;
  point: FicheTheme['points'][number];
}

/** Une question par thème pour l'accueil : celle qui a le plus de réponses. Le contenu des réponses ne compte pas. */
export function questions(themes: FicheTheme[], candidats: FicheCandidat[], repond: (cle: string, candidat: string) => boolean): Question[] {
  return themes.flatMap((theme) => {
    const notes = theme.points.map((point) => ({ theme, point, n: candidats.filter((c) => repond(`${theme.id}/${point.id}`, c.id)).length }));
    const meilleur = notes.reduce((a, b) => (b.n > a.n ? b : a));
    return meilleur.n > 1 ? [{ theme, point: meilleur.point }] : [];
  });
}

/** Numéro du jour à Paris : ce qui est en tête de l'accueil tourne chaque jour, sans choix de notre part. */
export const rang = (instant: Date) => Math.floor(Date.parse(jourAParis(instant)) / 86_400_000);

/** Le face-à-face proposé d'abord : deux personnes éloignées dans la liste. Chacune revient aussi souvent que les autres. */
export function faceAFace<T>(candidats: T[], jour: number): [T, T] | undefined {
  const n = candidats.length;
  if (n < 2) return undefined;
  const [a, b] = [jour % n, (jour + Math.floor(n / 2)) % n].sort((x, y) => x - y) as [number, number];
  return [candidats[a]!, candidats[b]!];
}
