import { parseDocument } from 'yaml';

/**
 * Relecture par cases à cocher.
 *
 * Chaque élément à relire a une ligne dans la description de la pull request :
 *   - [ ] **Trompeur** « … » <!-- relecture:verifications/2027-01-05/exemple -->
 * À la fusion, les éléments cochés passent en « relu », les autres sont retirés.
 */
export interface LigneRelecture {
  id: string;
  coche: boolean;
}

const LIGNE = /^\s*[-*] \[([ xX])\] .*<!-- relecture:(\S+) -->\s*$/;
/** Seules les vérifications quotidiennes passent par ce circuit. Interdit aussi toute remontée de dossier. */
const IDENTIFIANT = /^verifications\/\d{4}-\d{2}-\d{2}\/[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function lireLignes(description: string): LigneRelecture[] {
  const lignes: LigneRelecture[] = [];
  let dansUnBloc = false;
  for (const brute of description.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(brute)) dansUnBloc = !dansUnBloc;
    const m = dansUnBloc ? null : LIGNE.exec(brute);
    if (!m) continue;
    const id = m[2]!;
    if (!IDENTIFIANT.test(id)) throw new Error(`Identifiant de relecture refusé : ${id}`);
    if (lignes.some((l) => l.id === id)) throw new Error(`Élément présent deux fois : ${id}`);
    lignes.push({ id, coche: m[1] !== ' ' });
  }
  return lignes;
}

/** Marque un fichier comme relu en gardant ses commentaires et sa mise en forme. */
export function marquerRelu(yaml: string, par: string, le: string): string {
  const doc = parseDocument(yaml);
  if (doc.errors.length) throw doc.errors[0]!;
  const statut = doc.get('statut');
  if (statut !== 'a_relire') throw new Error(`Seul un contenu « a_relire » peut être validé (statut actuel : ${String(statut)})`);
  doc.set('statut', 'relu');
  doc.set('relecture', { par, le });
  return doc.toString({ lineWidth: 0 });
}

export interface Plan {
  valides: string[];
  retires: string[];
  absents: string[];
}

export function planifier(lignes: LigneRelecture[], existe: (id: string) => boolean): Plan {
  const presents = lignes.filter((l) => existe(l.id));
  return {
    valides: presents.filter((l) => l.coche).map((l) => l.id),
    retires: presents.filter((l) => !l.coche).map((l) => l.id),
    absents: lignes.filter((l) => !existe(l.id)).map((l) => l.id),
  };
}
