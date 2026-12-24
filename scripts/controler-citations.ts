/**
 * Vérifie que la citation de chaque vérification à relire se trouve mot pour mot
 * dans la page indiquée. Demande un accès réseau : lancé par la routine
 * quotidienne avant d'ouvrir la pull request, pas pendant la construction.
 */
import { citationPresente } from '../src/lib/citations';
import { lireDossier } from '../src/lib/lire-dossier';
import { schemaVerification } from '../src/lib/schemas';

const { fichiers } = lireDossier(process.argv[2] ?? 'src/content');
const aControler = fichiers
  .filter((f) => f.collection === 'verifications')
  .map((f) => ({ id: f.id, v: schemaVerification.parse(f.donnees) }))
  .filter(({ v }) => v.statut !== 'relu');

const resultats = await Promise.all(
  aControler.map(async ({ id, v }) => {
    try {
      const reponse = await fetch(v.pageCitation, { signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'controle-citations/1.0' } });
      if (!reponse.ok) return { id, probleme: `page inaccessible (${reponse.status})` };
      return { id, probleme: citationPresente(await reponse.text(), v.citation) ? null : 'citation introuvable dans la page' };
    } catch (e) {
      return { id, probleme: `page inaccessible (${e instanceof Error ? e.message : String(e)})` };
    }
  }),
);
const echecs = resultats.filter((r) => r.probleme);
for (const r of echecs) console.error(`${r.id} : ${r.probleme}`);
console.log(`${resultats.length} citation(s) contrôlée(s), ${echecs.length} à revoir.`);
process.exit(echecs.length ? 1 : 0);
