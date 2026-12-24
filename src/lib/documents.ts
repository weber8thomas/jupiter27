import { CHOIX, type Decision } from './relecture';

export interface Document {
  id: string;
  donnees: Record<string, unknown>;
}

const estObjet = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);

/** Lit les documents enregistrés par la page de relecture : un tableau JSON, ou un document par ligne. */
export function lireDocuments(texte: string): Document[] {
  const brut: unknown[] = [];
  try {
    const tout: unknown = JSON.parse(texte);
    brut.push(...(Array.isArray(tout) ? tout : estObjet(tout) && Array.isArray(tout['docs'] ?? tout['documents']) ? ((tout['docs'] ?? tout['documents']) as unknown[]) : [tout]));
  } catch {
    for (const ligne of texte.split('\n')) if (ligne.trim().startsWith('{')) brut.push(JSON.parse(ligne));
  }
  return brut.flatMap((d) => (estObjet(d) && typeof d['id'] === 'string' && estObjet(d['data']) ? [{ id: d['id'], donnees: d['data'] }] : []));
}

const JOUR = /^\d{4}-\d{2}-\d{2}$/;

/** Les décisions de la page : un document par lot, une entrée par élément. Tout ce qui est mal formé arrête l'opération. */
export function lireDecisions(documents: Document[]): { decisions: Map<string, Decision>; par: string } {
  const decisions = new Map<string, Decision>();
  let par = 'l’éditeur du site';
  for (const { id, donnees } of documents) {
    if (id === 'relecteur') {
      if (typeof donnees['nom'] === 'string' && donnees['nom'].trim()) par = donnees['nom'].trim();
      continue;
    }
    for (const [cle, d] of Object.entries(donnees)) {
      if (d === null) continue;
      if (!/^[0-9a-f]{16}$/.test(cle) || !estObjet(d) || !CHOIX.includes(d['choix'] as Decision['choix']) || typeof d['le'] !== 'string' || !JOUR.test(d['le'])) throw new Error(`Décision illisible dans ${id} : ${cle}`);
      decisions.set(cle, { choix: d['choix'] as Decision['choix'], le: d['le'], ...(typeof d['note'] === 'string' && d['note'].trim() && { note: d['note'].trim() }) });
    }
  }
  return { decisions, par };
}
