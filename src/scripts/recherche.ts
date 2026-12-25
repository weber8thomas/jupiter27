import { chercher, type Fiche, preparer } from '../lib/recherche';
import { lien } from './carnet';

const page = document.querySelector<HTMLElement>('[data-page-recherche]')!;
const champ = page.querySelector<HTMLInputElement>('input[type=search]')!;
const etat = page.querySelector<HTMLElement>('[data-etat]')!;
const exemples = page.querySelector<HTMLElement>('[data-exemples]')!;
/** Résultats montrés à la fois. */
const PAS = 10;

let prets: Promise<ReturnType<typeof preparer>> | undefined;
const charger = () =>
  (prets ??= fetch(`${document.documentElement.dataset['racine'] ?? '/'}donnees/recherche.json`)
    .then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<Fiche[]>;
    })
    .then(preparer)
    .catch((e: unknown) => {
      // Un nouvel essai doit pouvoir réussir.
      prets = undefined;
      throw e;
    }));

const bloc = (classes: string, texte: string) => {
  const s = document.createElement('span');
  s.className = classes;
  s.textContent = texte;
  return s;
};

function ligne(f: Fiche) {
  const li = document.createElement('li');
  li.className = 'border-filet border-b-2 py-4';
  const a = document.createElement('a');
  a.href = lien(f.href.slice(1));
  a.className = 'group text-encre flex flex-col items-start gap-2 no-underline';
  const verdict = f.verdict && page.querySelector<HTMLTemplateElement>(`[data-verdict="${f.verdict}"]`);
  if (verdict) a.append(verdict.content.cloneNode(true));
  a.append(bloc('font-titre text-base leading-tight font-bold', f.titre), bloc('text-xl leading-snug font-semibold group-hover:underline', f.texte), bloc('text-encre-douce text-base', [f.qui, f.quand].filter(Boolean).join(', ')));
  li.append(a);
  return li;
}

let tour = 0;
async function afficher() {
  const ici = ++tour;
  let question = '';
  try {
    question = decodeURIComponent(location.hash.replace(/^#q=/, '')).trim();
  } catch {
    // Adresse abîmée : comme une question vide.
  }
  if (!location.hash.startsWith('#q=')) question = '';
  champ.value = question;
  exemples.hidden = question !== '';
  const listes = [...page.querySelectorAll<HTMLElement>('[data-resultats]')];
  for (const l of listes) l.hidden = true;
  etat.textContent = question ? 'Recherche…' : '';
  if (!question) return;
  let trouves: Fiche[];
  try {
    trouves = chercher(question, await charger());
  } catch {
    if (ici === tour) etat.textContent = 'La recherche n’a pas pu se charger. Vérifiez votre connexion, puis réessayez.';
    return;
  }
  if (ici !== tour) return;
  etat.textContent = trouves.length ? `${trouves.length} résultat${trouves.length > 1 ? 's' : ''}` : 'Nous n’avons encore rien vérifié là-dessus. Cela ne veut dire ni vrai, ni faux. Essayez avec moins de mots.';
  for (const l of listes) {
    const siens = trouves.filter((f) => f.type === l.dataset['resultats']);
    const ul = l.querySelector('ul')!;
    const plus = l.querySelector<HTMLButtonElement>('[data-plus]')!;
    ul.replaceChildren();
    const suite = () => {
      const avant = ul.childElementCount;
      ul.append(...siens.slice(avant, avant + PAS).map(ligne));
      plus.hidden = ul.childElementCount >= siens.length;
      return ul.children[avant];
    };
    suite();
    plus.onclick = () => suite()?.querySelector('a')?.focus({ preventScroll: true });
    l.hidden = siens.length === 0;
  }
}

exemples.addEventListener('click', (e) => {
  const b = (e.target as Element).closest('[data-exemple]');
  if (b) location.hash = `q=${encodeURIComponent(b.textContent!.trim())}`;
});
addEventListener('hashchange', () => void afficher());
void afficher();
