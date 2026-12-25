import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const PAGES = ['/', '/candidats', '/candidats/exemple', '/comparer', '/themes', '/themes/theme-1', '/verifications', '/verifications/2027-01-05/propos-1', '/verifications/2027-01-05/propos-3', '/verifications/bilan', '/recherche', '/programmes', '/programmes/modele', '/programmes/modele#theme-1', '/recherche#q=arbres', '/interviews/2027-01-04-radio-modele', '/interviews', '/methode', '/corrections', '/credits', '/mentions-legales', '/404'];

const externes = (page: Page) => {
  const vues: string[] = [];
  page.on('request', (r) => {
    if (!new URL(r.url()).host.startsWith('localhost') && r.url().startsWith('http')) vues.push(r.url());
  });
  return vues;
};

for (const chemin of PAGES)
  test(`page ${chemin} : accessible, sans débordement ni requête externe`, async ({ page }) => {
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(String(e)));
    page.on('response', (r) => r.status() >= 400 && erreurs.push(`${r.status()} ${r.url()}`));
    const vues = externes(page);
    await page.goto(chemin);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByText('Préversion privée')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${v.id} : ${v.nodes[0]?.target}`)).toEqual([]);
    expect(erreurs).toEqual([]);
    expect(vues).toEqual([]);
  });

test('le menu de l’accueil mène à chaque rubrique', async ({ page }) => {
  for (const [nom, titre] of [['Candidats', 'Les candidats'], ['Comparer', 'Comparer'], ['Thèmes', 'Les 15 thèmes'], ['Vrai ou faux', 'Vrai ou faux ?'], ['Interviews', 'Les interviews']] as const) {
    await page.goto('/');
    await page.getByRole('navigation', { name: 'Rubriques' }).getByRole('link', { name: nom }).click();
    await expect(page.getByRole('heading', { level: 1, name: titre })).toBeVisible();
  }
});

test('sur téléphone, le menu reste au pouce et compte la sélection', async ({ page }, { project }) => {
  test.skip(project.name !== 'mobile');
  await page.goto('/candidats/exemple');
  const menu = page.getByRole('navigation', { name: 'Rubriques', exact: true });
  await page.evaluate(() => scrollTo(0, 600));
  const { y, height } = (await menu.boundingBox())!;
  expect(Math.round(y + height)).toBe(await page.evaluate(() => innerHeight));
  for (const lien of await menu.getByRole('link').all()) {
    const cadre = (await lien.boundingBox())!;
    expect(Math.min(cadre.width, cadre.height)).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole('button', { name: 'Ajouter à ma sélection' }).click();
  await expect(page.locator('#barre-carnet')).toBeHidden();
  await expect(menu.locator('[data-badge]')).toHaveText('1');
  await menu.getByRole('link', { name: /Comparer/ }).click();
  await expect(page).toHaveURL(/#choix--exemple$/);
});

test('accueil : changer de question, lire une réponse, préparer un face-à-face', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('[data-question]:visible')).toHaveCount(1);
  await page.getByLabel('Choisir un thème').selectOption('theme-2');
  const question = page.locator('[data-question="theme-2"]');
  await expect(question).toBeVisible();
  const visage = question.getByRole('button', { name: 'Exemple' });
  await visage.click();
  await expect(visage).toHaveAttribute('aria-expanded', 'true');
  await expect(question.locator('[data-bulle]:visible')).toHaveCount(1);
  await expect(question.locator('[data-bulle]:visible').getByRole('link').last()).toBeInViewport();
  await question.getByRole('button', { name: 'Témoin' }).click();
  await expect(question.locator('[data-bulle]:visible')).toHaveCount(1);
  await page.getByRole('button', { name: 'Thème suivant' }).click();
  await expect(page.locator('[data-question="theme-3"]')).toBeVisible();

  await page.getByLabel('Premier candidat').selectOption('exemple');
  await expect(page.getByLabel('Second candidat').locator('option[value="exemple"]')).toHaveAttribute('disabled');
  await page.getByRole('link', { name: 'Comparer leurs programmes' }).click();
  await expect(page).toHaveURL(/\/comparer#choix--exemple--/);
});

test('une carte d’interview est un seul grand lien', async ({ page }) => {
  await page.goto('/interviews');
  const cartes = page.locator('[data-ligne]:visible');
  for (const carte of await cartes.all()) await expect(carte.getByRole('link').first()).toHaveAttribute('href', /^(https:\/\/|\/interviews\/)/);
});

test('comparer trois candidats, filtrer, partager, revenir', async ({ page }) => {
  await page.goto('/candidats/exemple');
  await page.getByRole('button', { name: 'Ajouter à ma sélection' }).click();
  await page.goto('/candidats/temoin');
  await page.getByRole('button', { name: 'Ajouter à ma sélection' }).click();
  await page.locator('a[data-comparer]:visible').last().click();

  await expect(page).toHaveURL(/#choix--exemple--temoin$/);
  await page.getByRole('button', { name: 'Modèle' }).click();
  const theme = page.getByRole('button', { name: 'Thème 6', exact: true });
  if (await theme.isVisible()) await theme.click();
  else await page.getByRole('combobox', { name: 'Thème' }).selectOption({ label: 'Thème 6' });

  await expect(page.getByRole('heading', { name: 'Thème 6' })).toBeVisible();
  await expect(page.getByText('Réponse de Exemple au point 1.')).toBeVisible();
  await expect(page).toHaveURL(/#theme-6--exemple--temoin--modele$/);
  await page.getByLabel('Seulement les réponses différentes').check();
  await expect(page.locator('.cadre').getByText('Réponses proches')).toHaveCount(0);

  const adresse = page.url();
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.goto(adresse);
  await expect(page.getByText('Réponse de Modèle au point 1.')).toBeVisible();
});

test('un geste fait pendant le chargement n’est pas perdu', async ({ page }) => {
  await page.route(/\.js$/, async (r) => {
    await new Promise((fin) => setTimeout(fin, 600));
    await r.continue();
  });
  await page.goto('/comparer', { waitUntil: 'commit' });
  await page.getByRole('button', { name: 'Exemple' }).click();
  await page.getByRole('button', { name: 'Témoin' }).click();
  await expect(page).toHaveURL(/--exemple--temoin$/);
});

test('l’accueil suit la date du jour, même si le site n’a pas été reconstruit', async ({ page }) => {
  const lire = async (date: string) => {
    await page.clock.setFixedTime(new Date(date));
    await page.goto('/');
    return { theme: await page.getByLabel('Choisir un thème').inputValue(), duel: await page.getByLabel('Premier candidat').inputValue() };
  };
  const veille = await lire('2027-04-10T10:00:00Z');
  await expect(page.getByText('Premier tour demain')).toBeVisible();
  await expect(page.locator('[data-question]:not([hidden])')).toHaveCount(1);
  const jourMeme = await lire('2027-04-11T10:00:00Z');
  await expect(page.getByText('Premier tour aujourd’hui')).toBeVisible();
  expect(jourMeme).not.toEqual(veille);
  await lire('2027-05-10T10:00:00Z');
  await expect(page.locator('[data-rebours]')).toHaveCount(0);
});

test('une adresse inconnue mène à une page utile', async ({ page }) => {
  const reponse = await page.goto('/candidats/personne');
  expect(reponse?.status()).toBe(404);
  await page.getByRole('link', { name: 'Revenir à l’accueil' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('le titre d’une question n’est pas caché par la barre du thème', async ({ page }) => {
  await page.goto('/themes/theme-2');
  const barre = page.getByRole('navigation', { name: 'Questions du thème' });
  await barre.getByRole('link').nth(3).click();
  const titre = page.locator('#point-4').getByRole('heading').first();
  await expect(titre).toBeInViewport({ ratio: 1 });
  await expect.poll(() => titre.evaluate((h) => {
    const { left, top, height } = h.getBoundingClientRect();
    return h.contains(document.elementFromPoint(left + 5, top + height / 2));
  })).toBe(true);
});

test('tout le monde sur un point', async ({ page }) => {
  await page.goto('/themes/theme-2#point-3');
  await page.getByRole('link', { name: 'Vue d’ensemble' }).nth(2).click();
  await expect(page).toHaveURL(/#theme-2--point--point-3$/);
  await expect(page.getByText('Faut-il changer le point 3')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Rien trouvé à ce stade' })).toBeVisible();
  await expect(page.locator('.cadre li')).toHaveCount(12);
});

test('les onglets de la fiche suivent l’adresse', async ({ page }) => {
  await page.goto('/candidats/exemple#justice');
  await expect(page.getByRole('heading', { name: 'Affaires judiciaires' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Programme' })).toBeHidden();
  await page.getByRole('link', { name: 'Votes clés' }).click();
  await expect(page.getByText('Loi inventée')).toBeVisible();
  await expect(page).toHaveURL(/#votes$/);
});

test('aucune requête vers YouTube avant le clic', async ({ page }) => {
  const vues = externes(page);
  await page.route(/youtube/, (r) => r.fulfill({ body: '' }));
  await page.goto('/verifications/2027-01-05/propos-1');
  await page.waitForLoadState('networkidle');
  expect(vues).toEqual([]);
  await page.getByRole('link', { name: 'Lire la vidéo à 12 min 40' }).click();
  await expect(page.locator('iframe')).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/AAAAAAAAAA0\?autoplay=1&start=760/);
});

test('chercher une question et filtrer les vérifications', async ({ page }) => {
  await page.goto('/themes');
  await page.getByLabel('Chercher une question').fill('point 4');
  await expect(page.locator('[data-ligne]:visible')).toHaveCount(15);
  await page.getByLabel('Chercher une question').fill('introuvable');
  await expect(page.getByText('Aucune question ne contient ces mots.')).toBeVisible();
  await page.getByLabel('Chercher une question').fill('les points');
  await expect(page.locator('[data-ligne]:visible')).not.toHaveCount(0);
  await page.goto('/verifications');
  await page.getByLabel('Verdict').selectOption('faux');
  await expect(page.locator('[data-ligne]:visible')).toHaveCount(1);
});

test('une longue liste s’affiche par vingt', async ({ page }) => {
  await page.goto('/verifications');
  const lignes = page.locator('[data-ligne]:visible');
  await expect(lignes).toHaveCount(20);
  await expect(page.getByRole('heading', { name: '31 phrases' })).toBeVisible();
  await page.getByRole('button', { name: 'Voir 11 phrases de plus' }).click();
  await expect(lignes).toHaveCount(31);
  await expect(lignes.nth(20).getByRole('link')).toBeFocused();
  await page.getByLabel('Verdict').selectOption('trompeur');
  await expect(page.getByRole('heading', { name: '1 phrase', exact: true })).toBeVisible();
  await page.goto('/candidats/esquisse#verifications');
  await page.getByText('Les 20 autres phrases').click();
  await expect(page.getByText('La ville plante 124 arbres.')).toBeVisible();
});

test('écran étroit ou texte doublé : rien ne déborde', async ({ page }, { project }) => {
  test.skip(project.name !== 'mobile');
  for (const [largeur, taille] of [[320, 100], [390, 200]] as const) {
    await page.setViewportSize({ width: largeur, height: 800 });
    for (const chemin of [...PAGES, '/comparer#theme-1--exemple--temoin', '/comparer#theme-1--point--point-1']) {
      await page.goto(chemin);
      await page.addStyleTag({ content: `html { font-size: ${taille}% }` });
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${chemin} à ${largeur} px, texte à ${taille} %`).toBeLessThanOrEqual(0);
    }
  }
});

