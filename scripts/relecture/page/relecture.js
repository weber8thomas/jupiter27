// Page de relecture. Elle affiche des textes préparés ailleurs et enregistre un choix par élément.
// Les choix vivent dans la base de la page : un document `decisions/<lot>` par lot.
const page = document.getElementById('page');
const etat = document.getElementById('etat');
const GROUPES = [
  ['propos', 'Propos vérifiés', 'Les textes les plus sensibles : un verdict sur une phrase.'],
  ['fiches', 'Fiches des candidats', 'Les affaires judiciaires viennent juste après la présentation.'],
  ['programmes', 'Programmes', 'Commence par les questions, puis une question à la fois.'],
];
const CHOIX = [['ok', 'C’est bon'], ['corriger', 'À corriger'], ['retirer', 'Retirer']];
/** Ces parties se valident une par une : une erreur y ferait du tort à quelqu'un. */
const UNE_PAR_UNE = new Set(['Affaires judiciaires', 'Propos vérifiés']);

/** @type {{id:string,groupe:string,sousGroupe?:string,paquet?:string,titre:string,portrait?:string,intro?:string,cles:string[],cartes?:object[]}[]} */
let lots = [];
const decisions = new Map(); // lot → { cle: { choix, le, note } }
const existe = new Set(); // lots qui ont déjà un document
const attente = new Map(); // lot → changements pas encore envoyés
const envol = new Map(); // lot → changements en cours d'envoi
let base = null;
let pret = false; // vrai quand la base a répondu : avant, un choix pourrait en écraser un autre
let relecteur = '';

const el = (balise, proprietes = {}, ...enfants) => {
  const e = document.createElement(balise);
  for (const [cle, v] of Object.entries(proprietes)) {
    if (v === undefined) continue;
    if (cle.startsWith('on')) e.addEventListener(cle.slice(2), v);
    else if (cle in e && cle !== 'list') e[cle] = v;
    else e.setAttribute(cle, v);
  }
  e.append(...enfants.filter((x) => x !== undefined && x !== null && x !== false));
  return e;
};
const aujourdhui = () => {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
};
const nombre = (n) => n.toLocaleString('fr-FR');
const visage = (id) => el('img', { src: `portraits/${id}.webp`, alt: '', width: 360, height: 390, style: 'height:auto', loading: 'lazy', onerror: (e) => e.target.remove() });

const choixDe = (lot, cle) => decisions.get(lot)?.[cle] ?? undefined;
const faits = (lot) => lot.cles.filter((c) => choixDe(lot.id, c)).length;

function dire(message, alerte = false) {
  etat.textContent = message;
  etat.classList.toggle('alerte', alerte);
}
function resumer() {
  if (!pret) return;
  if ([...attente.values(), ...envol.values()].some((p) => Object.keys(p).length)) return dire('Enregistrement…');
  const total = lots.reduce((n, l) => n + l.cles.length, 0);
  dire(`${nombre(lots.reduce((n, l) => n + faits(l), 0))} sur ${nombre(total)} relus, tout est enregistré`);
}

/** Un seul envoi à la fois par lot ; ce qui change pendant l'envoi part juste après. */
async function envoyer(lot) {
  if (envol.has(lot)) return;
  while (Object.keys(attente.get(lot) ?? {}).length) {
    const paquet = attente.get(lot);
    attente.delete(lot);
    envol.set(lot, paquet);
    try {
      const doc = base.doc(`decisions/${lot}`);
      if (existe.has(lot)) await doc.update(paquet);
      else await doc.set(paquet);
      existe.add(lot);
      envol.delete(lot);
    } catch {
      envol.delete(lot);
      attente.set(lot, { ...paquet, ...attente.get(lot) });
      dire('Un choix n’est pas enregistré. Nouvel essai dans quelques secondes.', true);
      setTimeout(() => envoyer(lot), 5000);
      return;
    }
  }
  resumer();
}
function choisir(lot, changements) {
  if (!pret) return;
  decisions.set(lot, { ...decisions.get(lot), ...changements });
  attente.set(lot, { ...attente.get(lot), ...changements });
  resumer();
  rafraichir();
  void envoyer(lot);
}

