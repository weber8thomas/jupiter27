import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';
import { type NomCollection, SCHEMAS } from './schemas';

export interface Fichier {
  collection: NomCollection;
  id: string;
  donnees: unknown;
}

export interface Probleme {
  fichier: string;
  message: string;
}

export function lireDossier(racine: string): { fichiers: Fichier[]; problemes: Probleme[] } {
  const fichiers: Fichier[] = [];
  const problemes: Probleme[] = [];
  for (const collection of Object.keys(SCHEMAS) as NomCollection[]) {
    const base = join(racine, collection);
    if (!existsSync(base)) continue;
    for (const entree of readdirSync(base, { recursive: true, withFileTypes: true })) {
      if (!entree.isFile() || entree.name.startsWith('.')) continue;
      const chemin = join(entree.parentPath, entree.name);
      const nom = relative(racine, chemin).split(sep).join('/');
      if (!entree.name.endsWith('.yaml')) {
        problemes.push({ fichier: nom, message: 'extension inattendue, il faut .yaml' });
        continue;
      }
      try {
        fichiers.push({ collection, id: nom.slice(collection.length + 1, -5), donnees: parse(readFileSync(chemin, 'utf8')) });
      } catch (e) {
        problemes.push({ fichier: nom, message: e instanceof Error ? e.message : String(e) });
      }
    }
  }
  return { fichiers, problemes };
}

/** Contrôle chaque fichier, puis les liens entre fichiers que les schémas seuls ne voient pas. */
export function controler(fichiers: Fichier[]): Probleme[] {
  const problemes: Probleme[] = [];
  const ids = (c: NomCollection) => new Set(fichiers.filter((f) => f.collection === c).map((f) => f.id));
  const candidats = ids('candidats');
  const interviews = ids('interviews');
  const verifications = ids('verifications');
  const points = new Set<string>();
  const valides: { fichier: Fichier; nom: string; data: unknown }[] = [];

  for (const f of fichiers) {
    const nom = `${f.collection}/${f.id}.yaml`;
    const resultat = SCHEMAS[f.collection].safeParse(f.donnees);
    if (!resultat.success) {
      for (const i of resultat.error.issues) problemes.push({ fichier: nom, message: `${i.path.join('.') || 'racine'} : ${i.message}` });
      continue;
    }
    valides.push({ fichier: f, nom, data: resultat.data });
    if (f.collection === 'themes') for (const p of SCHEMAS.themes.parse(f.donnees).points) points.add(`${f.id}/${p.id}`);
  }

  const inconnu = (nom: string, quoi: string, id: string) => problemes.push({ fichier: nom, message: `${quoi} inconnu : ${id}` });
  for (const { fichier: f, nom } of valides) {
    if (f.collection === 'positions') {
      const p = SCHEMAS.positions.parse(f.donnees);
      if (f.id !== `${p.theme}/${p.point}`) problemes.push({ fichier: nom, message: `le chemin attendu est positions/${p.theme}/${p.point}.yaml` });
      if (!points.has(`${p.theme}/${p.point}`)) inconnu(nom, 'point', `${p.theme}/${p.point}`);
      for (const c of p.cases) if (!candidats.has(c.candidat)) inconnu(nom, 'candidat', c.candidat);
    } else if (f.collection === 'interviews') {
      const i = SCHEMAS.interviews.parse(f.donnees);
      if (!candidats.has(i.candidat)) inconnu(nom, 'candidat', i.candidat);
      for (const n of i.extraits.flatMap((e) => e.notes)) {
        if (n.point && !points.has(n.point)) inconnu(nom, 'point', n.point);
        if (n.verification && !verifications.has(n.verification)) inconnu(nom, 'propos vérifié', n.verification);
      }
    } else if (f.collection === 'verifications') {
      const v = SCHEMAS.verifications.parse(f.donnees);
      if (!f.id.startsWith(`${v.date}/`)) problemes.push({ fichier: nom, message: `le fichier doit être rangé dans verifications/${v.date}/` });
      if (!candidats.has(v.candidat)) inconnu(nom, 'candidat', v.candidat);
      if (v.interview && !interviews.has(v.interview)) inconnu(nom, 'interview', v.interview);
    }
  }
  return problemes;
}
