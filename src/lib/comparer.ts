import { casePubliee, type FicheCandidat, type FicheTheme, type Positions } from './contenu';

export interface Reponse {
  resume: string;
  detail?: string | undefined;
  citation: string;
  groupe: string;
  source: { titre: string; editeur: string; url: string };
}
/** point → candidat → réponse. `null` : rien trouvé. Absente : pas encore vérifiée. */
export type Tableau = Record<string, Record<string, Reponse | null>>;

export function tableau(theme: FicheTheme, positions: Positions, candidats: FicheCandidat[]): Tableau {
  return Object.fromEntries(
    theme.points.map((p) => [
      p.id,
      Object.fromEntries(
        candidats.flatMap((c): [string, Reponse | null][] => {
          const r = casePubliee(positions, `${theme.id}/${p.id}`, c.id);
          if (!r) return positions.get(`${theme.id}/${p.id}`)?.has(c.id) ? [[c.id, null]] : [];
          const { titre, editeur, url } = r.sources[0]!;
          return [[c.id, { resume: r.resume, detail: r.detail, citation: r.citation, groupe: r.groupe, source: { titre, editeur, url } }]];
        }),
      ),
    ]),
  );
}
