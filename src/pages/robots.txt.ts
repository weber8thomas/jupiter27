import type { APIRoute } from 'astro';
import { EDITION } from '../lib/site';

/** Avant l'ouverture, chaque page demande déjà à ne pas être indexée : il faut donc qu'elle reste lisible par les robots. */
export const GET: APIRoute = () => new Response(['User-agent: *', 'Allow: /', EDITION.ouvert && `Sitemap: ${EDITION.adresse}/plan-du-site.xml`].filter(Boolean).join('\n') + '\n');
