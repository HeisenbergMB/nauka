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
  await expect(browser.locator('#main')).toContainText('Arkusz 1 – etap szkolny');
});

test('arkusz: otwarcie arkusza szkolnego 1 pokazuje ekran startu z czasem', async ({ app, browser, screen }) => {
  await app.open('/#/sheets');
  await screen.getByText('Arkusz 1 – etap szkolny').first().tap();
  await expect(browser.locator('#main')).toContainText('60 minut');
  await expect(browser.locator('#main')).toContainText('Zacznij');
});
