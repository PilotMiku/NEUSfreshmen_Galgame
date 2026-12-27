import { test, expect } from '@playwright/test';
import { boot, current, next, save } from './helpers.js';

async function moving(page) {
  return page.locator('#atmosphere canvas').evaluate(async (canvas) => {
    const sample = document.createElement('canvas');
    sample.width = 120;
    sample.height = 80;
    const ctx = sample.getContext('2d');
    const frame = () => {
      ctx.clearRect(0, 0, 120, 80);
      ctx.drawImage(canvas, 0, 0, 120, 80);
      return sample.toDataURL();
    };
    const before = frame();
    await new Promise((resolve) => setTimeout(resolve, 160));
    return before !== frame();
  });
}

test('weather follows the scene and freezes during settings, hidden UI and reduced motion', async ({
  page,
}) => {
  await boot(page, 's14', { settings: { motion: false } });
  await expect(page.locator('body')).toHaveAttribute('data-atmosphere', 'rain');
  await expect.poll(() => moving(page)).toBe(true);
  await page.locator('#settings').click();
  expect(await moving(page)).toBe(false);
  await page.locator('#setting-motion').check();
  await page.locator('#modal-close').click();
  expect(await moving(page)).toBe(false);
  await page.locator('#settings').click();
  await page.locator('#setting-motion').uncheck();
  await page.locator('#modal-close').click();
  await next(page, 's15');
  await page.locator('#hide-ui').click();
  expect(await moving(page)).toBe(false);
  await page.keyboard.press('Escape');
  await expect.poll(() => moving(page)).toBe(true);
  await next(page, 's16');
  await expect(page.locator('body')).toHaveAttribute('data-atmosphere', 'field');
  await page.locator('#back').click();
  await current(page, 's15');
  await expect(page.locator('body')).toHaveAttribute('data-atmosphere', 'rain');
  await expect(page.locator('#atmosphere canvas')).toHaveCount(1);
});

test('welcome sky and pixel text can be skipped, rewound and left with a full-length name', async ({
  page,
}) => {
  const name = '九月从很远的地方来报到的一位同学';
  await boot(page, 's8', { settings: { motion: false }, data: save('s8', { name }) });
  const cinematic = page.locator('#cinematic');
  await expect(cinematic.locator('.cinematic-letter canvas')).toHaveCount(4);
  await cinematic.evaluate((overlay) => {
    if (!overlay.classList.contains('finished')) overlay.click();
    overlay.click();
  });
  await current(page, 's9');
  await expect(cinematic.locator('#atmosphere')).toBeVisible();
  await cinematic.click();
  await expect(cinematic).toHaveClass(/finished/);
  await expect(cinematic.locator('.cinematic-heading')).toHaveText('欢迎' + name + '入学');
  const layout = await cinematic.evaluate((overlay) => ({
    skyline: getComputedStyle(overlay, '::after').backgroundImage,
    title: overlay.querySelector('.cinematic-heading').getBoundingClientRect().toJSON(),
    hint: overlay.querySelector('small').getBoundingClientRect().top,
    note: overlay.querySelector('p').getBoundingClientRect().bottom,
  }));
  expect(layout.skyline).toMatch(/campus-skyline\.[a-f0-9]{12}\.svg/);
  expect(layout.title.left).toBeGreaterThanOrEqual(0);
  expect(layout.title.right).toBeLessThanOrEqual(page.viewportSize().width);
  expect(layout.title.top).toBeGreaterThanOrEqual(0);
  expect(layout.note).toBeLessThan(layout.hint);
  await cinematic.click();
  await current(page, 's11');
  await expect(page.locator('#app > #atmosphere')).toBeVisible();
  await page.locator('#back').click();
  await current(page, 's9');
  await expect(cinematic.locator('#atmosphere')).toHaveCount(1);
});

test('the complete course warning stays on screen after a skip', async ({ page }) => {
  await boot(page, 'courses', { settings: { motion: false } });
  await page.locator('#cinematic').click();
  await expect(page.locator('#cinematic')).toHaveClass(/finished/);
  const heading = await page.locator('.cinematic-heading').boundingBox();
  expect(heading.x).toBeGreaterThan(0);
  expect(heading.x + heading.width).toBeLessThan(page.viewportSize().width);
  await expect(page.locator('#atmosphere')).toBeHidden();
  await page.locator('#cinematic').click();
  await current(page, 's25');
});

test('the meeting sign, portrait and location remain separate at small sizes', async ({
  page,
}, info) => {
  const sizes = { desktop: [1280, 720], phone: [360, 640], landscape: [568, 320] };
  const [width, height] = sizes[info.project.name];
  await page.setViewportSize({ width, height });
  await boot(page, 's82');
  await expect(page.locator('#character')).toHaveClass(/is-visible/);
  await expect(page.locator('.meeting-card')).toBeVisible();
  const overlaps = await page.evaluate(() => {
    const bounds = (selector) => document.querySelector(selector).getBoundingClientRect();
    const intersects = (a, b) =>
      a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    const portrait = bounds('#character');
    const sign = bounds('.meeting-card');
    return {
      portraitLocation: intersects(portrait, bounds('.location-label')),
      portraitSign: intersects(portrait, sign),
      signDialogue: intersects(sign, bounds('#dialogue')),
      signChapter: intersects(sign, bounds('.chapter-ribbon')),
    };
  });
  expect(overlaps).toEqual({
    portraitLocation: false,
    portraitSign: false,
    signDialogue: false,
    signChapter: false,
  });
});
