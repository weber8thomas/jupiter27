import { type CollectionKey, getCollection } from 'astro:content';
import { BLOCS } from './echiquier';
import { ordreVerifications } from './equite';
import { entreesPubliees, montrerBrouillons } from './publication';
import { signature } from './suivis';
import { typo } from './texte';

export const PREVERSION = process.env['PREVERSION'] === 'oui';
const brouillons = montrerBrouillons({ DEV: import.meta.env.DEV, MONTRER_BROUILLONS: process.env['MONTRER_BROUILLONS'], PREVERSION: process.env['PREVERSION'] });

/** Seul point d'accès au contenu pour les pages : le filtre de contrôle y est toujours appliqué. */
export async function lire<C extends CollectionKey>(nom: C) {
  return entreesPubliees(await getCollection(nom), brouillons);
}

const cleNom = (nom: string) => nom.replace(/^(de|d') ?/i, '');

/** De gauche à droite selon le bloc officiel, puis par ordre alphabétique à l'intérieur d'un bloc. */
export async function lireCandidats() {
  return (await lire('candidats'))
    .map(({ id, data }) => ({ id, ...data }))
    .sort((a, b) => BLOCS.indexOf(a.echiquier.bloc) - BLOCS.indexOf(b.echiquier.bloc) || cleNom(a.nom).localeCompare(cleNom(b.nom), 'fr'));
}
export type FicheCandidat = Awaited<ReturnType<typeof lireCandidats>>[number];

export async function lireThemes() {
  return (await lire('themes'))
    .map(({ id, data }) => ({ id, ...data, nom: typo(data.nom), points: data.points.map((p) => ({ ...p, titre: typo(p.titre), question: typo(p.question) })) }))
    .sort((a, b) => a.ordre - b.ordre);
}
export type FicheTheme = Awaited<ReturnType<typeof lireThemes>>[number];

export async function lireVerifications() {
  const interviews = new Map((await lire('interviews')).map(({ id, data }) => [id, data]));
  return (await lire('verifications'))
    .map(({ id, data }) => {
      const interview = data.interview ? interviews.get(data.interview) : undefined;
      /** Où et quand la phrase a été dite. */
      return { id, ...data, qui: signature(data.auteur, data.fonction), dit: interview?.date ?? data.prononce?.le ?? data.date, media: interview?.media ?? data.prononce?.ou, extrait: interview?.extraits.find((e) => e.notes.some((n) => n.verification === id)) };
    })
    .sort(ordreVerifications);
}
export type FicheVerification = Awaited<ReturnType<typeof lireVerifications>>[number];

export async function lireInterviews() {
  return (await lire('interviews')).map(({ id, data }) => ({ id, ...data })).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

export type FicheInterview = Awaited<ReturnType<typeof lireInterviews>>[number];

type Case = Awaited<ReturnType<typeof lire<'positions'>>>[number]['data']['cases'][number];
export type CasePubliee = Extract<Case, { etat: 'publiee' }>;

/** `positions.get('education/parcoursup')` donne les cases du point, une par candidat. */
export async function lirePositions() {
  return new Map((await lire('positions')).map(({ data }) => [`${data.theme}/${data.point}`, new Map(data.cases.map((c) => [c.candidat, c]))]));
}
export type Positions = Awaited<ReturnType<typeof lirePositions>>;

export const casePubliee = (positions: Positions, point: string, candidat: string): CasePubliee | undefined => {
  const c = positions.get(point)?.get(candidat);
  return c?.etat === 'publiee' ? c : undefined;
};

/**
 * Les réponses d'un point, rangées par groupe. L'ordre suit celui des candidats, de gauche à droite.
 * `vides` : on a cherché sans rien trouver. `attente` : la réponse n'a pas passé le contrôle. Ne jamais
 * confondre les deux : dire « rien trouvé » d'une réponse en attente serait faux.
 */
export function groupes(positions: Positions, point: string, candidats: FicheCandidat[]) {
  const sortie = new Map<string, FicheCandidat[]>();
  const vides: FicheCandidat[] = [];
  const attente: FicheCandidat[] = [];
  for (const candidat of candidats) {
    const c = casePubliee(positions, point, candidat.id);
    if (!c) (positions.get(point)?.has(candidat.id) ? vides : attente).push(candidat);
    else sortie.set(c.groupe, [...(sortie.get(c.groupe) ?? []), candidat]);
  }
  return { reponses: [...sortie].map(([titre, qui]) => ({ titre, qui })), vides, attente };
}
