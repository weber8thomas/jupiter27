import type { Reponse, Tableau } from '../lib/comparer';
import { typo } from '../lib/texte';
import { lien } from './carnet';

const programme = document.querySelector<HTMLElement>('[data-programme]')!;
const moi = programme.dataset['programme']!;
/** De gauche à droite, comme partout sur le site. */
const personnes = [...programme.querySelectorAll<HTMLTemplateElement>('template[data-personne]')].map((t) => ({ id: t.dataset['personne']!, nom: t.dataset['nom']!, portrait: t }));
const monNom = personnes.find((p) => p.id === moi)!.nom;

const tables = new Map<string, Promise<Tableau>>();
const charger = (theme: string) => {
  const deja = tables.get(theme);
  if (deja) return deja;
  const t = fetch(`${document.documentElement.dataset['racine'] ?? '/'}donnees/positions/${theme}.json`).then((r) => (r.ok ? (r.json() as Promise<Tableau>) : Promise.reject(new Error(String(r.status)))));
  tables.set(theme, t);
  t.catch(() => tables.delete(theme));
  return t;
};

function creer<K extends keyof HTMLElementTagNameMap>(balise: K, classes = '', texte = '') {
  const e = document.createElement(balise);
  e.className = classes;
  if (texte) e.textContent = texte;
  return e;
}

/** Les réponses des autres, rangées par groupe : d'abord ceux qui disent à peu près la même chose. */
function panneau(cle: string, reponses: Record<string, Reponse | null>) {
  const [theme, point] = cle.split('/');
  const cadre = creer('div', 'border-bleu mt-1 flex flex-col gap-4 border-t-2 pt-4');
  const mien = reponses[moi]?.groupe;
  const autres = personnes.filter((p) => p.id !== moi);
  const groupes = new Map<string, typeof autres>();
  for (const p of autres) {
    const g = reponses[p.id]?.groupe;
    if (g) groupes.set(g, [...(groupes.get(g) ?? []), p]);
  }
  const ranges = [...groupes].sort(([a], [b]) => Number(b === mien) - Number(a === mien));
  for (const [titre, qui] of ranges) {
    const section = creer('div', 'flex flex-col gap-2.5');
    const tete = creer('p', 'font-titre leading-tight font-bold', typo(titre));
    if (titre === mien) tete.prepend(creer('span', 'bg-bleu text-carte mb-1.5 block w-fit rounded-full px-2.5 py-0.5 text-base', `Comme ${monNom}`));
    const ul = creer('ul', 'flex flex-col gap-3');
    for (const p of qui) {
      const li = creer('li', 'flex items-start gap-3');
      const texte = creer('p', 'min-w-0 flex-1 leading-snug');
      const nom = creer('a', 'font-titre text-encre block font-bold', p.nom);
      nom.href = lien(`programmes/${p.id}#${theme}`);
      texte.append(nom, typo(reponses[p.id]!.resume));
      li.append(p.portrait.content.cloneNode(true), texte);
      ul.append(li);
    }
    section.append(tete, ul);
    cadre.append(section);
  }
  if (!ranges.length) cadre.append(creer('p', '', 'Nous n’avons trouvé aucune réponse chez les autres.'));
  const sans = autres.filter((p) => reponses[p.id] === null);
  if (sans.length && ranges.length) cadre.append(creer('p', 'text-encre-douce text-base', `Rien trouvé à ce stade : ${sans.map((p) => p.nom).join(', ')}.`));
  const tout = creer('a', 'self-start py-2 font-semibold', 'Voir les citations et les sources');
  tout.href = lien(`themes/${theme}#${point}`);
  cadre.append(tout);
  return cadre;
}

for (const bouton of programme.querySelectorAll<HTMLAnchorElement>('[data-comparer-ici]')) {
  // Sans script, c'est un lien vers la page du thème. Ici, il ouvre la comparaison sur place.
  bouton.setAttribute('role', 'button');
  bouton.setAttribute('aria-expanded', 'false');
  let ouvert: HTMLElement | undefined;
  const basculer = async (e: Event) => {
    if (e instanceof MouseEvent && (e.ctrlKey || e.metaKey || e.shiftKey)) return;
    e.preventDefault();
    if (bouton.getAttribute('aria-busy') === 'true') return;
    if (!ouvert) {
      const cle = bouton.dataset['comparerIci']!;
      const [theme, point] = cle.split('/') as [string, string];
      bouton.setAttribute('aria-busy', 'true');
      try {
        ouvert = panneau(cle, (await charger(theme))[point] ?? {});
      } catch {
        // Hors ligne ou fichier absent : le lien d'origine mène à la même information.
        location.href = bouton.href;
        return;
      } finally {
        bouton.removeAttribute('aria-busy');
      }
      const dd = creer('dd');
      dd.append(ouvert);
      bouton.closest('dd')!.after(dd);
      ouvert.hidden = true;
    }
    ouvert.hidden = !ouvert.hidden;
    bouton.setAttribute('aria-expanded', String(!ouvert.hidden));
    bouton.firstChild!.textContent = ouvert.hidden ? 'Comparer' : 'Fermer';
  };
  bouton.addEventListener('click', (e) => void basculer(e));
  bouton.addEventListener('keydown', (e) => {
    if (e.key === ' ') void basculer(e);
  });
}

/* Un thème dans l'adresse s'ouvre. Changer de candidat garde le thème ouvert : on lit le même sujet chez l'autre. */
let dernier = '';
const ouvrir = () => {
  const id = location.hash.slice(1);
  const d = id && programme.querySelector<HTMLDetailsElement>(`details[id="${CSS.escape(id)}"]`);
  if (!d) return;
  d.open = true;
  d.scrollIntoView({ behavior: 'instant' });
};
for (const d of programme.querySelectorAll('details')) d.addEventListener('toggle', () => (dernier = d.open ? d.id : dernier === d.id ? '' : dernier));
document.querySelector<HTMLSelectElement>('[data-autre-programme]')?.addEventListener('change', (e) => {
  location.href = lien(`programmes/${(e.target as HTMLSelectElement).value}${dernier ? `#${dernier}` : ''}`);
});
addEventListener('hashchange', ouvrir);
ouvrir();
// Au retour en arrière, le menu montre de nouveau la personne de la page.
addEventListener('pageshow', () => {
  const choix = document.querySelector<HTMLSelectElement>('[data-autre-programme]');
  if (choix) choix.value = moi;
});
