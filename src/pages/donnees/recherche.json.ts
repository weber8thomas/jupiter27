import type { APIRoute } from 'astro';
import { casePubliee, lireCandidats, lirePositions, lireThemes, lireVerifications } from '../../lib/contenu';
import type { Fiche } from '../../lib/recherche';
import { dateLongue, typo } from '../../lib/texte';

/** Tout ce que la page Recherche peut trouver. Elle le charge une fois, puis cherche dans le navigateur. */
export const GET: APIRoute = async () => {
  const candidats = await lireCandidats();
  const positions = await lirePositions();
  const partis = new Map(candidats.map((c) => [c.id, `${c.prenom} ${c.nom} ${c.parti} ${c.sigle}`]));
  const phrases = (await lireVerifications())
    .sort((a, b) => b.dit.localeCompare(a.dit) || a.id.localeCompare(b.id))
    .map((v): Fiche => ({ type: 'phrase', href: `/verifications/${v.id}`, qui: typo(v.qui), titre: typo(v.sujet), texte: typo(`« ${v.citation} »`), plus: `${v.resume} ${v.chiffres.map((c) => `${c.valeur} ${c.libelle}`).join(' ')} ${partis.get(v.candidat) ?? ''}`, verdict: v.verdict, quand: dateLongue(v.dit) }));
  const reponses = (await lireThemes()).flatMap((t) =>
    t.points.flatMap((p) =>
      candidats.flatMap((c): Fiche[] => {
        const r = casePubliee(positions, `${t.id}/${p.id}`, c.id);
        return r ? [{ type: 'programme', href: `/themes/${t.id}#${p.id}`, qui: `${c.prenom} ${c.nom}`, titre: p.question, texte: typo(r.resume), plus: `${t.nom} ${c.parti} ${c.sigle}` }] : [];
      }),
    ),
  );
  return Response.json([...phrases, ...reponses]);
};
