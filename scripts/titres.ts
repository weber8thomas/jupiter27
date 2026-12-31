/**
 * Relève les titres du moment qui citent un candidat ou une figure suivie, camp par camp, sans rien juger.
 * N'ouvre que les pages que le site permet de lire automatiquement.
 * Premier pas de la vérification quotidienne : il dit quelles pages ouvrir. Demande un accès réseau.
 *
 *   pnpm titres
 */
import { normaliser, texteDeLaPage } from '../src/lib/citations';
import { lireDossier } from '../src/lib/lire-dossier';
import { ouvrir } from '../src/lib/robots';
import { schemaCandidat } from '../src/lib/schemas';
import { lireSuivis } from '../src/lib/suivis';

const PAGES = `
https://www.politiquematin.fr/politique
https://www.rtl.fr/actu/politique
https://www.rtl.fr/programmes/l-invite-de-7h40
https://www.bfmtv.com/politique/
https://www.bfmtv.com/politique/elections/presidentielle/
https://www.leparisien.fr/politique/
https://www.leparisien.fr/elections/presidentielle/
https://www.publicsenat.fr/actualites/politique
https://lcp.fr/actualites
https://www.sudradio.fr/politique
`.trim().split('\n');

const suivis = lireSuivis();
const camps = lireDossier('src/content').fichiers.flatMap((f) => {
  if (f.collection !== 'candidats') return [];
  const c = schemaCandidat.parse(f.donnees);
  // Un nom de famille qui est aussi un prénom ne suffit pas à reconnaître la personne.
  const candidat = c.nom === 'Philippe' ? `${c.prenom} ${c.nom}` : c.nom;
  return [{ id: f.id, noms: [candidat, ...(suivis[f.id] ?? []).filter((s) => !s.fin).map((s) => s.nom)].map(normaliser) }];
});

const titres = new Map<string, string>();
const lues = await Promise.allSettled(
  PAGES.map(async (page) => {
    const r = await ouvrir(page, 'Claude-User/1.0');
    let liens = 0;
    for (const [, href, dedans] of (await r.text()).matchAll(/<a\b[^>]*?href="([^"]+)"[^>]*>(.*?)<\/a>/gs)) {
      const titre = texteDeLaPage(dedans!.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
      if (titre.length < 25 || !URL.canParse(href!, page)) continue;
      liens++;
      const url = new URL(href!, page).href.split('#')[0]!;
      if (!titres.has(url)) titres.set(url, titre.slice(0, 220));
    }
    // Une page qui s'ouvre sans aucun titre a changé de forme : elle compte comme non lue.
    if (!liens) throw new Error('aucun titre reconnu');
  }),
);

const lister = (nom: string, garder: (titre: string) => boolean) => {
  const vus = new Set<string>();
  const trouves = [...titres].filter(([, titre]) => garder(normaliser(titre)) && !vus.has(titre) && vus.add(titre));
  console.log(`\n## ${nom} : ${trouves.length}`);
  for (const [url, titre] of trouves) console.log(`- ${titre}\n  ${url}`);
};
lister('récapitulatifs des invités', (t) => t.includes('invités politiques du'));
for (const c of camps) lister(c.id, (t) => c.noms.some((n) => new RegExp(`(?<!\\p{L})${n}(?!\\p{L})`, 'u').test(t)));

const refus = lues.flatMap((l, i) => (l.status === 'rejected' ? [`${PAGES[i]} (${(l.reason as Error).message})`] : []));
console.log(`\n${PAGES.length - refus.length} pages lues sur ${PAGES.length}.${refus.length ? ` Non lues : ${refus.join(', ')}` : ''}`);
if (refus.length > PAGES.length / 2) process.exitCode = 1;
