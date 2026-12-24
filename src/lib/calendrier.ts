/**
 * Dates annoncées par l'Élysée le 23 décembre 2026, heure de Paris (heure d'été : UTC+2).
 * https://www.elysee.fr/emmanuel-macron/2026/12/23/communique-de-presse-1
 */
export const PREMIER_TOUR = '2027-04-11';
export const SECOND_TOUR = '2027-04-25';

const JOUR = 86_400_000;
const avant = (date: string, jours: number) => new Date(Date.parse(date) - jours * JOUR).toISOString().slice(0, 10);

/** Les autres échéances découlent du premier tour, un dimanche. `calcule` : pas encore confirmée par un texte officiel. */
export const ECHEANCES = [
  { date: avant(PREMIER_TOUR, 37), titre: 'Fin des parrainages, 18 h', regle: 'sixième vendredi avant le premier tour', calcule: true },
  { date: avant(PREMIER_TOUR, 23), titre: 'Liste officielle au plus tard', regle: 'quatrième vendredi avant le premier tour', calcule: true },
  { date: avant(PREMIER_TOUR, 13), titre: 'Début de la campagne officielle', regle: 'deuxième lundi avant le premier tour', calcule: true },
  { date: PREMIER_TOUR, titre: 'Premier tour', regle: '', calcule: false },
  { date: SECOND_TOUR, titre: 'Second tour', regle: '', calcule: false },
] as const;

/** De vendredi minuit à la fermeture des derniers bureaux, dimanche 20 h : rien de nouveau n'est publié. */
const RESERVES = [PREMIER_TOUR, SECOND_TOUR].map((d) => [`${avant(d, 1)}T00:00:00+02:00`, `${d}T20:00:00+02:00`] as const);

export function enReserve(instant: Date): boolean {
  return RESERVES.some(([debut, fin]) => instant >= new Date(debut) && instant < new Date(fin));
}

export function jourAParis(instant: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(instant);
}

/** Nombre de jours avant le prochain tour, ou null quand l'élection est passée. */
export function joursAvantVote(instant: Date): { tour: 1 | 2; jours: number } | null {
  const aujourdhui = Date.parse(jourAParis(instant));
  for (const [tour, date] of [[1, PREMIER_TOUR], [2, SECOND_TOUR]] as const) {
    const jours = (Date.parse(date) - aujourdhui) / JOUR;
    if (jours >= 0) return { tour, jours };
  }
  return null;
}

/** Le compte à rebours de l'accueil, calculé à la construction puis à chaque visite. */
export function compteARebours(instant: Date): string | null {
  const vote = joursAvantVote(instant);
  if (!vote) return null;
  const quand = vote.jours === 0 ? 'aujourd’hui' : vote.jours === 1 ? 'demain' : `dans ${vote.jours} jours`;
  return `${vote.tour === 1 ? 'Premier' : 'Second'} tour ${quand}`;
}
