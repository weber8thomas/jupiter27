import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { parse } from 'yaml';
import { type NomCollection, SCHEMAS } from './schemas';
import { lireSuivis, type Suivis } from './suivis';

export interface Fichier {
  collection: NomCollection;
  id: string;
  donnees: unknown;
}

export interface Probleme {
  fichier: string;
  message: string;
}

export function lireDossier(racine: string): { fichiers: Fichier[]; problemes: Probleme[]; suivis: Suivis } {
  const fichiers: Fichier[] = [];
  const problemes: Probleme[] = [];
  let suivis: Suivis = {};
  try {
    suivis = lireSuivis(racine);
  } catch (e) {
    problemes.push({ fichier: 'suivis.yaml', message: e instanceof Error ? e.message : String(e) });
  }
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
  return { fichiers, problemes, suivis };
}

/** Contrôle chaque fichier, puis les liens entre fichiers que les schémas seuls ne voient pas. */
export function controler(fichiers: Fichier[], suivis: Suivis = {}): Probleme[] {
  const problemes: Probleme[] = [];
  const ids = (c: NomCollection) => new Set(fichiers.filter((f) => f.collection === c).map((f) => f.id));
  const candidats = ids('candidats');
  const interviews = ids('interviews');
  const themes = ids('themes');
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

  const noms = new Map(valides.flatMap(({ fichier: f }) => {
    if (f.collection !== 'candidats') return [];
    const c = SCHEMAS.candidats.parse(f.donnees);
    return [[f.id, `${c.prenom} ${c.nom}`] as const];
  }));
  for (const id of Object.keys(suivis)) if (candidats.size && !candidats.has(id)) problemes.push({ fichier: 'suivis.yaml', message: `candidat inconnu : ${id}` });
  /** Une phrase est du candidat, ou d'une figure suivie de son camp dont la fonction est écrite. Jamais entre les deux. */
  const verifierQui = (nom: string, qui: string, candidat: string, fonction: string | undefined, le: string) => {
    if (!fonction) {
      if (noms.has(candidat) && noms.get(candidat) !== qui) problemes.push({ fichier: nom, message: `${qui} n'est pas le candidat : il faut sa \`fonction\`` });
      return;
    }
    if (noms.get(candidat) === qui) problemes.push({ fichier: nom, message: 'le candidat n’a pas de `fonction`' });
    else if (!suivis[candidat]?.some((s) => s.nom === qui && (!s.fin || le <= s.fin))) problemes.push({ fichier: nom, message: `${qui} n'est pas dans suivis.yaml pour ${candidat}` });
  };
  const invites = new Map(valides.flatMap(({ fichier: f }) => (f.collection === 'interviews' ? [[f.id, SCHEMAS.interviews.parse(f.donnees)] as const] : [])));

  const inconnu = (nom: string, quoi: string, id: string) => problemes.push({ fichier: nom, message: `${quoi} inconnu : ${id}` });
  for (const { fichier: f, nom } of valides) {
    if (f.collection === 'positions') {
      const p = SCHEMAS.positions.parse(f.donnees);
      if (f.id !== `${p.theme}/${p.point}`) problemes.push({ fichier: nom, message: `le chemin attendu est positions/${p.theme}/${p.point}.yaml` });
      if (!points.has(`${p.theme}/${p.point}`)) inconnu(nom, 'point', `${p.theme}/${p.point}`);
      for (const c of p.cases) if (!candidats.has(c.candidat)) inconnu(nom, 'candidat', c.candidat);
    } else if (f.collection === 'candidats') {
      for (const t of Object.keys(SCHEMAS.candidats.parse(f.donnees).enBref)) if (!themes.has(t)) inconnu(nom, 'thème', t);
    } else if (f.collection === 'interviews') {
      const i = SCHEMAS.interviews.parse(f.donnees);
      if (!candidats.has(i.candidat)) inconnu(nom, 'candidat', i.candidat);
      verifierQui(nom, i.invite, i.candidat, i.fonction, i.date);
      for (const n of i.extraits.flatMap((e) => e.notes)) {
        if (n.point && !points.has(n.point)) inconnu(nom, 'point', n.point);
        if (n.verification && !verifications.has(n.verification)) inconnu(nom, 'propos vérifié', n.verification);
      }
    } else if (f.collection === 'verifications') {
      const v = SCHEMAS.verifications.parse(f.donnees);
      if (!f.id.startsWith(`${v.date}/`)) problemes.push({ fichier: nom, message: `le fichier doit être rangé dans verifications/${v.date}/` });
      if (!candidats.has(v.candidat)) inconnu(nom, 'candidat', v.candidat);
      const i = v.interview ? invites.get(v.interview) : undefined;
      verifierQui(nom, v.auteur, v.candidat, v.fonction, i?.date ?? v.prononce?.le ?? v.date);
      if (i && (i.invite !== v.auteur || i.candidat !== v.candidat)) problemes.push({ fichier: nom, message: `l'interview est de ${i.invite}, pas de ${v.auteur}` });
      if (v.interview && !interviews.has(v.interview)) inconnu(nom, 'interview', v.interview);
    }
  }
  return problemes;
}
