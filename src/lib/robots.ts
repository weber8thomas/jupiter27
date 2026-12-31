/** Les noms sous lesquels un site peut s'adresser à nous dans son robots.txt : nos outils tournent avec Claude, quel que soit le nom envoyé. */
const NOUS = ['claude-user', 'claude-code', 'claude-searchbot'];

/** Sites dont les conditions écrites refusent toute lecture automatique ou tout résumé, même sans nous nommer dans une règle. */
const REFUS_ECRITS = ['lefigaro.fr', 'radiofrance.fr'];

interface Regle {
  permis: boolean;
  chemin: string;
}

function groupes(robots: string): Map<string, Regle[]> {
  const tous = new Map<string, Regle[]>();
  let agents: string[] = [];
  let entete = false;
  for (const brute of robots.split(/\r?\n/)) {
    const [, cle, valeur] = /^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i.exec(brute.replace(/#.*/, '')) ?? [];
    if (!cle) continue;
    const nom = cle.toLowerCase();
    if (nom === 'user-agent') {
      if (!entete) agents = [];
      entete = true;
      agents.push(valeur!.toLowerCase());
      if (!tous.has(agents.at(-1)!)) tous.set(agents.at(-1)!, []);
    } else if (nom === 'allow' || nom === 'disallow') {
      entete = false;
      if (valeur) for (const a of agents) tous.get(a)!.push({ permis: nom === 'allow', chemin: valeur });
    }
  }
  return tous;
}

const correspond = (regle: string, chemin: string) =>
  new RegExp(`^${regle.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\$(?!$)/g, '\\$')}`).test(chemin);

/** La règle la plus longue l'emporte ; à égalité, celle qui permet. Un seul de nos noms refusé suffit à refuser. */
export function permis(robots: string, chemin: string): boolean {
  const tous = groupes(robots);
  const nommes = NOUS.filter((n) => tous.has(n));
  return (nommes.length ? nommes : ['*']).every((agent) => {
    const [gagnante] = (tous.get(agent) ?? []).filter((r) => correspond(r.chemin, chemin)).sort((a, b) => b.chemin.length - a.chemin.length || Number(b.permis) - Number(a.permis));
    return gagnante?.permis ?? true;
  });
}

const cache = new Map<string, Promise<string>>();

/** Ouvre une page seulement si le site le permet. Sinon, lève une erreur qui le dit. */
export async function ouvrir(adresse: string, agent: string): Promise<Response> {
  const url = new URL(adresse);
  if (REFUS_ECRITS.some((s) => url.hostname === s || url.hostname.endsWith(`.${s}`))) throw new Error('le site refuse la lecture automatique');
  const options = () => ({ signal: AbortSignal.timeout(30_000), headers: { 'user-agent': agent } });
  let robots = cache.get(url.origin);
  if (!robots) {
    robots = fetch(`${url.origin}/robots.txt`, options()).then((r) => {
      if (r.ok) return r.text();
      if (r.status === 404 || r.status === 410) return '';
      throw new Error(`règles du site illisibles (${r.status})`);
    });
    cache.set(url.origin, robots);
  }
  if (!permis(await robots, url.pathname + url.search)) throw new Error('le site refuse la lecture automatique');
  const reponse = await fetch(url, options());
  if (!reponse.ok) throw new Error(`page inaccessible (${reponse.status})`);
  return reponse;
}