/** Met à jour ce qui est affiché sans rien reconstruire : un texte en cours de frappe reste en place. */
function rafraichir() {
  for (const carte of page.querySelectorAll('[data-cle]')) {
    const d = choixDe(carte.dataset.lot, carte.dataset.cle);
    carte.classList.toggle('decidee', Boolean(d));
    for (const b of carte.querySelectorAll('[data-choix]')) {
      b.disabled = !pret;
      b.setAttribute('aria-pressed', String(d?.choix === b.dataset.choix));
    }
    const note = carte.querySelector('.zone-note');
    note.hidden = d?.choix !== 'corriger';
    const champ = note.querySelector('textarea');
    if (document.activeElement !== champ) champ.value = d?.note ?? '';
  }
  for (const b of page.querySelectorAll('[data-ensemble]')) {
    const reste = b.dataset.ensemble.split(' ').filter((c) => !choixDe(b.dataset.lot, c));
    b.disabled = !pret || !reste.length;
    b.textContent = !reste.length ? 'Tout est relu ici' : reste.length === 1 ? b.dataset.un : b.dataset.texte.replace('%', reste.length);
  }
  for (const a of page.querySelectorAll('[data-compte]')) {
    const lot = lots.find((l) => l.id === a.dataset.compte);
    const n = faits(lot);
    a.querySelector('.compte').textContent = `${n} / ${lot.cles.length}`;
    a.classList.toggle('fini', n === lot.cles.length);
  }
  const jauge = page.querySelector('.jauge i');
  if (jauge) jauge.style.width = `${(100 * lots.reduce((n, l) => n + faits(l), 0)) / Math.max(1, lots.reduce((n, l) => n + l.cles.length, 0))}%`;
  const reprendre = page.querySelector('#reprendre');
  if (reprendre) {
    const suite = lots.find((l) => faits(l) < l.cles.length);
    reprendre.hidden = !suite;
    if (suite) {
      reprendre.href = `#lot-${suite.id}`;
      reprendre.textContent = `${lots.some((l) => faits(l)) ? 'Reprendre' : 'Commencer'} : ${suite.sousGroupe ? `${suite.sousGroupe}, ` : ''}${suite.titre}`;
    }
  }
  const reprises = page.querySelector('#reprises');
  if (reprises) {
    const n = lots.reduce((s, l) => s + l.cles.filter((c) => choixDe(l.id, c)?.choix === 'corriger').length, 0);
    reprises.textContent = n ? `Tu as demandé ${n} correction${n > 1 ? 's' : ''}.` : '';
  }
}

function accueil() {
  const ligne = (l) => el('li', {}, el('a', { href: `#lot-${l.id}`, 'data-compte': l.id }, l.portrait && visage(l.portrait), el('span', {}, l.titre), el('span', { className: 'compte' })));
  let minuterie;
  const nom = el('input', {
    id: 'nom',
    value: relecteur,
    autocomplete: 'off',
    oninput: (e) => {
      relecteur = e.target.value;
      clearTimeout(minuterie);
      minuterie = setTimeout(() => base?.doc('decisions/relecteur').set({ nom: relecteur.trim() }).catch(() => dire('Le nom n’est pas enregistré. Réessaie.', true)), 700);
    },
  });
  page.replaceChildren(
    el('h1', {}, 'Rien ne sort sans ton accord'),
    el('p', { className: 'intro' }, 'Lis le texte, ouvre la source en cas de doute, puis choisis. Seuls les textes marqués « C’est bon » iront sur le site et dans le dépôt public.'),
    el('div', { className: 'jauge', 'aria-hidden': 'true' }, el('i')),
    el('p', { className: 'aide' }, 'Quand tu as fini une partie, dis-le à Claude dans la conversation. ', el('span', { id: 'reprises' })),
    el('a', { id: 'reprendre', className: 'suivant', hidden: true }),
    ...GROUPES.flatMap(([id, titre, aide]) => {
      const siens = lots.filter((l) => l.groupe === id);
      if (!siens.length) return [];
      const seuls = siens.filter((l) => !l.sousGroupe);
      const themes = [...new Set(siens.map((l) => l.sousGroupe).filter(Boolean))];
      return [
        el('h2', {}, titre),
        el('p', { className: 'aide' }, aide),
        el('ul', { className: 'lots' }, ...seuls.map(ligne)),
        themes.length > 0 && el('div', { className: 'colonnes', style: 'margin-top:1.8rem' }, ...themes.map((t) => el('section', {}, el('h3', {}, t), el('ul', { className: 'lots' }, ...siens.filter((l) => l.sousGroupe === t).map(ligne))))),
      ].filter(Boolean);
    }),
    el('h2', {}, 'Ta signature'),
    el('div', { className: 'champ' }, el('label', { htmlFor: 'nom' }, 'Nom affiché comme relecteur'), nom, el('p', { className: 'aide' }, 'Il sera public. Un prénom, des initiales ou un pseudonyme suffisent. Sans nom, le site écrira «\u00a0l’éditeur du site\u00a0».')),
  );
}