test('les noms tiennent sur une ligne et rien n’est coupé', async ({ page }, { project }) => {
  test.skip(project.name !== 'mobile');
  for (const largeur of [320, 360, 390, 430]) {
    await page.setViewportSize({ width: largeur, height: 800 });
    for (const chemin of ['/', '/candidats', '/candidats/exemple', '/comparer', '/themes/theme-1', '/interviews']) {
      await page.goto(chemin);
      await page.evaluate(() => document.fonts.ready);
      const coupes = await page.locator('.nom-ligne > span:visible, .pastille:visible').evaluateAll((l) => l.filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent));
      expect(coupes, `${chemin} à ${largeur} px`).toEqual([]);
    }
  }
});

test('de l’interview annotée à la vérification, puis au bilan', async ({ page }) => {
  await page.goto('/interviews');
  await page.getByRole('link', { name: /Camille Modèle/ }).click();
  await expect(page).toHaveURL(/\/interviews\/2027-01-04-radio-modele$/);
  await page.getByRole('link', { name: /14 ponts/ }).click();
  await expect(page).toHaveURL(/#e1-1$/);
  await page.getByRole('link', { name: 'Voir la vérification' }).click();
  await expect(page.getByRole('heading', { name: 'Dans l’interview' })).toBeVisible();
  await page.goto('/verifications');
  await page.getByRole('link', { name: 'Par candidat' }).click();
  await expect(page.locator('[data-bilan]')).toHaveCount(12);
  const fiche = page.locator('[data-bilan="modele"]');
  await expect(fiche).toContainText('1 phrase vérifiée');
  await expect(fiche).not.toContainText('%');
  await fiche.getByText('Phrases et dates').click();
  await expect(fiche.getByText('4 janvier 2027')).toBeVisible();
});

test('une phrase du parti ne compte pas pour le candidat', async ({ page }) => {
  await page.goto('/verifications/bilan');
  const fiche = page.locator('[data-bilan="modele"]');
  await expect(fiche).toContainText('1 phrase vérifiée');
  await expect(fiche).toContainText('À part, son camp : 1 phrase');
  await page.goto('/candidats/modele#verifications');
  await expect(page.getByText('Dominique Relais, porte-parole du Parti Témoin')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Dans son camp' })).toBeVisible();
  await page.goto('/verifications');
  const ligne = page.locator('[data-ligne]', { hasText: 'trente gares' });
  await expect(ligne).toContainText('Dominique Relais, porte-parole');
  // Jamais le portrait du candidat à côté des mots d'un autre.
  await expect(ligne.locator('img')).toHaveCount(0);
});

test('vérifier une information depuis l’accueil, sans rien envoyer', async ({ page }) => {
  const adresses: string[] = [];
  page.on('request', (r) => adresses.push(r.url()));
  await page.goto('/');
  await page.getByLabel('Information à vérifier').fill('Combien de gares dans la ville ?');
  await page.getByLabel('Information à vérifier').press('Enter');
  const phrases = page.locator('[data-resultats="phrase"]');
  await expect(phrases.getByRole('link').first()).toContainText('trente gares');
  await expect(phrases.getByRole('link').first()).toContainText('Plutôt vrai');
  expect(adresses.filter((a) => /gares/.test(a) && !a.includes('#'))).toEqual([]);
  await page.getByLabel('Information à vérifier').fill('zeppelin');
  await page.getByRole('button', { name: 'Chercher' }).click();
  await expect(page.getByText('Nous n’avons encore rien vérifié là-dessus')).toBeVisible();
  await expect(phrases).toBeHidden();
  await page.goBack();
  await expect(phrases.getByRole('link').first()).toContainText('trente gares');
  await phrases.getByRole('link').first().click();
  await expect(page).toHaveURL(/verifications\/2027-01-05\/relais/);
});

test('la loupe reste à côté du nom, même sur un petit téléphone', async ({ page }) => {
  for (const width of [320, 360, 412, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/candidats');
    const nom = (await page.getByRole('link', { name: 'Les yeux dans les yeux 2027' }).boundingBox())!;
    const loupe = (await page.getByRole('link', { name: 'Vérifier une information' }).boundingBox())!;
    expect(loupe.x).toBeGreaterThanOrEqual(nom.x + nom.width);
    expect(loupe.y).toBeLessThan(nom.y + nom.height);
  }
});

test('lire un programme en bref et comparer un point sur place', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Modèle', exact: true }).first().click();
  await expect(page).toHaveURL(/programmes\/modele$/);
  await expect(page.getByText('selon Modèle')).toBeVisible();
  await expect(page.getByRole('button', { name: /Comparer : / }).first()).toBeHidden();
  await page.getByText('selon Modèle').click();
  const bouton = page.locator('[data-comparer-ici]').first();
  await bouton.click();
  await expect(bouton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText('Comme Modèle')).toBeVisible();
  await expect(page.getByText('Réponse de Exemple au point 1.')).toBeVisible();
  await bouton.press('Space');
  await expect(page.getByText('Comme Modèle')).toBeHidden();
  // Changer de personne garde le thème ouvert.
  await page.getByLabel('Lire un autre programme').selectOption('patron');
  await expect(page).toHaveURL(/programmes\/patron#theme-1$/);
  await expect(page.locator('#theme-1').getByText('Réponse de Patron au point 1.')).toBeVisible();
});

test('au retour en arrière, les menus et la page disent la même chose', async ({ page }) => {
  await page.goto('/verifications');
  await page.getByLabel('Verdict').selectOption('faux');
  await page.getByRole('link', { name: 'Méthode' }).click();
  await page.goBack();
  await page.waitForLoadState('load');
  const verdict = await page.getByLabel('Verdict').inputValue();
  const vus = await page.locator('[data-ligne]:visible').evaluateAll((l) => l.map((x) => (x as HTMLElement).dataset['verdict']));
  expect(vus.length).toBeGreaterThan(0);
  if (verdict) expect(new Set(vus)).toEqual(new Set([verdict]));

  await page.goto('/');
  const cote = page.locator('[data-cote]').first();
  const autre = await cote.locator('option:not([disabled]):not(:checked)').first().getAttribute('value');
  await cote.locator('select').selectOption(autre!);
  await page.getByRole('link', { name: 'Méthode', exact: true }).click();
  await page.goBack();
  await page.waitForLoadState('load');
  await expect(cote.locator('[data-portrait]:visible')).toHaveAttribute('data-portrait', await cote.locator('select').inputValue());
});

test('sur téléphone, un lien vers une comparaison arrive sur la comparaison', async ({ page }, { project }) => {
  test.skip(project.name !== 'mobile');
  await page.goto('/comparer#theme-1--exemple--temoin');
  await expect(page.getByRole('button', { name: 'Changer' })).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Changer' }).click();
  await expect(page.getByRole('button', { name: 'Exemple' })).toBeInViewport();
});

test('un cinquième candidat ne chasse personne sans le dire', async ({ page }) => {
  await page.goto('/comparer');
  const boutons = page.getByRole('group').getByRole('button');
  for (const i of [0, 1, 2, 3, 4]) await boutons.nth(i).click();
  await expect(page.getByRole('status')).toHaveText(/Quatre candidats au maximum/);
  await expect(boutons.nth(0)).toHaveAttribute('aria-pressed', 'true');
  await expect(boutons.nth(4)).toHaveAttribute('aria-pressed', 'false');
});

test('les affaires : le même avertissement pour tout le monde', async ({ page }) => {
  const textes = new Set<string>();
  for (const id of ['exemple', 'temoin']) {
    await page.goto(`/candidats/${id}#justice`);
    textes.add((await page.getByText('Pour chaque candidat, nous n’affichons que').textContent())!);
  }
  expect(textes.size).toBe(1);
});

test('partager donne l’adresse exacte de la comparaison', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined, configurable: true });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (t: string) => void (document.title = t) } });
  });
  await page.goto('/comparer');
  await page.getByRole('button', { name: 'Exemple' }).click();
  await page.getByRole('button', { name: 'Témoin' }).click();
  await page.getByRole('button', { name: 'Partager cette comparaison' }).click();
  await expect(page.getByText('Lien copié.')).toBeVisible();
  expect(await page.title()).toMatch(/\/comparer#.*exemple.*temoin/);
});

test('la sélection ne quitte jamais le navigateur', async ({ page }) => {
  const adresses: string[] = [];
  page.on('request', (r) => adresses.push(r.url() + (r.postData() ?? '')));
  await page.goto('/comparer');
  await page.getByRole('button', { name: 'Exemple' }).click();
  await page.getByRole('button', { name: 'Témoin' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Témoin' })).toHaveAttribute('aria-pressed', 'true');
  expect(adresses.filter((a) => /exemple|temoin/.test(a.replace(/portraits\/.*/, '')))).toEqual([]);
});
