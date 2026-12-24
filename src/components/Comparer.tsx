import { useEffect, useMemo, useRef, useState } from 'react';
import type { Reponse, Tableau } from '../lib/comparer';
import { accord, type Etat, ecrireEtat, lireEtat } from '../lib/etat-comparer';
import { typo } from '../lib/texte';
import { basculer, ecrireCarnet, lien as lienClient, lireCarnet } from '../scripts/carnet';

interface Personne {
  id: string;
  prenom: string;
  nom: string;
  portrait: boolean;
}
interface Theme {
  id: string;
  nom: string;
  points: { id: string; titre: string; question: string }[];
}
interface Props {
  candidats: Personne[];
  themes: Theme[];
  /** Réponses du premier thème, déjà dans la page. Les autres se chargent au besoin. */
  depart: Tableau;
}

function Tete({ qui, racine, className }: { qui: Personne; racine: string; className: string }) {
  return qui.portrait ? (
    <img src={`${racine}portraits/${qui.id}.webp`} alt="" width={360} height={390} className={`block aspect-12/13 object-contain object-bottom ${className}`} />
  ) : (
    <svg viewBox="0 0 100 122" aria-hidden="true" className={`fill-filet block ${className}`}>
      <path d="M50 6C69 6 76 24 72 43C69 59 62 69 50 69C38 69 31 59 28 43C24 24 31 6 50 6ZM4 122C4 98 20 86 39 81L40 62L60 62L61 81C80 86 96 98 96 122Z" />
    </svg>
  );
}

const VIDE = 'Rien trouvé à ce stade';
const ATTENTE = 'À vérifier';

function Texte({ r }: { r: Reponse | null | undefined }) {
  if (!r) return <p className="text-encre-douce leading-snug">{r === null ? VIDE : ATTENTE}</p>;
  return (
    <>
      <p className="leading-snug">{typo(r.resume)}</p>
      <details className="text-base">
        <summary className="py-1.5">Le texte d’origine</summary>
        <div className="flex flex-col gap-2 pt-1 pb-2">
          <blockquote className="border-filet border-l-4 pl-3 italic">{typo(`« ${r.citation} »`)}</blockquote>
          {r.detail && <p>{typo(r.detail)}</p>}
        </div>
      </details>
      <a href={r.source.url} className="self-start py-0.5 text-base">
        Source : {r.source.editeur}
      </a>
    </>
  );
}

const LIBELLES = { differentes: 'Réponses différentes', proches: 'Réponses proches', incomplet: 'Incomplet' };