function carte(lot, c) {
  let minuterie;
  const actuel = () => choixDe(lot.id, c.cle);
  const noter = (valeur) => actuel()?.choix === 'corriger' && choisir(lot.id, { [c.cle]: { choix: 'corriger', le: aujourdhui(), note: valeur } });
  const champ = el('textarea', {
    id: `note-${c.cle}`,
    placeholder: 'Ce qui ne va pas, ou le texte que tu veux à la place',
    oninput: (e) => {
      clearTimeout(minuterie);
      minuterie = setTimeout(() => noter(e.target.value), 700);
    },
    onblur: (e) => {
      clearTimeout(minuterie);
      if (e.target.value !== (actuel()?.note ?? '')) noter(e.target.value);
    },
  });
  return el(
    'article',
    { className: 'carte', 'data-cle': c.cle, 'data-lot': lot.id },
    el('div', { className: 'sur' }, c.portrait && visage(c.portrait), el('div', {}, el('h3', {}, c.titre), c.etiquette && el('span', { className: 'etiquette' }, c.etiquette))),
    ...c.lignes.map((l) => el(l.genre === 'citation' ? 'blockquote' : 'p', { className: l.genre, style: l.genre === 'citation' ? 'margin:0' : undefined }, l.texte)),
    c.liens.length > 0 && el('ul', { className: 'liens' }, ...c.liens.filter((l) => l.url.startsWith('https://')).map((l) => el('li', {}, el('a', { href: l.url, target: '_blank', rel: 'noopener' }, l.texte)))),
    el(
      'div',
      { className: 'choix', role: 'group', 'aria-label': `Ton choix pour ${c.titre}` },
      ...CHOIX.map(([id, nom]) =>
        el(
          'button',
          {
            type: 'button',
            'data-choix': id,
            onclick: () => {
              const d = actuel();
              choisir(lot.id, { [c.cle]: d?.choix === id ? null : { choix: id, le: aujourdhui(), ...(id === 'corriger' && { note: '' }) } });
              if (id === 'corriger' && d?.choix !== id) champ.focus();
            },
          },
          nom,
        ),
      ),
    ),
    el('div', { className: 'zone-note champ', style: 'margin:0;max-width:none', hidden: true }, el('label', { htmlFor: `note-${c.cle}` }, 'Ta correction'), champ),
  );
}

const ensemble = (lot, cles, texte, un) =>
  el(
    'button',
    {
      type: 'button',
      className: 'ensemble',
      'data-lot': lot.id,
      'data-ensemble': cles.join(' '),
      'data-texte': texte,
      'data-un': un,
      onclick: () => choisir(lot.id, Object.fromEntries(cles.filter((c) => !choixDe(lot.id, c)).map((c) => [c, { choix: 'ok', le: aujourdhui() }]))),
    },
    '',
  );

