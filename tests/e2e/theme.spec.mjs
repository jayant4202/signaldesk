/* The theme picker works as on jayantgoswami.com: dark first, light or system on request, remembered. */
import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const LIGHT = 'rgb(243, 246, 246)', DARK = 'rgb(15, 28, 37)';
const toggle = page => page.locator('[data-theme-toggle]');
const pick = async (page, name) => { await toggle(page).click(); await page.getByRole('menuitemradio', { name }).click(); };
const back = page => expect(page.locator('body'));
let problems;
test.beforeEach(async ({ page }) => { problems = []; page.on('pageerror', e => problems.push(String(e))); page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); }); });
test.afterEach(() => expect(problems).toEqual([]));

test('T01 dark is the default, a choice is remembered and reaches the 404 page', async ({ page }) => {
  await page.goto('/');
  await back(page).toHaveCSS('background-color', DARK);
  await expect(toggle(page)).toHaveAccessibleName('Change theme (current: Dark)');
  await pick(page, 'Light');
  await expect(toggle(page)).toBeFocused();
  await back(page).toHaveCSS('background-color', LIGHT);
  await page.reload();
  await back(page).toHaveCSS('background-color', LIGHT);
  await page.goto('/404.html');
  await back(page).toHaveCSS('background-color', LIGHT);
});
test('T02 system follows the device', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await back(page).toHaveCSS('background-color', DARK);
  await pick(page, 'System');
  await back(page).toHaveCSS('background-color', LIGHT);
  await page.emulateMedia({ colorScheme: 'dark' });
  await back(page).toHaveCSS('background-color', DARK);
});
test('T03 the menu works from the keyboard', async ({ page }) => {
  await page.goto('/');
  await toggle(page).focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#theme-menu')).toBeHidden();
  await expect(toggle(page)).toBeFocused();
});
test('T04 open tabs stay in step, and a bad saved value falls back to dark', async ({ page, context }) => {
  await page.goto('/');
  const other = await context.newPage();
  await other.goto('/');
  await pick(other, 'Light');
  await back(page).toHaveCSS('background-color', LIGHT);
  await page.evaluate(() => localStorage.setItem('theme', 'constructor'));
  await page.reload();
  await back(page).toHaveCSS('background-color', DARK);
});
for (const name of ['Dark', 'Light']) test('T05 ' + name + ' theme has readable contrast on every screen', async ({ page }) => {
  const check = async where => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => where + ': ' + v.id + ' ' + v.nodes.map(n => n.target).join(' '))).toEqual([]);
  };
  await page.goto('/');
  await pick(page, name);
  await toggle(page).click();
  await check('menu');
  await page.keyboard.press('Escape');
  await page.locator('#preview summary').click();
  await check('input');
  await page.getByRole('button', { name: 'Find product signals' }).click();
  await page.locator('#more-export summary').click();
  await check('results');
  await page.locator('#decide-export').click();
  await check('decision');
  await page.keyboard.press('Escape');
  await page.locator('#export-csv').click();
  await check('plans');
  await page.goto('/404.html');
  await check('404');
});
