/**
 * Vérifie que chaque citation à relire se trouve mot pour mot dans une de ses pages d'origine.
 * Demande un accès réseau, et `pdftotext` pour les programmes en PDF : lancé avant d'ouvrir
 * une pull request, pas pendant la construction.
 *
 *   pnpm citations [dossier du contenu]
 */
import { execFileSync } from 'node:child_process';
import { citationPresente } from '../src/lib/citations';
import { lireDossier } from '../src/lib/lire-dossier';
import { schemaPosition, schemaVerification } from '../src/lib/schemas';

interface Citation {
  id: string;
  texte: string;
  pages: string[];
}

const citations: Citation[] = lireDossier(process.argv[2] ?? 'src/content').fichiers.flatMap((f): Citation[] => {
  if (f.collection === 'verifications') {
    const v = schemaVerification.parse(f.donnees);
    return v.statut === 'relu' ? [] : [{ id: f.id, texte: v.citation, pages: [v.pageCitation] }];
  }
  if (f.collection === 'positions')
    return schemaPosition.parse(f.donnees).cases.flatMap((c) => (c.etat === 'publiee' && c.statut !== 'relu' ? [{ id: `${f.id} (${c.candidat})`, texte: c.citation, pages: c.sources.map((s) => s.url) }] : []));
  return [];
});

const cache = new Map<string, Promise<string>>();
const lire = (adresse: string) => {
  const url = adresse.split('#')[0]!;
  let page = cache.get(url);
  if (!page) {
    page = fetch(url, { signal: AbortSignal.timeout(30_000), headers: { 'user-agent': 'controle-citations/1.0' } }).then(async (r) => {
      if (!r.ok) throw new Error(`page inaccessible (${r.status})`);
      if (!r.headers.get('content-type')?.includes('pdf')) return r.text();
      return execFileSync('pdftotext', ['-', '-'], { input: Buffer.from(await r.arrayBuffer()), encoding: 'utf8', maxBuffer: 64e6 });
    });
    cache.set(url, page);
  }
  return page;
};

async function controler({ texte, pages }: Citation): Promise<string | null> {
  const lues = await Promise.allSettled(pages.map(lire));
  if (lues.some((l) => l.status === 'fulfilled' && citationPresente(l.value, texte))) return null;
  const refus = lues.find((l) => l.status === 'rejected');
  return refus && !lues.some((l) => l.status === 'fulfilled') ? String((refus as PromiseRejectedResult).reason) : 'citation introuvable dans ses pages';
}

// Quatre à la fois, pour rester discret avec les sites consultés.
const attente = [...citations];
let echecs = 0;
await Promise.all(
  Array.from({ length: 4 }, async () => {
    for (let c = attente.shift(); c; c = attente.shift()) {
      const probleme = await controler(c);
      if (!probleme) continue;
      echecs++;
      console.error(`${c.id} : ${probleme}`);
    }
  }),
);
console.log(`${citations.length} citation(s) contrôlée(s), ${echecs} à revoir.`);
process.exit(echecs ? 1 : 0);
