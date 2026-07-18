import { expect, test } from '@playwright/test';

test('un client s’inscrit et accède à son tableau de bord vide', async ({ page }, testInfo) => {
  const projet = testInfo.project.name.replace(/[^a-z0-9]/gi, '-').toLowerCase();
  const email = `client-${projet}-${Date.now()}@stockchain.test`;
  await page.goto('/inscription');
  await expect(page.getByRole('heading', { name: 'Créez votre portefeuille' })).toBeVisible();
  await page.getByLabel('Nom complet').fill('Client Playwright');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('Passphrase-Client-2026!');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();

  await expect(page).toHaveURL(/tableau-de-bord/);
  await expect(page.getByRole('heading', { name: /Bonjour, Client Playwright/ })).toBeVisible();
  await expect(page.getByText('Aucune position pour le moment.')).toBeVisible();
  await expect(page.getByRole('link', { name: /Marché/ })).toBeVisible();
});

test('la connexion reste utilisable sur un écran mobile', async ({ page }) => {
  await page.goto('/connexion');
  await expect(page.getByRole('heading', { name: 'Connectez-vous' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Se connecter/ })).toBeVisible();
});
