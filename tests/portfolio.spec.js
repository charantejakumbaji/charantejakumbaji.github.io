import { test, expect } from '@playwright/test';
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { createServer, build, preview } from 'vite';

// Each worker gets a real, disposable portfolio so a save never edits the owner's data.
let root, server, url;
test.use({ channel: 'chrome', reducedMotion: 'reduce' });
test.beforeAll(async () => {
  root = await mkdtemp(path.resolve('.portfolio-test-'));
  for (const file of ['src', 'public', 'admin', 'index.html', 'vite.config.js']) {
    await cp(file, path.join(root, file), { recursive: true });
  }
  server = await createServer({
    root,
    server: { host: '127.0.0.1', port: 5317 },
    logLevel: 'error',
  });
  await server.listen();
  url = server.resolvedUrls.local[0];
});
test.afterAll(async () => {
  await server?.close();
  if (
    root &&
    path.dirname(root) === process.cwd() &&
    path.basename(root).startsWith('.portfolio-test-')
  ) {
    await rm(root, { recursive: true, force: true });
  }
});

test('save, validate, reorder, export, remove and restore projects from the page', async ({
  page,
}) => {
  test.setTimeout(120000);
  await page.goto(url);
  await page.getByRole('button', { name: 'Add project' }).click();
  const form = page.locator('#editor');
  const card = form.locator('.edit-card').first();
  const save = form.getByRole('button', { name: 'Save changes' });
  await card.getByLabel('Project title').fill('Campus <Lab>');
  await card.getByLabel('Description').fill('A student project with a demo.');
  await card.getByLabel('Project link').fill('javascript:bad');
  await save.click();
  await expect(form.getByRole('status')).toContainText('https://');
  await card.getByLabel('Project link').fill('https://example.org/demo');
  await card.getByLabel('Technologies').fill('Java, Python');
  await card.getByRole('button', { name: 'Move project down' }).click();
  await form.getByRole('tab', { name: 'Links & backup' }).click();
  await form.getByLabel('GitHub link').fill('https://github.com/example');
  await form.getByLabel('LinkedIn link').fill('https://www.linkedin.com/in/example/');
  await form.getByLabel('Résumé link').fill('https://example.org/resume.pdf');
  const download = page.waitForEvent('download');
  await form.getByRole('button', { name: 'Export JSON' }).click();
  const backup = await (await download).path();
  await save.click();
  await expect(form).toBeHidden();
  await page.reload();
  await expect(page.locator('.project h3').last()).toHaveText('Campus <Lab>');
  await expect(page.locator('#socials a')).toHaveCount(3);
  await page.locator('.project').last().getByText('Project details').click();
  await expect(page.getByRole('link', { name: 'Live project' })).toHaveAttribute(
    'href',
    'https://example.org/demo',
  );
  await page.keyboard.press('Escape');
  await page.locator('#edit').click();
  await form.getByRole('tab', { name: 'Projects' }).click();
  page.once('dialog', (d) => d.accept());
  await form.getByRole('button', { name: 'Remove project' }).last().click();
  await save.click();
  await expect(page.locator('.project')).toHaveCount(1);
  await page.locator('#edit').click();
  await form.getByRole('tab', { name: 'Links & backup' }).click();
  await form.locator('input[type=file]').setInputFiles(backup);
  await expect(form.getByRole('status')).toContainText('Imported');
  await save.click();
  await expect(page.locator('.project')).toHaveCount(2);
  const file = JSON.parse(await readFile(path.join(root, 'public/content.json'), 'utf8'));
  expect(file.projects.at(-1).title).toEqual('Campus <Lab>');
  const response = await page.request.put(url + '__portfolio/content', {
    headers: { origin: 'https://example.com' },
    data: file,
  });
  expect(response.status()).toBe(403);
  await build({ root, logLevel: 'error' });
  const prod = await preview({
    root,
    preview: { host: '127.0.0.1', port: 4329 },
    logLevel: 'error',
  });
  try {
    const hosted = prod.resolvedUrls.local[0];
    await page.goto(hosted);
    await expect(page.locator('.project h3').last()).toHaveText('Campus <Lab>');
    await expect(page.locator('#edit-projects')).toBeHidden();
    await expect(page.locator('#edit')).toBeHidden();
    await page.goto(hosted + '#edit');
    await expect(form).toBeHidden();
    await checkAdmin(page, hosted, file);
  } finally {
    await prod.close();
  }
});

