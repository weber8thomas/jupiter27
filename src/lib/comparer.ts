import { casePubliee, type FicheCandidat, type FicheTheme, type Positions } from './contenu';

export interface Reponse {
  resume: string;
  detail?: string | undefined;
  citation: string;
  groupe: string;
  source: { titre: string; editeur: string; url: string };
}
/** point → candidat → réponse. Une réponse absente veut dire « rien trouvé ». */
export type Tableau = Record<string, Record<string, Reponse>>;

export function tableau(theme: FicheTheme, positions: Positions, candidats: FicheCandidat[]): Tableau {
  return Object.fromEntries(
    theme.points.map((p) => [
      p.id,
      Object.fromEntries(
        candidats.flatMap((c) => {
          const r = casePubliee(positions, `${theme.id}/${p.id}`, c.id);
          if (!r) return [];
          const { titre, editeur, url } = r.sources[0]!;
          return [[c.id, { resume: r.resume, detail: r.detail, citation: r.citation, groupe: r.groupe, source: { titre, editeur, url } }]];
        }),
      ),
    ]),
  );
}
