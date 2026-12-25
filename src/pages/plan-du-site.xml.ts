import type { APIRoute } from 'astro';
import { lireCandidats, lireInterviews, lireThemes, lireVerifications } from '../lib/contenu';
import { EDITION } from '../lib/site';

const FIXES = ['/', '/candidats', '/comparer', '/themes', '/verifications', '/verifications/bilan', '/recherche', '/programmes', '/interviews', '/methode', '/corrections', '/credits', '/mentions-legales'];

/** Le plan pour les moteurs de recherche. Vide tant que l'adresse publique n'est pas connue. */
export const GET: APIRoute = async () => {
  const pages = [
    ...FIXES,
    ...(await lireCandidats()).map((c) => `/candidats/${c.id}`),
    ...(await lireCandidats()).map((c) => `/programmes/${c.id}`),
    ...(await lireThemes()).map((t) => `/themes/${t.id}`),
    ...(await lireInterviews()).filter((i) => i.extraits.length).map((i) => `/interviews/${i.id}`),
    ...(await lireVerifications()).map((v) => `/verifications/${v.id}`),
  ];
  const urls = EDITION.adresse ? pages.map((page) => `<url><loc>${EDITION.adresse}${page}</loc></url>`).join('\n') : '';
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`, { headers: { 'Content-Type': 'application/xml' } });
};
