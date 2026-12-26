/* Attempts to break the app. Each test failed on 0.2.1 or guards a fix made in 0.3.0. */
import { test, expect } from '@playwright/test';

const go = page => page.getByRole('button', { name: 'Find product signals' }).click();
const box = page => page.getByLabel('Customer feedback');
const saveButton = page => page.locator('#save');
const decide = async (page, id, status, reason) => {
  await page.locator('#decide-' + id).click();
  await page.getByRole('radio', { name: status }).check();
  if (reason) await page.locator('#reason').fill(reason);
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.locator('dialog')).toBeHidden();
};
let problems;
test.beforeEach(async ({ page }) => {
  problems = [];
  page.on('pageerror', e => problems.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
});
test.afterEach(() => expect(problems).toEqual([]));

test('R01 the back button leaves the site', async ({ page }) => {
  await page.goto('/404.html');
  await page.goto('/');
  await go(page);
  await page.goBack();
  await expect(page.locator('#view-input')).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/404\.html$/);
});
test('R02 a double click saves one analysis', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await saveButton(page).evaluate(b => { b.click(); b.click(); });
  await expect(saveButton(page)).toHaveText('Analysis saved');
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(page.locator('.saved li')).toHaveCount(1);
});
test('R03 starting again while a save is running does not break the page', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await page.evaluate(() => { document.getElementById('save').click(); [...document.querySelectorAll('button')].find(b => b.textContent === 'Start new').click(); });
  await page.waitForTimeout(400);
  await expect(page.locator('#view-input')).toBeVisible();
});
test('R04 work saved after another tab deleted the data is still readable', async ({ page, context }) => {
  await page.goto('/');
  await go(page);
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveText('Analysis saved');
  const other = await context.newPage();
  await other.goto('/');
  await other.locator('#wipe').click();
  await other.locator('#confirm-wipe').click();
  await expect(other.locator('#toast')).toContainText('deleted');
  await decide(page, 'export', 'Accept');
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveText('Analysis saved');
  await other.reload();
  await other.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(other.locator('.saved li')).toHaveCount(1);
  await expect(other.locator('#view-saved')).not.toContainText('couldn’t be read');
});
test('R05 selecting text and letting go outside a dialog keeps what was typed', async ({ page, isMobile }) => {
  test.skip(isMobile, 'needs a mouse');
  await page.goto('/');
  await go(page);
  await page.locator('#decide-export').click();
  await page.locator('#reason').fill('A long reason that took a while to write');
  const b = await page.locator('#reason').boundingBox();
  await page.mouse.move(b.x + 60, b.y + 15);
  await page.mouse.down();
  await page.mouse.move(5, b.y + 15, { steps: 4 });
  await page.mouse.up();
  await expect(page.locator('#reason')).toHaveValue(/took a while/);
  await expect(page.locator('dialog')).toBeVisible();
});
test('R06 the back button closes an open dialog', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await page.locator('#decide-export').click();
  await page.goBack();
  await expect(page.locator('dialog')).toBeHidden();
});
test('R07 two themes made from the same comment stay separate', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await page.locator('#more-export summary').click();
  await page.locator('#move-C1').selectOption('new');
  await page.locator('#more-export summary').scrollIntoViewIfNeeded();
  const own = await page.locator('.theme h2', { hasText: 'New theme' }).getAttribute('id');
  await page.locator('#move-C2').selectOption(own.replace('name-', ''));
  await page.locator('#move-C1').selectOption('new');
  const ids = await page.locator('.theme h2').evaluateAll(els => els.map(e => e.id));
  expect(new Set(ids).size).toBe(ids.length);
});
test('R08 unsaved decisions are not thrown away without asking', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await decide(page, 'export', 'Accept');
  await page.getByRole('button', { name: 'Start new' }).click();
  await expect(page.locator('dialog')).toContainText('not saved');
  await page.getByRole('button', { name: 'Keep working' }).click();
  await expect(page.locator('.verdict').first()).toContainText('Accepted');
});
test('R09 deleting saved work asks first', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await saveButton(page).click();
  await expect(saveButton(page)).toHaveText('Analysis saved');
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await page.getByRole('button', { name: /^Delete Bulk/ }).click();
  await expect(page.locator('dialog')).toContainText('can’t be undone');
  await page.getByRole('button', { name: 'Keep it' }).click();
  await expect(page.locator('.saved li')).toHaveCount(1);
  await page.getByRole('button', { name: /^Delete Bulk/ }).click();
  await page.locator('#confirm-delete').click();
  await expect(page.locator('#view-saved')).toContainText('Nothing saved yet');
});
test('R10 the print copy never shows on screen, even if printing is unavailable', async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => { window.print = undefined; localStorage.setItem('signaldesk.prefs', '{"plan":"team"}'); });
  await go(page);
  await page.locator('#print-brief').click();
  await expect(page.locator('#print')).toBeHidden();
  await expect(page.locator('#toast')).toContainText('Download brief');
});

/* ---------- features added in 0.3.0 ---------- */
const shown = page => page.locator('.theme h2').allTextContents();
const mentions = (page, id) => page.locator('.theme', { has: page.locator('#name-' + id) }).locator('.mentions strong');
test('A01 a wrapped comment can be joined to the one above', async ({ page }) => {
  await page.goto('/');
  await box(page).fill('Exporting takes\nfar too long\nSearch is broken\nLogin fails\nIt crashes\nToo expensive');
  await page.locator('#preview summary').click();
  await page.getByRole('button', { name: 'Join to above, comment 2' }).click();
  await expect(box(page)).toHaveValue(/^Exporting takes far too long\nSearch/);
  await expect(page.locator('#preview-list li')).toHaveCount(5);
});
test('A02 one comment can count in two themes', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await page.locator('#more-export summary').click();
  await page.locator('#move-C1').selectOption('also:reporting');
  await expect(mentions(page, 'export')).toHaveText('4 of 8 comments');
  await expect(mentions(page, 'reporting')).toHaveText('4 of 8 comments');
  await expect(page.locator('#more-reporting')).toContainText('Also counted here by you');
  await page.locator('#move-C1-reporting').selectOption('aside');
  await expect(mentions(page, 'reporting')).toHaveText('3 of 8 comments');
  await expect(mentions(page, 'export')).toHaveText('4 of 8 comments');
});
test('A03 themes can be merged, and the decision moves along', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await decide(page, 'reporting', 'Accept');
  await page.locator('#more-reporting summary').click();
  await page.locator('#merge-reporting').selectOption('export');
  expect(await shown(page)).toHaveLength(2);
  await expect(mentions(page, 'export')).toHaveText('7 of 8 comments');
  await expect(page.locator('.verdict').first()).toContainText('Accepted');
});
test('A04 editing the feedback and running again keeps the decisions', async ({ page }) => {
  await page.goto('/');
  await go(page);
  await decide(page, 'export', 'Reject', 'Not this quarter');
  await page.getByRole('button', { name: 'Edit feedback' }).click();
  await box(page).fill((await box(page).inputValue()) + '\nThe app crashes every morning');
  await go(page);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('9 comments');
  await expect(page.locator('.verdict').first()).toContainText('Not this quarter');
  await expect(page.locator('#toast')).toContainText('Kept 1 decision');
});
