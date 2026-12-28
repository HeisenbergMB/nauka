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
  await expect(browser.locator('details.format-group[open]')).toHaveCount(1);
  await expect(browser.locator('details.format-group[open]')).toContainText('wojewódzki');
});