// Keep the API calls inside Playwright. No credentials or remote writes are needed.
async function checkAdmin(page, hosted, file) {
  const placeholder = ['github', 'pat', Date.now()].join('_');
  const path = '/repos/charantejakumbaji/charantejakumbaji.github.io/contents/public/content.json';
  let owner = false;
  const writes = [];
  const reads = [];
  await page.route('https://api.github.com/**', async (route) => {
    const request = route.request();
    const uri = new URL(request.url());
    expect(request.headers().authorization).toBe('Bearer ' + placeholder);
    if (uri.pathname === '/user') {
      return route.fulfill({ json: { login: 'charantejakumbaji', id: owner ? 201133171 : 1 } });
    }
    expect(uri.pathname).toBe(path);
    if (request.method() === 'GET') {
      reads.push(uri.search);
      return route.fulfill({
        json: {
          sha: 'first',
          encoding: 'base64',
          content: Buffer.from(JSON.stringify(file)).toString('base64'),
        },
      });
    }
    expect(request.method()).toBe('PUT');
    const body = request.postDataJSON();
    const decoded = Buffer.from(body.content, 'base64').toString('utf8');
    expect(JSON.stringify(body) + decoded).not.toContain(placeholder);
    writes.push({ ...body, data: JSON.parse(decoded) });
    if (writes.length === 2) return route.fulfill({ status: 409, json: {} });
    return route.fulfill({ json: { content: { sha: 'second' }, commit: { sha: 'updated' } } });
  });
  await page.goto(hosted + 'admin/');
  const login = async () => {
    await page.getByLabel('Personal access token').fill(placeholder);
    await page.locator('#connect').click();
  };
  await login();
  await expect(page.getByRole('alert')).toContainText('Only the portfolio owner');
  await expect(page.locator('#dashboard')).toBeHidden();
  expect(reads).toHaveLength(0);
  owner = true;
  await login();
  await expect(page.locator('#dashboard')).toBeVisible();
  await expect(page.locator('#token')).toHaveValue('');
  expect(reads).toEqual(['?ref=main']);
  await page.locator('[data-tab=profile]').click();
  await page.getByText('Add detail', { exact: true }).click();
  await page.getByLabel('Detail label').fill('Interests');
  await page.getByLabel('Detail', { exact: true }).fill('IoT · తెలుగు');
  await page.getByRole('tab', { name: 'Links & backup' }).click();
  await page.getByText('Add link', { exact: true }).click();
  await page.getByLabel('Link label').fill('Blog');
  await page.getByLabel('Link URL').fill('https://example.org/');
  await page.getByRole('tab', { name: 'Projects' }).click();
  await page.getByLabel('Project title').first().fill('My website');
  const publish = page.getByRole('button', { name: 'Publish changes' });
  await publish.click();
  await expect(page.locator('#result')).toContainText('Saved to main');
  expect(writes[0]).toMatchObject({
    branch: 'main',
    sha: 'first',
    data: {
      details: [{ label: 'Interests', value: 'IoT · తెలుగు' }],
      links: [{ label: 'Blog', value: 'https://example.org/' }],
    },
  });
  expect(writes[0].data.projects[0].title).toBe('My website');
  expect(await page.evaluate(() => JSON.stringify([localStorage, sessionStorage]))).not.toContain(
    placeholder,
  );
  await page.locator('[data-tab=links]').click();
  await page.getByRole('button', { name: 'Remove link' }).click();
  await publish.click();
  await expect(page.locator('.save-row p')).toContainText('Another edit');
  expect(writes[1]).toMatchObject({ sha: 'second', data: { links: [] } });
  await expect(page.locator('#editor')).toBeVisible();
  page.once('dialog', (d) => d.accept());
  await page.keyboard.press('Escape');
  await page.getByText('Sign out', { exact: true }).click();
  await expect(page.locator('#dashboard')).toBeHidden();
  await page.reload();
  await expect(page.locator('#token')).toHaveValue('');
}

test('mobile navigation, theme and editor fit narrow screens', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(url);
  await page.getByRole('button', { name: 'Open menu' }).click();
  await page.getByRole('navigation').getByText('About').click();
  await expect(page.getByRole('navigation')).toBeHidden();
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  await page.locator('#edit').click();
  await page.locator('#editor').getByRole('tab', { name: 'Projects' }).click();
  await page.locator('#editor').getByRole('button', { name: 'Add project' }).click();
  await expect(page.locator('#list input').first()).toBeFocused();
  expect(
    await page.locator('#editor .body').evaluate((el) => el.scrollWidth <= el.clientWidth),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