export default function Comparer({ candidats, themes, depart }: Props) {
  const reperes = { themes, candidats };
  const [etat, setEtat] = useState<Etat>(() => lireEtat('', reperes));
  const resultat = useRef<HTMLDivElement>(null);
  const choixPersonnes = useRef<HTMLFieldSetElement>(null);
  const [tables, setTables] = useState<Record<string, Tableau>>({ [themes[0]!.id]: depart });
  const [echec, setEchec] = useState(false);
  const [pret, setPret] = useState(false);
  const demandes = useRef(new Set([themes[0]!.id]));
  const lien = pret ? lienClient : (chemin: string) => `/${chemin}`;
  const racine = pret ? (document.documentElement.dataset['racine'] ?? '/') : '/';

  useEffect(() => {
    const relire = () => setEtat(lireEtat(location.hash, reperes, lireCarnet()));
    relire();
    setPret(true);
    addEventListener('hashchange', relire);
    return () => removeEventListener('hashchange', relire);
  }, []);

  // Sur téléphone, un lien vers une comparaison montre la comparaison, pas la grille des visages.
  // On attend les polices : elles changent la hauteur de ce qui est au-dessus.
  useEffect(() => {
    const [arrivee] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
    if (!pret || !location.hash || arrivee?.type !== 'navigate' || !matchMedia('(width < 48rem)').matches) return;
    document.fonts.ready.then(() => scrollY === 0 && resultat.current?.scrollIntoView({ behavior: 'instant' }));
  }, [pret]);

  useEffect(() => {
    const { theme } = etat;
    if (demandes.current.has(theme)) return;
    demandes.current.add(theme);
    setEchec(false);
    fetch(`${document.documentElement.dataset['racine'] ?? '/'}donnees/positions/${theme}.json`)
      .then((r) => (r.ok ? (r.json() as Promise<Tableau>) : Promise.reject(new Error(String(r.status)))))
      .then((t) => setTables((avant) => ({ ...avant, [theme]: t })))
      .catch(() => {
        demandes.current.delete(theme);
        setEchec(true);
      });
  }, [etat.theme]);

  const changer = (partie: Partial<Etat>) => {
    const suite = { ...etat, ...partie };
    if (partie.theme && !partie.point) suite.point = themes.find((t) => t.id === partie.theme)!.points[0]!.id;
    if (suite.vue === 'cote' && suite.choix.length < 2 && !partie.vue) suite.vue = 'tous';
    setEtat(suite);
    history.replaceState(null, '', ecrireEtat(suite));
  };
  const choisir = (id: string) => {
    const choix = basculer(etat.choix, id);
    ecrireCarnet(choix);
    changer({ choix, vue: choix.length > 1 ? 'cote' : 'tous' });
  };

  const theme = themes.find((t) => t.id === etat.theme)!;
  const table = tables[theme.id];
  const choisis = useMemo(() => candidats.filter((c) => etat.choix.includes(c.id)), [candidats, etat.choix]);
  const point = theme.points.find((p) => p.id === etat.point)!;

  const lignes = theme.points.map((p) => ({ p, reponses: choisis.map((c) => table?.[p.id]?.[c.id]) })).map((l) => ({ ...l, accord: accord(l.reponses.map((r) => r?.groupe)) }));
  const nombre = (a: (typeof lignes)[number]['accord']) => lignes.filter((l) => l.accord === a).length;
  const visibles = lignes.filter((l) => !etat.ecarts || l.accord === 'differentes');
  const colonnes = { '--colonnes': choisis.length } as React.CSSProperties;

  const groupes = new Map<string, Personne[]>();
  const vides: Personne[] = [];
  const attente: Personne[] = [];
  for (const c of candidats) {
    const r = table?.[point.id]?.[c.id];
    if (r) groupes.set(r.groupe, [...(groupes.get(r.groupe) ?? []), c]);
    else (r === null ? vides : attente).push(c);
  }

  return (
    <div className="flex flex-col gap-8">
      {/* Avant que le script soit prêt, un geste serait perdu : les commandes attendent. */}
      <fieldset ref={choixPersonnes} disabled={!pret} className="flex flex-col gap-3">
        <legend className="mb-3 text-xl">Choisissez de deux à quatre candidats, ou regardez tout le monde sur un point.</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(4.7rem,1fr))] gap-1.5 md:grid-cols-6 xl:grid-cols-12">
          {candidats.map((c) => {
            const pris = etat.choix.includes(c.id);
            return (
              <button key={c.id} type="button" aria-pressed={pris} onClick={() => choisir(c.id)} className={`font-titre flex cursor-pointer flex-col items-center gap-1.5 border-3 pt-2 text-center text-[clamp(0.78rem,2.9vw,0.95rem)] leading-tight font-bold ${pris ? 'border-bleu bg-carte' : 'hover:border-filet border-transparent'}`}>
                <Tete qui={c} racine={racine} className="w-full max-w-20 px-1" />
                <span className={`flex min-h-9 w-full items-center justify-center px-0.5 ${pris ? 'bg-bleu text-carte' : ''}`}>{c.nom}</span>
              </button>
            );
          })}
        </div>
      </fieldset>

      <div ref={resultat} className="flex scroll-mt-3 flex-wrap items-start gap-x-8 gap-y-5">
        {etat.vue === 'cote' && choisis.length > 1 && (
          <p className="font-titre flex w-full flex-wrap items-baseline justify-between gap-x-4 leading-tight font-bold md:hidden">
            <span className="min-w-0">{choisis.map((c) => c.nom).join(', ')}</span>
            <button type="button" onClick={() => choixPersonnes.current?.scrollIntoView()} className="text-bleu min-h-11 cursor-pointer underline underline-offset-4">
              Changer
            </button>
          </p>
        )}
        <label className="font-titre flex w-full flex-col gap-1.5 font-bold lg:hidden">
          Thème
          <select disabled={!pret} value={theme.id} onChange={(e) => changer({ theme: e.target.value })} className="border-bleu bg-carte h-13 w-full border-3 px-3 text-lg">
            {themes.map((t) => (
              <option key={t.id} value={t.id}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
        <nav aria-label="Thèmes" className="font-titre hidden w-60 flex-none flex-col gap-1 lg:flex">
          {themes.map((t) => (
            <button key={t.id} type="button" disabled={!pret} aria-pressed={t.id === theme.id} onClick={() => changer({ theme: t.id })} className={`border-bleu min-h-11 cursor-pointer border-2 px-3.5 py-1.5 text-left text-base leading-tight font-semibold ${t.id === theme.id ? 'bg-bleu text-carte' : 'bg-carte text-bleu hover:bg-bleu/12'}`}>
              {t.nom}
            </button>
          ))}
        </nav>

        <div className="cadre flex min-w-0 flex-[1_1_20rem] flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
            <h2 className="font-titre text-[clamp(min(2.2rem,9.3vw),5vw,3.6rem)] leading-none font-extrabold tracking-tight">{theme.nom}</h2>
            <div className="flex">
              <button type="button" disabled={!pret} aria-pressed={etat.vue === 'cote'} onClick={() => changer({ vue: 'cote' })} className="bouton !px-3.5 text-base">
                Côte à côte
              </button>
              <button type="button" disabled={!pret} aria-pressed={etat.vue === 'tous'} onClick={() => changer({ vue: 'tous' })} className="bouton -ml-[3px] !px-3.5 text-base">
                Tous sur un point
              </button>
            </div>
          </div>

          {echec && <p role="alert">Ce thème n’a pas pu se charger. Vérifiez la connexion, puis choisissez-le de nouveau.</p>}
          {!table && !echec && <p role="status">Chargement…</p>}

          {table && etat.vue === 'cote' && choisis.length < 2 && <p className="text-xl">Il faut au moins deux candidats. Touchez leurs portraits, juste au-dessus.</p>}

          {table && etat.vue === 'cote' && choisis.length >= 2 && (
            <>
              <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start font-semibold">
                <input type="checkbox" checked={etat.ecarts} onChange={(e) => changer({ ecarts: e.target.checked })} className="accent-bleu size-6" />
                Seulement les réponses différentes ({nombre('differentes')} sur {lignes.length})
              </label>
              {visibles.length === 0 && (
                <p>
                  {nombre('incomplet') === lignes.length
                    ? 'Comparaison impossible sur ce thème : à chaque question, il nous manque au moins une réponse.'
                    : `Aucune réponse différente repérée sur ce thème.${nombre('incomplet') ? ` À ${nombre('incomplet')} questions sur ${lignes.length}, il nous manque une réponse.` : ''}`}
                </p>
              )}
              <div className="flex flex-col gap-9">
                {visibles.map(({ p, reponses, accord: a }) => (
                  <section key={p.id} className="flex flex-col gap-3">
                    <div className="border-bleu flex flex-wrap items-baseline justify-between gap-x-5 gap-y-1 border-b-3 pb-2">
                      <h3 className="text-[1.35rem] leading-tight font-semibold">{typo(p.titre)}</h3>
                      <span className={`font-titre font-bold ${a === 'incomplet' ? 'text-encre-douce' : 'text-noir'}`}>
                        {a !== 'incomplet' && <span aria-hidden="true">{a === 'differentes' ? '≠ ' : '≈ '}</span>}
                        {LIBELLES[a]}
                      </span>
                    </div>
                    <p className="text-encre-douce">{typo(p.question)}</p>
                    <div className="colonnes" style={colonnes}>
                      {choisis.map((c, i) => (
                        <div key={c.id} className="flex min-w-0 items-start gap-3.5 md:flex-col md:gap-2">
                          <Tete qui={c} racine={racine} className="w-[min(3.5rem,15vw)] flex-none md:w-16" />
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <a href={lien(`candidats/${c.id}`)} className="text-encre font-titre self-start text-lg leading-tight font-bold no-underline hover:underline">
                              {c.nom}
                            </a>
                            <Texte r={reponses[i]} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            </>
          )}

          {table && etat.vue === 'tous' && (
            <>
              <div className="ruban font-titre md:flex md:flex-wrap md:gap-2">
                {theme.points.map((p) => (
                  <button key={p.id} type="button" disabled={!pret} aria-pressed={p.id === point.id} onClick={() => changer({ point: p.id })} className={`border-bleu min-h-11 cursor-pointer border-2 px-3.5 text-base leading-tight font-semibold ${p.id === point.id ? 'bg-bleu text-carte' : 'bg-carte text-bleu hover:bg-bleu/12'}`}>
                    {typo(p.titre)}
                  </button>
                ))}
              </div>
              <p className="text-2xl leading-snug font-semibold">{typo(point.question)}</p>
              <div className="flex flex-col">
                {[...groupes, [VIDE, vides] as const, [ATTENTE, attente] as const].filter(([, qui]) => qui.length).map(([titre, qui]) => (
                  <section key={titre} className="border-filet flex flex-wrap items-center gap-x-7 gap-y-3 border-t-2 py-5">
                    <h3 className={`font-titre min-w-0 flex-[1_1_12rem] text-[1.35rem] leading-tight font-bold ${qui === vides || qui === attente ? 'text-encre-douce' : ''}`}>{typo(titre)}</h3>
                    <ul className="flex flex-[3_1_18rem] flex-wrap gap-x-3 gap-y-4">
                      {qui.map((c) => (
                        <li key={c.id} className="w-[4.9rem]">
                          <a href={lien(`candidats/${c.id}`)} className="text-encre font-titre flex flex-col items-center gap-1 text-center text-[0.9rem] leading-tight font-bold no-underline hover:underline">
                            <Tete qui={c} racine={racine} className="w-16" />
                            {c.nom}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
              <a href={lien(`themes/${theme.id}#${point.id}`)} className="self-start py-1 font-semibold">
                Lire chaque réponse et sa source
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