async function ouvrir(lot) {
  if (!lot.cartes) {
    page.replaceChildren(el('p', {}, 'Chargement…'));
    try {
      const r = await fetch(`donnees/lots/${lot.paquet}.json`);
      if (!r.ok) throw new Error(String(r.status));
      const paquet = await r.json();
      for (const l of lots) if (l.paquet === lot.paquet) l.cartes = paquet[l.id];
    } catch {
      return page.replaceChildren(el('p', {}, 'Cette partie ne se charge pas. Vérifie la connexion, puis ouvre-la de nouveau.'), el('a', { href: '#accueil', className: 'suivant' }, 'Retour'));
    }
    if (location.hash !== `#lot-${lot.id}`) return;
  }
  const pleines = lot.cartes.filter((c) => !c.vide);
  const vides = lot.cartes.filter((c) => c.vide);
  const parties = [...new Set(pleines.map((c) => c.partie ?? ''))];
  const rang = lots.indexOf(lot);
  const suite = [...lots.slice(rang + 1), ...lots.slice(0, rang)].find((l) => faits(l) < l.cles.length);
  page.replaceChildren(
    ...[
      el('a', { href: '#accueil' }, 'Toutes les parties'),
      el('div', { className: 'tete' }, lot.portrait && visage(lot.portrait), el('div', {}, lot.sousGroupe && el('p', { className: 'aide' }, lot.sousGroupe), el('h1', { tabIndex: -1 }, lot.titre))),
      lot.intro && el('p', { className: 'intro' }, lot.intro),
      ...parties.flatMap((p) => {
        const siennes = pleines.filter((c) => (c.partie ?? '') === p);
        return [p && el('h2', {}, p), ...siennes.map((c) => carte(lot, c)), siennes.length > 1 && !UNE_PAR_UNE.has(p) && ensemble(lot, siennes.map((c) => c.cle), 'J’ai tout lu : valider les % qui restent', 'J’ai tout lu : valider le dernier')];
      }),
      vides.length > 0 && el('h2', {}, 'Rien trouvé'),
      vides.length > 0 && el('p', {}, `${vides.map((c) => c.titre).join(', ')}. Le site écrira « Rien trouvé à ce stade ». Si tu connais une réponse, dis-le à Claude avant de valider.`),
      vides.length > 0 && ensemble(lot, vides.map((c) => c.cle), 'Valider les % cases vides', 'Valider cette case vide'),
      suite && el('a', { href: `#lot-${suite.id}`, className: 'suivant' }, `Suite : ${suite.sousGroupe ? `${suite.sousGroupe}, ` : ''}${suite.titre}`),
    ].filter(Boolean),
  );
  rafraichir();
}

function aller() {
  const lot = lots.find((l) => `#lot-${l.id}` === location.hash);
  scrollTo(0, 0);
  if (lot) void ouvrir(lot);
  else {
    accueil();
    rafraichir();
  }
}

/** Les propos ajoutés chaque jour arrivent par la base. Ceux déjà intégrés à la page n'y sont pas repris. */
function ajouter(docs) {
  const connus = new Set(lots.map((l) => l.id));
  const nouveaux = docs.map((d) => ({ ...d.data(), id: d.id })).filter((l) => !connus.has(l.id) && Array.isArray(l.cartes) && Array.isArray(l.cles));
  if (!nouveaux.length) return;
  lots = [...nouveaux.sort((a, b) => b.id.localeCompare(a.id)), ...lots];
  if (!location.hash.startsWith('#lot-') || nouveaux.some((l) => `#lot-${l.id}` === location.hash)) aller();
}

async function connecter() {
  base = (await globalThis.claude?.use?.('db')) ?? null;
  if (!base) return dire('Lecture seule : les choix ne peuvent pas être enregistrés ici.', true);
  const minuterie = setTimeout(() => dire('Tes choix ne se chargent pas encore. La page réessaie toute seule.', true), 10000);
  const perdu = () => {
    clearTimeout(minuterie);
    pret = false;
    dire('La connexion est perdue. Recharge la page pour continuer.', true);
    rafraichir();
  };
  base.collection('lots').onSnapshot((s) => ajouter(s.docs), () => {});
  base.collection('decisions').onSnapshot((s) => {
    for (const d of s.docs) {
      if (d.id === 'relecteur') {
        relecteur = d.data()?.nom ?? '';
        const champ = document.getElementById('nom');
        if (champ && document.activeElement !== champ) champ.value = relecteur;
        continue;
      }
      if (!s.metadata.fromCache) existe.add(d.id);
      decisions.set(d.id, { ...d.data(), ...envol.get(d.id), ...attente.get(d.id) });
    }
    if (!s.metadata.fromCache) {
      clearTimeout(minuterie);
      pret = true;
    }
    resumer();
    rafraichir();
  }, perdu);
}

addEventListener('hashchange', aller);
addEventListener('beforeunload', (e) => {
  if (attente.size || envol.size) e.preventDefault();
});
try {
  lots = await (await fetch('donnees/index.json')).json();
  aller();
  void connecter();
} catch {
  dire('La page ne se charge pas. Vérifie la connexion, puis recharge.', true);
}
