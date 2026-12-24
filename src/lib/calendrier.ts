/** Dates officielles du scrutin, heure de Paris (heure d'été : UTC+2). */
export const PREMIER_TOUR = '2027-04-18';
export const SECOND_TOUR = '2027-05-02';

/** De vendredi minuit à la fermeture des derniers bureaux, dimanche 20 h : rien de nouveau n'est publié. */
const RESERVES = [
  ['2027-04-17T00:00:00+02:00', '2027-04-18T20:00:00+02:00'],
  ['2027-05-01T00:00:00+02:00', '2027-05-02T20:00:00+02:00'],
] as const;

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
    const jours = (Date.parse(date) - aujourdhui) / 86_400_000;
    if (jours >= 0) return { tour, jours };
  }
  return null;
}
