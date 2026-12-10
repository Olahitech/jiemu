import { devices, expect, test, type Page } from '@playwright/test';

test.use({ ...devices['Pixel 7'] });

type MobileWindow = Window & {
  __fullscreenRequested?: boolean;
  __orientationLocked?: boolean;
};

async function swipeHorizontally(page: Page, direction: 'left' | 'right') {
  const box = await page.locator('.presenter').boundingBox();
  expect(box).not.toBeNull();
  const client = await page.context().newCDPSession(page);
  const y = box!.y + box!.height * 0.4;
  const startX =
    direction === 'left' ? box!.x + box!.width * 0.78 : box!.x + box!.width * 0.22;
  const endX =
    direction === 'left' ? box!.x + box!.width * 0.28 : box!.x + box!.width * 0.72;

  await client.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: startX, y, id: 1 }],
  });
  for (let step = 1; step <= 6; step += 1) {
    const x = startX + ((endX - startX) * step) / 6;
    await client.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y, id: 1 }],
    });
  }
  await client.send('Input.dispatchTouchEvent', {
    type: 'touchEnd',
    touchPoints: [],
  });
  await client.detach();
}

test('mobile presentation attempts auto landscape, then falls back to portrait', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.addInitScript(() => {
    const target = window as MobileWindow;
    target.__fullscreenRequested = false;
    target.__orientationLocked = false;

    Object.defineProperty(Element.prototype, 'requestFullscreen', {
      configurable: true,
      value: async () => {
        target.__fullscreenRequested = true;
      },
    });

    const orientation = window.screen.orientation;
    if (orientation) {
      Object.defineProperty(Object.getPrototypeOf(orientation), 'lock', {
        configurable: true,
        value: async () => {
          target.__orientationLocked = true;
        },
      });
    }
  });

  await page.goto('/');
  const card = page.locator('.project-card:not(.project-card--new)').first();
  await expect(card).toBeVisible();

  // Starting from the workspace is a user gesture; the app should request
  // fullscreen and landscape lock before the route transition.
  await card.locator('.project-card__play').click();
  await page.waitForURL(/\/present\//);
  await expect(page.locator('.presenter')).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() =>
        Boolean(
          (window as MobileWindow).__fullscreenRequested &&
            (window as MobileWindow).__orientationLocked,
        ),
      ),
    )
    .toBe(true);

  // The emulated device stays portrait, so the presenter must guide the user.
  const prompt = page.locator('.presenter-rotate');
  await expect(prompt).toBeVisible();
  await expect(prompt).toContainText('把手机横过来');
  await expect(prompt).toContainText('横屏能获得更大的演示舞台');

  await page.getByRole('button', { name: '继续竖屏观看' }).click();
  await expect(prompt).toHaveCount(0);
  const rotateButton = page.getByRole('button', { name: '横屏观看' });
  await expect(rotateButton).toBeVisible();

  // Swipe gestures drive the path without the keyboard.
  const counter = page.locator('.presenter-controls__counter strong');
  await expect(counter).toHaveText('1');
  await swipeHorizontally(page, 'left');
  await expect(counter).toHaveText('2');
  // Let the browser finish the first touch sequence before starting the next.
  await page.waitForTimeout(200);
  await swipeHorizontally(page, 'right');
  await expect(counter).toHaveText('1');

  // Rotating the device hides the portrait affordances; rotating back brings
  // the floating entry point back.
  await page.setViewportSize({ width: 915, height: 412 });
  await expect(rotateButton).toHaveCount(0);
  await page.setViewportSize({ width: 412, height: 915 });
  await expect(rotateButton).toBeVisible();
  await rotateButton.click();
  await expect(prompt).toBeVisible();

  expect(errors).toEqual([]);
});
