import { test } from '@e2e-dev/web';
import { expect } from 'e2e';

test('start: angielski, bez chemii i bez przełącznika przedmiotów', async ({ app, browser, screen }) => {
  await app.open('/');
  await expect(screen.getByRole('link', 'Arkusze konkursowe').first()).toBeVisible();
  await expect(browser.locator('body')).not.toContainText('Chemia');
  await expect(browser.locator('.subject-switch')).toHaveCount(0);
});

test('arkusze: z ekranu startowego da się wejść na listę arkuszy', async ({ app, browser, screen }) => {
  await app.open('/');
  await screen.getByRole('link', 'Arkusze konkursowe').first().tap();
  await expect(browser.locator('#main')).toContainText('Arkusz 3 – etap wojewódzki');
});

test('arkusz: otwarcie arkusza wojewódzkiego 3 pokazuje ekran startu z czasem', async ({ app, browser, screen }) => {
  await app.open('/#/sheets');
  await screen.getByText('Arkusz 3 – etap wojewódzki').first().tap();
  await expect(browser.locator('#main')).toContainText('120 minut');
  await expect(browser.locator('#main')).toContainText('Zacznij');
});

test('arkusze: etap wojewódzki rozwinięty, szkolny zwinięty', async ({ app, browser }) => {
  await app.open('/#/sheets');
  const toggle = (n: number) => browser.locator('.format-toggle').nth(n);
  await expect(browser.locator('.format-toggle[aria-expanded="true"]')).toHaveCount(1);
  await expect(browser.locator('.format-toggle[aria-expanded="true"]')).toContainText('WOJEWÓDZKI');
  await toggle(0).click();
  await expect(toggle(0)).toHaveAttribute('aria-expanded', 'true');
  await expect(browser.locator('#main')).toContainText('Arkusz 1 – etap szkolny');
  await toggle(0).click();
  await expect(toggle(0)).toHaveAttribute('aria-expanded', 'false');
});

test('menu: etap wojewódzki rozwinięty, szkolny i rejonowy zwinięte, klik w strzałkę rozwija', async ({ app, browser }) => {
  await app.open('/');
  const toggles = browser.locator('#side .group-toggle');
  await expect(toggles).toHaveCount(3);
  await expect(browser.locator('#side .group-toggle[aria-expanded="true"]')).toHaveCount(1);
  await expect(browser.locator('#side')).not.toContainText('Czytanie ze zrozumieniem');
  await expect(browser.locator('#side')).toContainText('Zaawansowana gramatyka');
  await toggles.nth(0).click();
  await expect(browser.locator('#side')).toContainText('Czytanie ze zrozumieniem');
  await toggles.nth(0).click();
  await expect(browser.locator('#side')).not.toContainText('Czytanie ze zrozumieniem');
});
