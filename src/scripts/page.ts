import { faceAFace, rang } from '../lib/accueil';
import { compteARebours } from '../lib/calendrier';
import { simple } from '../lib/recherche';
import { annoncer } from './annonce';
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
  // Sur téléphone, la barre laisse la place au menu : l'onglet Comparer porte alors le compte et la sélection.
  for (const a of document.querySelectorAll<HTMLAnchorElement>('[data-comparer]')) a.href = lien(ids.length ? `comparer#${['choix', ...ids].join('--')}` : 'comparer');
  const badge = document.querySelector<HTMLElement>('[data-badge]')!;
  badge.hidden = ids.length === 0;
  badge.textContent = String(ids.length);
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
      if (ici) {
        l.setAttribute('aria-current', 'true');
        onglets.scrollTo({ left: l.offsetLeft - onglets.clientWidth / 2 + l.clientWidth / 2 });
      } else l.removeAttribute('aria-current');
      document.getElementById(l.hash.slice(1))!.hidden = !ici;
    }
  };
  onglets.addEventListener('click', (e) => {
    const l = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!l) return;
    e.preventDefault();
    history.replaceState(null, '', l.hash);
    montrer();
    // Le ruban collé en haut : on remonte au début de la rubrique choisie.
    const debut = onglets.parentElement!.getBoundingClientRect().top;
    if (debut < 0) scrollBy({ top: debut, behavior: 'instant' });
  });
  addEventListener('hashchange', montrer);
  montrer();
}

/* Au retour en arrière, le navigateur remet les menus sur leur ancien choix sans le dire : l'événement `pageshow` remet le reste d'accord. */

/* Accueil : le site n'est pas reconstruit tous les jours, mais ce qui dépend de la date doit rester juste. */
const jour = rang(new Date());
const rebours = document.querySelector<HTMLElement>('[data-rebours]');
if (rebours) {
  const texte = compteARebours(new Date());
  if (texte) rebours.textContent = texte;
  else rebours.remove();
}

/* Accueil : une question à la fois, et la réponse de la personne touchée. */
const zone = document.querySelector<HTMLElement>('[data-questions]');
if (zone) {
  const cartes = [...zone.querySelectorAll<HTMLElement>('[data-question]')];
  const choix = zone.querySelector<HTMLSelectElement>('[data-choisir]')!;
  const montrer = (id: string) => {
    for (const c of cartes) c.hidden = c.dataset['question'] !== id;
    choix.value = id;
  };
  if (zone.dataset['jour'] !== String(jour)) montrer(cartes[jour % cartes.length]!.dataset['question']!);
  choix.addEventListener('change', () => montrer(choix.value));
  addEventListener('pageshow', () => montrer(choix.value));
  zone.querySelector('[data-suivante]')!.addEventListener('click', () => {
    const i = cartes.findIndex((c) => !c.hidden);
    montrer(cartes[(i + 1) % cartes.length]!.dataset['question']!);
  });
  zone.addEventListener('click', (e) => {
    const visage = (e.target as Element).closest<HTMLElement>('[data-visage]');
    if (!visage) return;
    const carte = visage.closest<HTMLElement>('[data-question]')!;
    const ouvrir = visage.getAttribute('aria-expanded') !== 'true';
    for (const v of carte.querySelectorAll('[data-visage]')) v.setAttribute('aria-expanded', String(ouvrir && v === visage));
    for (const b of carte.querySelectorAll<HTMLElement>('[data-bulle]')) b.hidden = true;
    if (!ouvrir) return;
    const bulle = document.getElementById(visage.getAttribute('aria-controls')!)!;
    // Sur téléphone, la bulle sort juste sous le visage. Plus large, elle prend toute la ligne du bas.
    const large = matchMedia('(width >= 48rem)').matches;
    (large ? carte.querySelector('[data-bulles]')! : visage.closest('[data-groupe-reponse]')!).append(bulle);
    bulle.hidden = false;
    const [v, b] = [visage.getBoundingClientRect(), bulle.getBoundingClientRect()];
    bulle.style.setProperty('--x', `${v.left + v.width / 2 - b.left}px`);
    bulle.classList.toggle('sans-pointe', b.top - v.bottom > 120);
    bulle.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  });
}

/* Accueil : le face-à-face. Une même personne ne peut pas être des deux côtés. */
const duel = document.querySelector<HTMLElement>('[data-duel]');
if (duel) {
  const cotes = [...duel.querySelectorAll<HTMLSelectElement>('select')];
  const duJour = faceAFace([...cotes[0]!.options].map((o) => o.value), jour);
  if (duJour && duel.dataset['jour'] !== String(jour)) cotes.forEach((s, i) => (s.value = duJour[i]!));
  const accorder = () => {
    cotes.forEach((s, i) => {
      for (const o of s.options) o.disabled = o.value === cotes[1 - i]!.value;
      for (const v of s.closest('[data-cote]')!.querySelectorAll<HTMLElement>('[data-portrait]')) v.hidden = v.dataset['portrait'] !== s.value;
    });
    duel.querySelector<HTMLAnchorElement>('[data-aller]')!.href = lien(`comparer#${['choix', ...cotes.map((s) => s.value)].join('--')}`);
  };
  for (const s of cotes) s.addEventListener('change', accorder);
  addEventListener('pageshow', accorder);
  accorder();
}

