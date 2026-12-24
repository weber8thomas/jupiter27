/**
 * Retire tout ce qu'un humain n'a pas relu, à tous les niveaux d'un contenu.
 *
 * Règle : un objet qui porte un `statut` n'est gardé que s'il vaut « relu ».
 * Elle s'applique aussi aux éléments imbriqués (une affaire dans une fiche,
 * une case dans une position), sans avoir à lister les champs un par un :
 * une rubrique ajoutée plus tard est protégée d'office.
 */
export function publiable<T>(valeur: T): T | undefined {
  if (Array.isArray(valeur)) return valeur.map(publiable).filter((v) => v !== undefined) as T;
  if (valeur === null || typeof valeur !== 'object' || valeur instanceof Date) return valeur;
  if ('statut' in valeur && valeur.statut !== 'relu') return undefined;
  const sortie: Record<string, unknown> = {};
  for (const [cle, v] of Object.entries(valeur)) {
    const garde = publiable(v);
    if (garde !== undefined) sortie[cle] = garde;
  }
  return sortie as T;
}

/** Les brouillons ne s'affichent qu'avec `pnpm dev`, et seulement si on le demande. Aucun build ne les contient. */
export function montrerBrouillons(env: { PROD: boolean; MONTRER_BROUILLONS?: string | undefined }): boolean {
  return !env.PROD && env.MONTRER_BROUILLONS === 'oui';
}

export function entreesPubliees<T extends { data: object }>(entrees: T[], brouillons = false): T[] {
  if (brouillons) return entrees;
  return entrees.flatMap((e) => {
    const data = publiable(e.data);
    return data === undefined ? [] : [{ ...e, data }];
  });
}
