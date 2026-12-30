import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIRoute } from 'astro';
import { lireCandidats } from '../../lib/contenu';
import { casePortrait, DOSSIER_PORTRAITS, figures } from '../../lib/portraits';

export async function getStaticPaths() {
  const candidats = (await lireCandidats()).filter((c) => c.portrait && casePortrait(c.id));
  return [...candidats.flatMap((c) => [`${c.id}.svg`, `${c.id}.webp`]), ...figures.map((f) => `${f.id}.webp`)].map((fichier) => ({ params: { fichier } }));
}

export const GET: APIRoute = ({ params }) => {
  const fichier = String(params['fichier']);
  return new Response(readFileSync(join(DOSSIER_PORTRAITS, fichier)), { headers: { 'Content-Type': fichier.endsWith('.svg') ? 'image/svg+xml' : 'image/webp' } });
};