/* Partager : le menu du téléphone s'il existe, sinon le lien est copié. La préversion privée n'a pas d'adresse à donner. */
if (document.documentElement.dataset['video'] !== 'lien')
  for (const bouton of document.querySelectorAll<HTMLButtonElement>('[data-partager]')) {
    bouton.hidden = false;
    bouton.addEventListener('click', async () => {
      try {
        if (navigator.share) return await navigator.share({ title: document.title, url: location.href });
        await navigator.clipboard.writeText(location.href);
        annoncer('Lien copié.');
      } catch (e) {
        // Fermer le menu sans choisir n'est pas une erreur.
        if ((e as Error).name !== 'AbortError') annoncer('Copiez l’adresse de la page pour la partager.');
      }
    });
  }

/* Recherche : la question reste dans l'ancre, donc dans le navigateur. */
for (const f of document.querySelectorAll<HTMLFormElement>('[data-recherche]'))
  f.addEventListener('submit', (e) => {
    e.preventDefault();
    const champ = f.querySelector('input')!;
    const question = champ.value.trim();
    if (question) location.href = lien(`recherche#q=${encodeURIComponent(question)}`);
    champ.blur();
  });

/* Listes filtrables : recherche dans le texte, et choix par attribut. */
/** Les mots cherchés, sans pluriel ni petits mots : « les impôts » trouve « impôt ». */
const mots = (t: string) => simple(t).split(/[^a-z0-9]+/).filter((m) => m && !/^(?:de|du|des|le|la|les|et|d|l|a|au|aux|sur|en)$/.test(m)).map((m) => (m.length > 3 ? m.replace(/[sx]$/, '') : m));
for (const liste of document.querySelectorAll<HTMLElement>('[data-filtrable]')) {
  const champs = [...liste.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-filtre]')];
  const lignes = [...liste.querySelectorAll<HTMLElement>('[data-ligne]')].map((el) => ({
    el,
    texte: simple(el.textContent ?? ''),
    groupe: simple(el.closest<HTMLElement>('[data-mots]')?.dataset['mots'] ?? ''),
  }));
  const vide = liste.querySelector<HTMLElement>('[data-vide]');
  /** Longue liste : un pas à la fois, dans l'ordre de la page. */
  const suite = liste.querySelector<HTMLButtonElement>('[data-suite]');
  const compte = liste.querySelector<HTMLElement>('[data-compte]');
  const pas = Number(suite?.dataset['suite'] ?? Infinity);
  const combien = (n: number) => `${n} ${suite?.dataset['nom'] ?? 'phrase'}${n > 1 ? 's' : ''}`;
  let limite = pas;
  const filtrer = () => {
    const cherches = champs.filter((c) => c.dataset['filtre'] === 'texte').flatMap((c) => mots(c.value));
    const choix = champs.filter((c) => c.dataset['filtre'] !== 'texte' && c.value);
    const dans = (texte: string) => cherches.every((mot) => texte.includes(mot));
    const permis = lignes.filter(({ el }) => choix.every((c) => el.dataset[c.dataset['filtre']!] === c.value));
    // Les mots sont dans la ligne, ou dans le nom du thème. À défaut seulement, à cheval sur les deux.
    const nets = permis.filter((l) => dans(l.texte) || dans(l.groupe));
    const vus = new Set((nets.length ? nets : permis.filter((l) => dans(`${l.texte} ${l.groupe}`))).map((l) => l.el));
    liste.querySelector('[data-replis]')?.toggleAttribute('data-cherche', cherches.length > 0);
    const montres = new Set([...vus].slice(0, limite));
    for (const { el } of lignes) el.hidden = !montres.has(el);
    if (suite) {
      const reste = vus.size - montres.size;
      suite.hidden = reste <= 0;
      suite.textContent = `Voir ${combien(Math.min(pas, reste))} de plus`;
    }
    if (compte) compte.textContent = combien(vus.size);
    for (const g of liste.querySelectorAll<HTMLElement>('[data-groupe]')) g.hidden = !g.querySelector('[data-ligne]:not([hidden])');
    if (vide) vide.hidden = vus.size > 0;
  };
  for (const c of champs)
    c.addEventListener('input', () => {
      limite = pas;
      filtrer();
    });
  suite?.addEventListener('click', () => {
    const avant = limite;
    limite += pas;
    filtrer();
    // Le clavier et le lecteur d'écran reprennent à la première phrase ajoutée.
    lignes.filter(({ el }) => !el.hidden)[avant]?.el.querySelector('a')?.focus({ preventScroll: true });
  });
  addEventListener('pageshow', filtrer);
  filtrer();
}

/* Page d'un thème : la barre dit quelle question est à l'écran. */
const suivi = document.querySelector<HTMLElement>('[data-suivi]');
if (suivi) {
  const vers = new Map([...suivi.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')].map((l) => [l.hash.slice(1), l]));
  const vue = new IntersectionObserver(
    (entrees) => {
      const ici = entrees.find((e) => e.isIntersecting);
      if (!ici) return;
      for (const [id, l] of vers) {
        if (id !== ici.target.id) l.removeAttribute('aria-current');
        else {
          l.setAttribute('aria-current', 'location');
          suivi.scrollTo({ left: l.offsetLeft - suivi.clientWidth / 2 + l.clientWidth / 2 });
        }
      }
    },
    { rootMargin: '-25% 0px -74% 0px' },
  );
  for (const id of vers.keys()) vue.observe(document.getElementById(id)!);
}
