/**
 * Compte les vérifications par candidat sur une période glissante, pour repérer
 * un candidat trop ou trop peu contrôlé. C'est un signal pour choisir les prochains :
 * il ne modifie jamais un verdict.
 */
export interface Equilibre {
  candidat: string;
  nombre: number;
  signal: 'ok' | 'trop' | 'trop_peu';
}

export function equilibre(verifications: { candidat: string; date: string }[], candidats: string[], jour: string, fenetre = 14): Equilibre[] {
  const fin = Date.parse(jour);
  const debut = fin - (fenetre - 1) * 86_400_000;
  const dansFenetre = verifications.filter((v) => Date.parse(v.date) >= debut && Date.parse(v.date) <= fin && candidats.includes(v.candidat));
  const moyenne = candidats.length ? dansFenetre.length / candidats.length : 0;
  return candidats.map((candidat) => {
    const nombre = dansFenetre.filter((v) => v.candidat === candidat).length;
    // Sous deux vérifications par candidat en moyenne, l'écart ne veut encore rien dire.
    const signal = moyenne < 2 ? 'ok' : nombre > moyenne * 2 ? 'trop' : nombre < moyenne / 2 ? 'trop_peu' : 'ok';
    return { candidat, nombre, signal };
  });
}

type AOrdonner = { id: string; date: string; dit: string };
/** Les plus récentes d'abord ; le même jour, le propos le plus récent d'abord. Le verdict ne compte jamais dans l'ordre. */
export const ordreVerifications = (a: AOrdonner, b: AOrdonner) => b.date.localeCompare(a.date) || b.dit.localeCompare(a.dit) || a.id.localeCompare(b.id);
