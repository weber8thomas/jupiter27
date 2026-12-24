import AxeBuilder from '@axe-core/playwright';
import { expect, type Page, test } from '@playwright/test';

const PAGES = ['/', '/candidats', '/candidats/exemple', '/comparer', '/themes', '/themes/theme-1', '/verifications', '/verifications/2027-01-05/propos-1', '/interviews', '/methode', '/corrections', '/credits', '/mentions-legales', '/404'];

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
  for (const [nom, titre] of [['Candidats', 'Les candidats, de gauche à droite'], ['Comparer', 'Comparer'], ['Thèmes', '15 thèmes, 90 questions'], ['Vrai ou faux', 'Vrai ou faux ?'], ['Interviews', 'Les interviews']] as const) {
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
  await page.getByRole('button', { name: 'Suivante' }).click();
  await expect(page.locator('[data-question="theme-3"]')).toBeVisible();

  await page.getByLabel('Premier candidat').selectOption('exemple');
  await expect(page.getByLabel('Second candidat').locator('option[value="exemple"]')).toHaveAttribute('disabled');
  await page.getByRole('link', { name: 'Comparer leurs programmes' }).click();
  await expect(page).toHaveURL(/\/comparer#choix--exemple--/);
});

test('une carte d’interview est un seul grand lien', async ({ page }) => {
  await page.goto('/interviews');
  const cartes = page.locator('[data-ligne]:visible');
  for (const carte of await cartes.all()) await expect(carte.getByRole('link').first()).toHaveAttribute('href', /^https:\/\//);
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
  await page.goto('/verifications');
  await page.getByLabel('Verdict').selectOption('faux');
  await expect(page.locator('[data-ligne]:visible')).toHaveCount(1);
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
