import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

const other = ['The app crashes on launch', 'It crashed during payroll again', 'Checkout is so slow', 'Loading takes ages on Mondays', 'Search is useless, contact jo@acme.com'];
const go = page => page.getByRole('button', { name: 'Find product signals' }).click();
const paste = (page, lines) => page.getByLabel('Customer feedback').fill(lines.join('\n'));
const events = page => page.evaluate(() => window.SD_EVENTS);
const themes = page => page.locator('.theme h2').allTextContents();
const pay = async (page, plan) => { await page.locator('#plan-' + plan).click(); await page.locator('#pay').click(); await expect(page.locator('dialog')).toBeHidden(); };
const subscribe = async (page, plan) => { await page.getByRole('button', { name: 'Plans' }).click(); await pay(page, plan); };

let problems;
test.beforeEach(async ({ page, baseURL }) => {
  problems = [];
  page.on('pageerror', e => problems.push(String(e)));
  page.on('console', m => { if (m.type() === 'error') problems.push(m.text()); });
  page.on('request', r => { if (!r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url())) problems.push('outside request ' + r.url()); });
  await page.goto('/');
});
test.afterEach(() => expect(problems).toEqual([]));

test('E01 sample to decision in one visit', async ({ page }) => {
  await go(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3 themes in 8 comments');
  await expect(page.locator('.mentions strong')).toHaveText(['4 of 8 comments', '3 of 8 comments', '1 of 8 comments']);
  await expect(page.locator('.next h2')).toContainText('Bulk export & downloads');
  await page.getByRole('button', { name: 'Decide on Bulk export & downloads' }).click();
  await page.getByRole('radio', { name: 'Validate' }).check();
  await page.getByLabel('Effort to build').check();
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.locator('.verdict').first()).toContainText('Validate next');
  await expect(page.locator('[aria-current=step]')).toHaveText('Decide');
  await expect(page.locator('#decide-export')).toBeFocused();
});
test('E02 editing keeps an honest count and pasted feedback changes the result', async ({ page }) => {
  await page.getByLabel('Customer feedback').press('End');
  await page.getByLabel('Customer feedback').pressSequentially(' ');
  await expect(page.locator('#count')).toContainText('8 comments');
  await paste(page, other);
  await expect(page.locator('#count')).toContainText('5 comments');
  await go(page);
  expect(await themes(page)).toEqual(expect.arrayContaining(['Bugs & reliability', 'Speed & performance']));
  expect(await themes(page)).not.toContain('Bulk export & downloads');
  await expect(page.locator('.head')).toContainText('Masked 1 personal detail');
  await expect(page.locator('#view-results')).not.toContainText('jo@acme.com');
});
test('E03 clear messages for empty and short input', async ({ page }) => {
  await page.getByRole('button', { name: 'Clear' }).click();
  await go(page);
  await expect(page.getByRole('alert')).toContainText('Paste some customer comments first');
  await expect(page.getByLabel('Customer feedback')).toBeFocused();
  await paste(page, ['one', 'two']);
  await expect(page.getByRole('alert')).toBeEmpty();
  await go(page);
  await expect(page.getByRole('alert')).toContainText('at least 5');
});
test('E04 rejecting needs a reason', async ({ page }) => {
  await go(page);
  await page.locator('#decide-access').click();
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.locator('dialog [role=alert]')).toContainText('Choose what to do');
  await page.getByRole('radio', { name: 'Reject' }).check();
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.locator('dialog [role=alert]')).toContainText('Say why');
  await page.locator('#reason').fill('One request so far');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await expect(page.locator('.verdict').nth(2)).toContainText('Rejected: One request so far');
});
test('E05 rename a theme and move a comment', async ({ page }) => {
  await go(page);
  await page.getByRole('button', { name: 'Rename Team access & permissions' }).click();
  await page.getByLabel('Theme name').fill('<img src=x onerror=alert(1)>');
  await page.getByLabel('Theme name').press('Enter');
  await expect(page.locator('#name-access')).toHaveText('<img src=x onerror=alert(1)>');
  await page.locator('#more-export summary').click();
  await page.locator('#move-C8').selectOption('reporting');
  await expect(page.locator('.mentions strong')).toHaveText(['4 of 8 comments', '3 of 8 comments', '1 of 8 comments']);
  await expect(page.locator('.theme h2').first()).toHaveText('Date filters & reporting');
  await expect(page.locator('.next h2')).toContainText('Date filters & reporting');
  await expect(page.locator('#move-C8')).toBeFocused();
});
test('E06 paywall comes after value, free saving works, saved work survives a reload and is searchable', async ({ page }) => {
  await go(page);
  await page.locator('#print-brief').click();
  await expect(page.locator('dialog')).toContainText('Decision briefs start with the Individual plan');
  await expect(page.locator('.plan')).toHaveCount(5);
  for (const price of ['₹0', '₹799', '₹1,999', '₹5,999', '₹25,000']) await expect(page.locator('.plans')).toContainText(price);
  await page.keyboard.press('Escape');
  await page.locator('#decide-export').click();
  await page.getByRole('radio', { name: 'Accept' }).check();
  await page.getByRole('button', { name: 'Save decision' }).click();
  await page.locator('#save').click();
  await expect(page.locator('#save')).toHaveText('Analysis saved');
  await page.reload();
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(page.locator('.saved li')).toHaveCount(1);
  await expect(page.locator('#week')).toContainText('1 decision backed by evidence');
  await page.getByLabel('Search').fill('nothing here');
  await expect(page.locator('.saved li')).toHaveCount(0);
  await page.getByLabel('Search').fill('ACCOUNTANT');
  await page.getByRole('button', { name: /^Open/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3 themes in 8 comments');
  await expect(page.locator('#save')).toBeDisabled();
});
test('E07 saved text is encrypted and settings hold no customer text', async ({ page }) => {
  await go(page);
  await page.locator('#save').click();
  await expect(page.locator('#save')).toHaveText('Analysis saved');
  const raw = await page.evaluate(async () => {
    const db = await new Promise(r => { const q = indexedDB.open('signaldesk', 1); q.onsuccess = () => r(q.result); });
    const all = s => new Promise(r => { const q = db.transaction(s).objectStore(s).getAll(); q.onsuccess = () => r(q.result); });
    const [row] = await all('analyses'), [key] = await all('keys');
    return { keys: Object.keys(row).sort(), text: new TextDecoder().decode(row.data), extractable: key.extractable, prefs: JSON.stringify(localStorage) };
  });
  expect(raw.keys).toEqual(['at', 'data', 'id', 'iv', 'keep']);
  expect(raw.extractable).toBe(false);
  expect(raw.text + raw.prefs).not.toMatch(/export|accountant/i);
});
test('E08 free limit: three own analyses, sample stays free, paying continues the run', async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await page.goto('/#input');
    await paste(page, [...other, 'extra ' + i]);
    await go(page);
    await expect(page.locator('#view-results')).toBeVisible();
    await page.getByRole('button', { name: 'Edit feedback' }).click();
  }
  await expect(page.locator('#count')).toContainText('0 analyses left');
  await paste(page, [...other, 'a fourth']);
  await go(page);
  await expect(page.locator('dialog')).toContainText('used your 3 analyses');
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Use sample' }).click();
  await go(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('3 themes in 8 comments');
  await page.getByRole('button', { name: 'Edit feedback' }).click();
  await paste(page, [...other, 'a fourth']);
  await go(page);
  await pay(page, 'individual');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('in 6 comments');
});
test('E09 brief and CSV download with the evidence', async ({ page }) => {
  await subscribe(page, 'team');
  await go(page);
  for (const [id, name] of [['#download-brief', 'signaldesk-brief.md'], ['#export-csv', 'signaldesk.csv']]) {
    const [file] = await Promise.all([page.waitForEvent('download'), page.locator(id).click()]);
    expect(file.suggestedFilename()).toBe(name);
    expect(await readFile(await file.path(), 'utf8')).toContain('Would love to invite my accountant with read-only access.');
  }
});
test('E10 events cover the funnel and never hold customer text', async ({ page }) => {
  await go(page);
  await page.locator('#more-export summary').click();
  await page.locator('#export-csv').click();
  await Promise.all([page.waitForEvent('download'), pay(page, 'team')]);
  await page.locator('#save').click();
  await expect(page.locator('#save')).toHaveText('Analysis saved');
  const list = await events(page), names = list.map(e => e.name);
  expect(names).toEqual(expect.arrayContaining(['landing_view', 'sample_loaded', 'analysis_started', 'analysis_completed', 'theme_opened', 'evidence_opened', 'paywall_viewed', 'plan_selected', 'checkout_started', 'subscription_started', 'csv_exported', 'analysis_saved']));
  expect(names.filter(n => n === 'analysis_started')).toHaveLength(1);
  expect(JSON.stringify(list)).not.toMatch(/transactions|accountant|csv export/i);
  expect(list.every(e => /^[0-9a-f]{16}$/.test(e.trace))).toBe(true);
});
test('E11 delete my data clears everything', async ({ page }) => {
  await subscribe(page, 'individual');
  await go(page);
  await page.locator('#save').click();
  await expect(page.locator('#save')).toHaveText('Analysis saved');
  await page.locator('#wipe').click();
  await page.locator('#confirm-wipe').click();
  await expect(page.locator('#view-input')).toBeVisible();
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(page.locator('#view-saved')).toContainText('Nothing saved yet');
  expect(await page.evaluate(() => JSON.parse(localStorage['signaldesk.prefs']).plan)).toBeUndefined();
});
test('E12 back button, Escape and unknown addresses behave', async ({ page }) => {
  await go(page);
  await page.goBack();
  await expect(page.locator('#view-input')).toBeVisible();
  await page.goForward();
  await expect(page.locator('#view-results')).toBeVisible();
  await page.getByRole('button', { name: 'Plans' }).click();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toBeHidden();
  await page.goto('/?x#nonsense');
  await expect(page.locator('#view-input')).toBeVisible();
});
test('E13 accessibility (axe) and no sideways scroll on every screen', async ({ page }) => {
  const check = async where => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map(v => where + ': ' + v.id + ' ' + v.nodes.map(n => n.target).join(' '))).toEqual([]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), where).toBeLessThanOrEqual(0);
  };
  await page.locator('#preview summary').click();
  await check('input');
  await go(page);
  await page.locator('#more-export summary').click();
  await check('results');
  await page.locator('#decide-export').click();
  await check('decision');
  await page.keyboard.press('Escape');
  await page.locator('#export-csv').click();
  await check('plans');
  await page.locator('#plan-individual').click();
  await check('checkout');
  await page.locator('#pay').click();
  await page.locator('#save').click();
  await expect(page.locator('#save')).toHaveText('Analysis saved');
  await page.getByRole('button', { name: 'Dismiss Team access & permissions' }).click();
  await expect(page.locator('#toast')).toBeEmpty({ timeout: 6000 });
  await check('saved results');
  await page.getByRole('button', { name: 'Saved', exact: true }).click();
  await expect(page.locator('.saved li')).toHaveCount(1);
  await check('saved');
  await page.locator('#show-events').click();
  await check('events');
  await page.keyboard.press('Escape');
  await page.locator('#show-privacy').click();
  await check('privacy');
  await page.setViewportSize({ width: 320, height: 640 });
  await page.keyboard.press('Escape');
  await check('saved at 320 px');
  await page.getByRole('button', { name: 'Plans' }).click();
  await check('plans at 320 px');
});
test('E14 security headers are sent', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  expect(headers['content-security-policy']).toContain("connect-src 'self'");
  expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['strict-transport-security']).toContain('max-age=63072000');
});
test('E15 preview shows what will run and removes a comment', async ({ page }) => {
  await page.locator('#preview summary').click();
  await expect(page.locator('#preview-list li')).toHaveCount(8);
  await page.getByRole('button', { name: 'Remove comment 5' }).click();
  await expect(page.locator('#count')).toContainText('7 comments');
  await expect(page.locator('#preview-list')).not.toContainText('accountant');
  await expect(page.getByRole('button', { name: 'Remove comment 5' })).toBeFocused();
  await go(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('2 themes in 7 comments');
});
test('E16 dismiss and restore a theme', async ({ page }) => {
  await go(page);
  await page.getByRole('button', { name: 'Dismiss Bulk export & downloads' }).click();
  await expect(page.locator('.next h2')).toContainText('Date filters & reporting');
  await expect(page.locator('.theme')).toHaveCount(2);
  await page.getByRole('button', { name: 'Restore Bulk export & downloads' }).click();
  await expect(page.locator('.next h2')).toContainText('Bulk export & downloads');
  await expect(page.locator('#name-export')).toBeFocused();
});
test('E17 PDF brief prints the decision and evidence only', async ({ page }) => {
  await page.evaluate(() => { window.print = () => { window.printed = document.getElementById('print').innerText; }; });
  await subscribe(page, 'individual');
  await go(page);
  await page.locator('#decide-export').click();
  await page.getByRole('radio', { name: 'Defer' }).check();
  await page.locator('#reason').fill('After the audit');
  await page.getByRole('button', { name: 'Save decision' }).click();
  await page.locator('#print-brief').click();
  const text = await page.evaluate(() => window.printed);
  expect(text).toContain('Deferred: After the audit');
  expect(text).toContain('C1: I have to export transactions one by one. Month-end takes forever.');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('header')).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));
  await expect(page.locator('#print')).toBeHidden();
  await expect(page.locator('#view-results')).toBeVisible();
});
test('E18 the free plan keeps three analyses, then offers more room', async ({ page }) => {
  for (let i = 0; i < 3; i++) {
    await go(page);
    await page.locator('#save').click();
    await expect(page.locator('#save')).toHaveText('Analysis saved');
    await page.getByRole('button', { name: 'Start new' }).click();
    await page.getByRole('button', { name: 'Use sample' }).click();
  }
  await go(page);
  await page.locator('#save').click();
  await expect(page.locator('dialog')).toContainText('Free keeps 3 analyses');
  await pay(page, 'individual');
  await expect(page.locator('#save')).toHaveText('Analysis saved');
});
test('E19 events are sent to the server without customer text, unless the browser says no', async ({ page, browser, baseURL, browserName }) => {
  test.skip(browserName === 'webkit', 'Playwright WebKit does not report beacon bodies');
  await paste(page, [...other, 'zebracrossing']);
  await go(page);
  const [sent] = await Promise.all([page.waitForRequest('**/api/events'), page.evaluate(() => window.dispatchEvent(new Event('pagehide')))]);
  expect(sent.method()).toBe('POST');
  expect((await sent.response()).status()).toBe(204);
  if (sent.postData()) { expect(sent.postData()).toContain('analysis_completed'); expect(sent.postData()).not.toMatch(/zebracrossing|payroll|acme/); }
  const context = await browser.newContext({ baseURL }), quiet = await context.newPage(), calls = [];
  await quiet.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  quiet.on('request', r => { if (r.url().includes('/api/')) calls.push(r.url()); });
  await quiet.goto('/');
  await quiet.evaluate(() => window.dispatchEvent(new Event('pagehide')));
  await quiet.waitForTimeout(300);
  expect(calls).toEqual([]);
  await context.close();
});
test('E20 health and unknown pages', async ({ request }) => {
  const health = await request.get('/api/health');
  expect((await health.json()).status).toBe('ok');
  const missing = await request.get('/wp-login.php');
  expect(missing.status()).toBe(404);
  expect(await missing.text()).toContain('nothing at this address');
});
