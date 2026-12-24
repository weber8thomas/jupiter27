import { basculer, ecrireCarnet, lien, lireCarnet, suivreCarnet } from './carnet';

const NOMS: Record<string, string> = {};
for (const b of document.querySelectorAll<HTMLElement>('[data-carnet]')) NOMS[b.dataset['carnet']!] = b.dataset['nom']!;

const barre = document.getElementById('barre-carnet')!;
/** La page Comparer a ses propres commandes : la barre y ferait double emploi. */
const utile = !document.querySelector('[data-sans-barre]');

function afficher() {
  const ids = lireCarnet();
  for (const b of document.querySelectorAll<HTMLElement>('[data-carnet]')) b.setAttribute('aria-pressed', String(ids.includes(b.dataset['carnet']!)));
  barre.hidden = !utile || ids.length === 0;
  barre.querySelector('[data-noms]')!.textContent = ids.length < 2 ? `${ids.length} candidat, ajoutez-en un autre pour comparer` : `${ids.length} candidats`;
  barre.querySelector<HTMLAnchorElement>('[data-comparer]')!.href = lien(`comparer#${['choix', ...ids].join('--')}`);
}

document.addEventListener('click', (e) => {
  const cible = e.target as Element;
  const bouton = cible.closest<HTMLElement>('[data-carnet]');
  if (bouton) ecrireCarnet(basculer(lireCarnet(), bouton.dataset['carnet']!));
  if (cible.closest('[data-vider]')) ecrireCarnet([]);
});
suivreCarnet(afficher);
afficher();

/* Vidéo : rien ne part vers YouTube avant le clic. Sans script, le lien ouvre simplement la page de la vidéo. */
document.addEventListener('click', (e) => {
  const facade = (e.target as Element).closest<HTMLAnchorElement>('a[data-video]');
  if (!facade || document.documentElement.dataset['video'] === 'lien') return;
  e.preventDefault();
  const cadre = document.createElement('iframe');
  cadre.src = `https://www.youtube-nocookie.com/embed/${facade.dataset['video']}?autoplay=1&start=${facade.dataset['debut'] ?? 0}`;
  cadre.title = facade.dataset['titre'] ?? 'Vidéo';
  cadre.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  cadre.className = 'aspect-video w-full border-0';
  facade.replaceWith(cadre);
  cadre.focus();
});

/* Onglets d'une fiche : sans script, toutes les rubriques restent visibles à la suite. */
const onglets = document.querySelector<HTMLElement>('[data-onglets]');
if (onglets) {
  const liens = [...onglets.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')];
  const montrer = () => {
    const voulu = location.hash.slice(1);
    const actif = liens.some((l) => l.hash === `#${voulu}`) ? voulu : liens[0]!.hash.slice(1);
    for (const l of liens) {
      const ici = l.hash === `#${actif}`;
      if (ici) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
      document.getElementById(l.hash.slice(1))!.hidden = !ici;
    }
  };
  onglets.addEventListener('click', (e) => {
    const l = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!l) return;
    e.preventDefault();
    history.replaceState(null, '', l.hash);
    montrer();
  });
  addEventListener('hashchange', montrer);
  montrer();
}

/* Un désaccord à la fois sur l'accueil. */
const faces = [...document.querySelectorAll<HTMLElement>('[data-face]')];
document.querySelector('[data-suivant]')?.addEventListener('click', () => {
  const i = faces.findIndex((f) => !f.hidden);
  faces.forEach((f, k) => (f.hidden = k !== (i + 1) % faces.length));
});

/* Listes filtrables : recherche dans le texte, et choix par attribut. */
const simple = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
for (const zone of document.querySelectorAll<HTMLElement>('[data-filtrable]')) {
  const champs = [...zone.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-filtre]')];
  const lignes = [...zone.querySelectorAll<HTMLElement>('[data-ligne]')].map((el) => ({ el, texte: simple(el.textContent ?? '') }));
  const vide = zone.querySelector<HTMLElement>('[data-vide]');
  const filtrer = () => {
    let vus = 0;
    for (const { el, texte } of lignes) {
      const garde = champs.every((c) => !c.value || (c.dataset['filtre'] === 'texte' ? simple(c.value).trim().split(/\s+/).every((mot) => texte.includes(mot)) : el.dataset[c.dataset['filtre']!] === c.value));
      el.hidden = !garde;
      if (garde) vus++;
    }
    for (const g of zone.querySelectorAll<HTMLElement>('[data-groupe]')) g.hidden = !g.querySelector('[data-ligne]:not([hidden])');
    if (vide) vide.hidden = vus > 0;
  };
  for (const c of champs) c.addEventListener('input', filtrer);
  filtrer();
}
