import type { APIRoute } from 'astro';
import { tableau } from '../../../lib/comparer';
import { type FicheTheme, lireCandidats, lirePositions, lireThemes } from '../../../lib/contenu';

export async function getStaticPaths() {
  return (await lireThemes()).map((theme) => ({ params: { theme: theme.id }, props: { theme } }));
}

export const GET: APIRoute<{ theme: FicheTheme }> = async ({ props }) => Response.json(tableau(props.theme, await lirePositions(), await lireCandidats()));
