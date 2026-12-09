import { expect, test, type Page } from '@playwright/test';

interface StoredObject {
  id: string;
  name: string;
  type: 'text' | 'shape' | 'image' | 'mindmap';
  x: number;
  y: number;
  width: number;
  height: number;
  locked: boolean;
  hidden: boolean;
  text?: string;
  src?: string;
  focusX?: number;
  focusY?: number;
  shape?: string;
  direction?: string;
  label?: string;
  map?: StoredMindmapData;
  style?: {
    listStyle?: 'none' | 'bullet' | 'number';
    padding?: number;
    autoHeight?: boolean;
  };
}

interface StoredMindmapNode {
  id: string;
  parentId: string | null;
  text: string;
  note: string;
  color: string;
  collapsed: boolean;
}

interface StoredMindmapData {
  rootId: string;
  direction: 'both' | 'right';
  nodes: StoredMindmapNode[];
}

interface StoredFrame {
  id: string;
  name: string;
  mode?: 'page' | 'camera';
  x: number;
  y: number;
  width: number;
  height: number;
  clipContent?: boolean;
}

type StoredTarget =
  | { type: 'frame'; frameId: string }
  | { type: 'object'; objectId: string }
  | { type: 'rect'; x: number; y: number; width: number; height: number };

interface StoredPathStep {
  id: string;
  target: StoredTarget;
  duration: number;
  easing: string;
  dip: number;
  padding: number;
  notes: string;
}

interface StoredProject {
  version?: number;
  objects: StoredObject[];
  frames?: StoredFrame[];
  path?: StoredPathStep[];
}

const FOCUS_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=',
  'base64',
);

function layerRow(page: Page, name: string) {
  return page
    .locator('.layer-item')
    .filter({
      has: page
        .locator('strong')
        .filter({ hasText: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`) }),
    })
    .first();
}

interface StoredSnapshot {
  id: string;
  projectId: string;
  createdAt: string;
  project: StoredProject;
}

async function readStoredProject(page: Page, id: string): Promise<StoredProject> {
  return page.evaluate(async (projectId) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('jiemu.local');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    });

    try {
      return await new Promise<StoredProject>((resolve, reject) => {
        const transaction = database.transaction('projects', 'readonly');
        const request = transaction.objectStore('projects').get(projectId);
        request.onsuccess = () => {
          const record = request.result as { project?: StoredProject } | undefined;
          resolve(record?.project ?? ({} as StoredProject));
        };
        request.onerror = () => reject(request.error ?? new Error('无法读取项目'));
      });
    } finally {
      database.close();
    }
  }, id);
}

async function readStoredSnapshots(page: Page, projectId: string): Promise<StoredSnapshot[]> {
  return page.evaluate(async (id) => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('jiemu.local');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    });

    try {
      return await new Promise<StoredSnapshot[]>((resolve, reject) => {
        const transaction = database.transaction('snapshots', 'readonly');
        const request = transaction.objectStore('snapshots').index('byProject').getAll(id);
        request.onsuccess = () => resolve(request.result as StoredSnapshot[]);
        request.onerror = () => reject(request.error ?? new Error('无法读取快照'));
      });
    } finally {
      database.close();
    }
  }, projectId);
}

async function readStoredMeta(page: Page): Promise<Record<string, string>> {
  return page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('jiemu.local');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    });

    try {
      const records = await new Promise<Array<{ key: string; value: string }>>((resolve, reject) => {
        const transaction = database.transaction('meta', 'readonly');
        const request = transaction.objectStore('meta').getAll();
        request.onsuccess = () => resolve(request.result as Array<{ key: string; value: string }>);
        request.onerror = () => reject(request.error ?? new Error('无法读取元数据'));
      });
      return Object.fromEntries(records.map((record) => [record.key, record.value]));
    } finally {
      database.close();
    }
  });
}

async function clearLocalData(page: Page): Promise<void> {
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('jiemu.local');
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains('projects')) {
          db.createObjectStore('projects', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('snapshots')) {
          const snapshots = db.createObjectStore('snapshots', { keyPath: 'id' });
          snapshots.createIndex('byProject', 'projectId', { unique: false });
        }
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta', { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    });

    try {
      await new Promise<void>((resolve, reject) => {
        const transaction = database.transaction(
          ['projects', 'snapshots', 'meta'],
          'readwrite',
        );
        transaction.objectStore('projects').clear();
        transaction.objectStore('snapshots').clear();
        transaction.objectStore('meta').clear();
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error ?? new Error('清空数据库失败'));
        transaction.onabort = () => reject(transaction.error ?? new Error('清空数据库已取消'));
      });
    } finally {
      database.close();
    }

    localStorage.clear();
  });
}

test('v0.2 multi-select, align, layers and marquee', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);

  const total = await page.locator('.scene-object').count();
  expect(total).toBeGreaterThanOrEqual(3);

  // Multi-select through the keyboard, then align left.
  await page.keyboard.press('Control+a');
  await expect(page.locator('.canvas-chip')).toContainText(`已选 ${total}`);
  await expect(page.locator('.selection-overlay--member')).toHaveCount(total);
  await expect(page.locator('.inspector__title').first()).toContainText(`已选 ${total} 个对象`);

  await page.getByRole('button', { name: '左对齐' }).click();
  await expect
    .poll(async () => new Set((await project()).objects.map((object) => object.x)).size)
    .toBe(1);

  await page.keyboard.press('Control+z');
  await expect
    .poll(async () => new Set((await project()).objects.map((object) => object.x)).size)
    .toBeGreaterThan(1);

  // Layers tab can hide and restore an object.
  await page.getByRole('tab', { name: '图层' }).click();
  await expect(page.locator('.layer-item')).toHaveCount(total);

  const firstLayer = page.locator('.layer-item').first();
  const firstName = (await firstLayer.locator('strong').innerText()).trim();
  await firstLayer.locator('.layer-item__main').click();
  await firstLayer.getByRole('button', { name: `隐藏 ${firstName}` }).click();
  await expect(page.locator('.scene-object')).toHaveCount(total - 1);
  await expect
    .poll(async () => (await project()).objects.find((object) => object.name === firstName)?.hidden)
    .toBe(true);

  await page.locator('.layer-item').first().getByRole('button', { name: `显示 ${firstName}` }).click();
  await expect(page.locator('.scene-object')).toHaveCount(total);

  // Marquee selection from empty canvas.
  await page.getByRole('tab', { name: '镜头' }).click();
  await page.keyboard.press('Escape');
  const stage = await page.locator('.canvas-stage').boundingBox();
  expect(stage).not.toBeNull();
  await page.mouse.move(stage!.x + 30, stage!.y + 40);
  await page.mouse.down();
  await page.mouse.move(stage!.x + 360, stage!.y + 320, { steps: 10 });
  await expect(page.locator('.marquee-box')).toHaveCount(1);
  await page.mouse.move(stage!.x + 640, stage!.y + 540, { steps: 10 });
  await page.mouse.up();
  await expect(page.locator('.canvas-chip')).toContainText('已选');

  expect(errors).toEqual([]);
});

test('v0.2 text lists, auto height and image focus', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);

  const initial = await project();
  const textObject = initial.objects.find((object) => object.type === 'text');
  expect(textObject).toBeTruthy();

  await page.getByRole('tab', { name: '图层' }).click();
  await layerRow(page, textObject!.name).locator('.layer-item__main').click();
  await expect(page.locator('.inspector__title').first()).toContainText(textObject!.name);

  const textarea = page.getByRole('textbox', { name: '文本内容' });
  await textarea.fill('第一行\n第二行\n第三行');
  await textarea.press('Control+Enter');

  await page.getByRole('button', { name: '• 项目符号' }).click();
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === textObject!.id)?.style?.listStyle,
    )
    .toBe('bullet');
  await expect(
    page.locator(`[data-object-id="${textObject!.id}"] .scene-text__line`),
  ).toHaveCount(3);
  await expect(
    page.locator(`[data-object-id="${textObject!.id}"] .scene-text__marker`),
  ).toHaveText(['•', '•', '•']);

  const paddingField = page.getByRole('textbox', { name: '文本内边距' });
  await paddingField.fill('24');
  await paddingField.press('Enter');
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === textObject!.id)?.style?.padding,
    )
    .toBe(24);
  await expect(
    page.locator(`[data-object-id="${textObject!.id}"] .scene-text`),
  ).toHaveCSS('padding', '24px');

  const heightBefore = (await project()).objects.find(
    (object) => object.id === textObject!.id,
  )!.height;
  await page.getByRole('switch', { name: '文本自动高度' }).click();
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === textObject!.id)?.height,
    )
    .toBeGreaterThan(heightBefore + 20);
  const grownHeight = (await project()).objects.find(
    (object) => object.id === textObject!.id,
  )!.height;

  await textarea.fill('只剩一行');
  await textarea.press('Control+Enter');
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === textObject!.id)?.height,
    )
    .toBeLessThan(grownHeight);

  // Image focus persists in the inspector and in the rendered object-position.
  await page.locator('.tool-rail input[type=file]').setInputFiles({
    name: 'focus-sample.png',
    mimeType: 'image/png',
    buffer: FOCUS_PNG,
  });
  await expect(page.locator('.inspector__title').first()).toContainText('focus-sample');
  await expect
    .poll(async () => (await project()).objects.some((object) => object.type === 'image'))
    .toBe(true);
  const imageObject = (await project()).objects.find((object) => object.type === 'image')!;

  const setRange = async (label: string, value: number) => {
    await page.locator(`input[aria-label="${label}"]`).evaluate((element, next) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
      setter.call(element, String(next));
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
    }, value);
  };

  await setRange('图片焦点 X', 20);
  await setRange('图片焦点 Y', 80);
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === imageObject.id)?.focusX,
    )
    .toBe(0.2);
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === imageObject.id)?.focusY,
    )
    .toBe(0.8);
  await expect(page.locator(`[data-object-id="${imageObject.id}"] img`)).toHaveCSS(
    'object-position',
    '20% 80%',
  );

  await page.reload();
  await expect(page.locator('.scene-object').first()).toBeVisible();
  await page.getByRole('tab', { name: '图层' }).click();
  await layerRow(page, imageObject.name).locator('.layer-item__main').click();
  await expect(page.locator('input[aria-label="图片焦点 X"]')).toHaveValue('20');
  await expect(page.locator('input[aria-label="图片焦点 Y"]')).toHaveValue('80');
  await expect(page.locator(`[data-object-id="${imageObject.id}"] img`)).toHaveCSS(
    'object-position',
    '20% 80%',
  );
  await expect(
    page.locator(`[data-object-id="${textObject!.id}"] .scene-text`),
  ).toHaveCSS('padding', '24px');

  // The home thumbnail uses ScenePreview; list markers must stack there too.
  await page.goto('/');
  const previewCard = page
    .locator('.project-card')
    .filter({ hasText: '未命名演示' })
    .first();
  await expect(previewCard).toBeVisible();
  await expect(previewCard.locator('.scene-text__line')).toHaveCount(1);
  await expect(previewCard.locator('.scene-text__marker').first()).toHaveText('•');

  expect(errors).toEqual([]);
});

test('legacy awes.* storage migrates into IndexedDB without losing projects', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  await page.waitForTimeout(900);
  const legacyProject = await readStoredProject(page, projectId);
  expect(legacyProject.objects.length).toBeGreaterThan(0);
  expect(legacyProject.frames?.length ?? 0).toBeGreaterThan(0);

  await page.goto('/');
  await expect(
    page
      .locator('.project-card:not(.project-card--new)')
      .filter({ hasText: '未命名演示' }),
  ).toHaveCount(1);

  // Wipe the new database and leave only the v0.1/v0.2 localStorage format.
  await clearLocalData(page);
  await page.evaluate(
    ({ id, project }) => {
      localStorage.setItem(`awes.project.${id}`, JSON.stringify(project));
      localStorage.setItem('awes.projects.v1', JSON.stringify([]));
      localStorage.setItem('awes.seeded.v1', '1');
    },
    { id: projectId, project: legacyProject },
  );

  await page.reload();
  const migratedCard = page.locator('.project-card:not(.project-card--new)');
  await expect(migratedCard).toHaveCount(1);
  await expect(migratedCard).toContainText('未命名演示');

  const migrated = await readStoredProject(page, projectId);
  expect(migrated.id).toBe(legacyProject.id);
  expect(migrated.title).toBe(legacyProject.title);
  expect(migrated.objects).toHaveLength(legacyProject.objects.length);
  expect(migrated.frames).toHaveLength(legacyProject.frames!.length);

  const storage = await page.evaluate(
    (id) => ({
      legacyProject: localStorage.getItem(`awes.project.${id}`),
      legacyIndex: localStorage.getItem('awes.projects.v1'),
      legacySeed: localStorage.getItem('awes.seeded.v1'),
      newProject: localStorage.getItem(`jiemu.project.${id}`),
      newIndex: localStorage.getItem('jiemu.projects.v1'),
      newSeed: localStorage.getItem('jiemu.seeded.v1'),
    }),
    projectId,
  );
  expect(storage.legacyProject).toBeNull();
  expect(storage.legacyIndex).toBeNull();
  expect(storage.legacySeed).toBeNull();
  expect(storage.newProject).toBeNull();
  expect(storage.newIndex).toBeNull();
  expect(storage.newSeed).toBeNull();

  const meta = await readStoredMeta(page);
  expect(meta['localStorage.migrated.v1']).toBe('1');
  expect(meta['workspace.seeded.v1']).toBe('1');

  await migratedCard.locator('.project-card__preview').click();
  await page.waitForURL(/\/editor\//);
  await expect(page.locator('.scene-object').first()).toBeVisible();

  expect(errors).toEqual([]);
});

test('local history snapshots can restore an earlier version', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();

  // The first autosave keeps a snapshot of the pristine document.
  await expect
    .poll(async () => (await readStoredSnapshots(page, projectId)).length)
    .toBeGreaterThan(0);

  const titleInput = page.getByRole('textbox', { name: '演示标题' });
  await titleInput.fill('历史版本测试');
  await titleInput.press('Enter');
  await expect
    .poll(async () => (await readStoredProject(page, projectId)).title)
    .toBe('历史版本测试');

  await page.getByRole('button', { name: '文件' }).click();
  await page.getByRole('menuitem', { name: '历史版本' }).click();

  const dialog = page.getByRole('dialog', { name: '历史版本' });
  await expect(dialog).toBeVisible();
  const rows = dialog.locator('.snapshot-row');
  await expect(rows.first()).toBeVisible();
  const snapshotCount = await rows.count();
  expect(snapshotCount).toBeGreaterThanOrEqual(1);

  // Snapshots are newest first, so the last row is the initial version.
  await expect(rows.last()).toContainText('个框架');
  await rows.last().getByRole('button', { name: '恢复' }).click();

  await expect(dialog).toBeHidden();
  await expect(titleInput).toHaveValue('未命名演示');
  await expect
    .poll(async () => (await readStoredProject(page, projectId)).title)
    .toBe('未命名演示');

  // Restoring first saves the pre-restore version, so the history grows and
  // the version we just left is still recoverable.
  await expect
    .poll(async () => (await readStoredSnapshots(page, projectId)).length)
    .toBeGreaterThan(snapshotCount);
  await expect
    .poll(async () =>
      (await readStoredSnapshots(page, projectId)).some(
        (item) => item.project.title === '历史版本测试',
      ),
    )
    .toBe(true);

  expect(errors).toEqual([]);
});

test('present and workspace navigation flush pending autosave first', async ({ page }) => {
  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();

  const titleInput = page.getByRole('textbox', { name: '演示标题' });
  const presentedTitle = `立即演示 ${Date.now()}`;
  await titleInput.fill(presentedTitle);
  await titleInput.press('Enter');

  // No 700 ms wait here: presentation must flush the pending autosave itself.
  await page.getByRole('button', { name: '演示', exact: true }).click();
  await page.waitForURL(/\/present\//);
  await expect(page.locator('.presenter')).toBeVisible();
  await expect(page.locator('.presenter__watermark')).toContainText(presentedTitle);

  await page.keyboard.press('Escape');
  await page.waitForURL(/\/editor\//);
  await expect(page.locator('.editor-header')).toBeVisible();

  const homeTitle = `立即返回 ${Date.now()}`;
  await titleInput.fill(homeTitle);
  await titleInput.press('Enter');

  // The workspace reads from IndexedDB as well; leaving must persist the title.
  await page.locator('.editor-header__home').click();
  await page.waitForURL(/\/$/);
  const card = page.locator('.project-card:not(.project-card--new)').first();
  await expect(card).toBeVisible();
  await expect(card).toContainText(homeTitle);

  // Browser back inside the SPA unmounts the editor, so its cleanup autosave
  // and the repository change event must refresh the workspace card.
  await card.locator('.project-card__preview').click();
  await page.waitForURL(new RegExp(`/editor/${projectId}$`));
  await expect(page.locator('.editor-header')).toBeVisible();
  const backTitle = `浏览器后退 ${Date.now()}`;
  await titleInput.fill(backTitle);
  await titleInput.press('Enter');
  await page.goBack();
  await page.waitForURL(/\/$/);
  await expect(card).toContainText(backTitle);
});

test('tooltips render in a fixed body layer instead of being clipped', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.project-card:not(.project-card--new)').first();
  await expect(card).toBeVisible();

  await card.locator('.project-card__play').hover();
  const tooltip = page.locator('body > .overlay-tooltip');
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toHaveText('开始演示');

  const tooltipBox = await tooltip.boundingBox();
  const viewport = page.viewportSize();
  expect(tooltipBox).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(tooltipBox!.x).toBeGreaterThanOrEqual(0);
  expect(tooltipBox!.y).toBeGreaterThanOrEqual(0);
  expect(tooltipBox!.x + tooltipBox!.width).toBeLessThanOrEqual(viewport!.width + 1);
  expect(tooltipBox!.y + tooltipBox!.height).toBeLessThanOrEqual(viewport!.height + 1);
});

test('home project card menu is not clipped by the card', async ({ page }) => {
  await page.goto('/');
  const card = page.locator('.project-card:not(.project-card--new)').first();
  await expect(card).toBeVisible();

  await card.getByRole('button', { name: '更多操作' }).click();
  const panel = page.locator('.menu__panel');
  await expect(panel).toBeVisible();

  const panelBox = await panel.boundingBox();
  const cardBox = await card.boundingBox();
  expect(panelBox).not.toBeNull();
  expect(cardBox).not.toBeNull();

  // The panel intentionally extends below the card; hit-testing proves it is
  // painted outside the card instead of being clipped by overflow: hidden.
  expect(panelBox!.y + panelBox!.height).toBeGreaterThan(cardBox!.y + cardBox!.height);
  const hitPanel = await page.evaluate(({ x, y }) => {
    return document.elementFromPoint(x, y)?.closest('.menu__panel') !== null;
  }, {
    x: panelBox!.x + panelBox!.width / 2,
    y: panelBox!.y + panelBox!.height - 6,
  });
  expect(hitPanel).toBe(true);
});

test('diagram elements support labels and arrow directions', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);

  await page.getByRole('button', { name: '图表元素' }).click();
  const library = page.getByRole('menu', { name: '图表元素' });
  await expect(library).toBeVisible();
  await expect(library.locator('.shape-library__item')).toHaveCount(11);
  await page.getByRole('menuitem', { name: '添加数据库' }).click();
  await expect
    .poll(async () =>
      (await project()).objects.some(
        (object) => object.type === 'shape' && object.shape === 'cylinder',
      ),
    )
    .toBe(true);

  const database = (await project()).objects.find(
    (object) => object.type === 'shape' && object.shape === 'cylinder',
  )!;
  expect(database.name).toMatch(/^数据库/);
  await expect(page.locator('.inspector__title').first()).toContainText('数据库');
  await expect(
    page.locator(`[data-object-id="${database!.id}"] .scene-shape-label`),
  ).toHaveText('数据库');

  const labelField = page.getByRole('textbox', { name: '形状标签' });
  await labelField.fill('订单数据库\n主库');
  await labelField.press('Control+Enter');
  await expect(
    page.locator(`[data-object-id="${database!.id}"] .scene-shape-label`),
  ).toContainText('订单数据库');
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === database!.id)?.label,
    )
    .toBe('订单数据库\n主库');

  await page.getByRole('combobox', { name: '形状类型' }).selectOption('arrow');
  await page.getByRole('button', { name: '向上' }).click();
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === database!.id)?.shape,
    )
    .toBe('arrow');
  await expect
    .poll(
      async () =>
        (await project()).objects.find((object) => object.id === database!.id)?.direction,
    )
    .toBe('up');
  await expect(
    page.locator(`[data-object-id="${database!.id}"] .scene-shape-label`),
  ).toContainText('订单数据库');

  await page.reload();
  await expect(page.locator('.scene-object').first()).toBeVisible();
  await expect(
    page.locator(`[data-object-id="${database!.id}"] .scene-shape-label`),
  ).toContainText('订单数据库');

  expect(errors).toEqual([]);
});

test('v0.2 frame clipping, equal spacing and minimap navigation', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);
  const frame = (await project()).frames![0]!;

  // Frame clipping is opt-in and wraps the frame's objects.
  await page.locator('.path-item__main').first().click();
  await expect(page.locator('.inspector__title').first()).toContainText(frame.name);
  const clipToggle = page.getByRole('switch', { name: '裁剪框架内容' });
  await expect(clipToggle).toHaveAttribute('aria-checked', 'false');
  await clipToggle.click();
  await expect(clipToggle).toHaveAttribute('aria-checked', 'true');
  await expect(
    page.locator(`.frame-clip[data-clip-frame-id="${frame.id}"]`).first(),
  ).toBeVisible();
  await expect
    .poll(async () => (await project()).frames?.find((item) => item.id === frame.id)?.clipContent)
    .toBe(true);

  // Clicking the minimap moves the camera, and the panel can collapse.
  const minimap = page.locator('.canvas-minimap');
  const minimapMap = minimap.locator('.canvas-minimap__map');
  await expect(minimap).toBeVisible();
  await expect(minimapMap).toBeVisible();
  const viewportRect = minimap.locator('.canvas-minimap__viewport');
  const startX = Number(await viewportRect.getAttribute('x'));
  const mapBox = await minimapMap.boundingBox();
  expect(mapBox).not.toBeNull();
  await page.mouse.click(mapBox!.x + mapBox!.width * 0.25, mapBox!.y + mapBox!.height * 0.7);
  await expect
    .poll(async () => Number(await viewportRect.getAttribute('x')))
    .not.toBeCloseTo(startX, 0);

  await minimap.getByRole('button', { name: '收起小地图' }).click();
  await expect(minimapMap).toHaveCount(0);
  await minimap.getByRole('button', { name: '展开小地图' }).click();
  await expect(minimapMap).toBeVisible();

  // Equal spacing can be entered as a number for a multi-selection.
  const stage = await page.locator('.canvas-stage').boundingBox();
  expect(stage).not.toBeNull();
  await page.mouse.click(stage!.x + stage!.width - 8, stage!.y + 8);
  await page.keyboard.press('Control+a');
  await expect(page.locator('.canvas-chip')).toContainText('已选');

  const horizontalGap = page.getByRole('textbox', { name: '水平间距数值' });
  await horizontalGap.fill('40');
  await horizontalGap.press('Enter');
  await expect
    .poll(async () => {
      const objects = [...(await project()).objects].sort((a, b) => a.x - b.x);
      return objects.slice(1).every((object, index) => {
        const previous = objects[index]!;
        return Math.round(object.x - (previous.x + previous.width)) === 40;
      });
    })
    .toBe(true);

  // Presentation applies the same clipping.
  await page.getByRole('button', { name: '演示', exact: true }).click();
  await page.waitForURL(/\/present\//);
  await expect(page.locator('.presenter-stage .frame-clip').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/editor\//);

  expect(errors).toEqual([]);
});

test('editor keeps a usable layout at 1100px without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 720 });
  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await expect(page.locator('.scene-object').first()).toBeVisible();

  await expect(page.locator('.frames-panel')).toHaveCSS('width', '230px');
  await expect(page.locator('.inspector')).toHaveCSS('width', '276px');
  await expect(page.locator('.canvas-minimap')).toHaveCSS('width', '164px');
  await expect(page.locator('.canvas-minimap__map')).toHaveCSS('height', '104px');
  await expect(page.locator('.canvas-hints span')).toHaveCount(4);
  await expect(page.locator('.canvas-hints span').nth(2)).toBeHidden();

  const overflow = await page.evaluate(() => ({
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
    viewport: window.innerWidth,
  }));
  expect(overflow.document).toBeLessThanOrEqual(overflow.viewport);
  expect(overflow.body).toBeLessThanOrEqual(overflow.viewport);

  const canvasBox = await page.locator('.editor-canvas').boundingBox();
  expect(canvasBox).not.toBeNull();
  expect(canvasBox!.width).toBeGreaterThan(420);
});

test('camera frames can be drawn anywhere and stay invisible in presentation', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);

  await page.keyboard.press('f');
  await expect(page.locator('.canvas-mode-hint')).toContainText('拖拽圈出取景框');

  const stage = await page.locator('.canvas-stage').boundingBox();
  expect(stage).not.toBeNull();
  await page.mouse.move(stage!.x + 180, stage!.y + 120);
  await page.mouse.down();
  await page.mouse.move(stage!.x + 400, stage!.y + 470, { steps: 12 });
  await expect(page.locator('.frame-draft')).toHaveCount(1);
  await expect(page.locator('.frame-draft__size')).toContainText('取景框');
  await page.mouse.up();

  await expect(page.locator('.canvas-mode-hint')).toHaveCount(0);
  await expect(page.locator('.frame-block[data-frame-mode="camera"]')).toHaveCount(1);
  await expect(page.locator('.canvas-chip')).toContainText('1 个取景');
  await expect(page.locator('.path-item--camera')).toHaveCount(1);
  await expect
    .poll(async () => (await project()).frames?.filter((frame) => frame.mode === 'camera').length)
    .toBe(1);

  const drawnCamera = (await project()).frames!.find((frame) => frame.mode === 'camera')!;
  expect(drawnCamera.width / drawnCamera.height).toBeLessThan(1);

  await page.keyboard.press('Control+a');
  await expect(page.locator('.canvas-chip')).toContainText('已选');

  await page.keyboard.press('c');
  await expect
    .poll(async () => (await project()).frames?.filter((frame) => frame.mode === 'camera').length)
    .toBe(2);
  await expect(page.locator('.frame-block[data-frame-mode="camera"]')).toHaveCount(2);
  await expect(page.locator('.path-item--camera')).toHaveCount(2);
  await expect(page.locator('.inspector__title').first()).toContainText('镜头');

  const fromSelection = (await project()).frames!.filter(
    (frame) => frame.mode === 'camera',
  ).at(-1)!;
  const object = (await project()).objects[0]!;
  expect(fromSelection.x).toBeLessThan(object.x);
  expect(fromSelection.y).toBeLessThan(object.y);
  expect(fromSelection.x + fromSelection.width).toBeGreaterThan(object.x + object.width);
  expect(fromSelection.y + fromSelection.height).toBeGreaterThan(object.y + object.height);

  await page.getByRole('button', { name: '试飞这一站' }).click();
  await page.waitForTimeout(1200);

  await page.goto(`/present/${projectId}`);
  await expect(page.locator('.presenter')).toBeVisible();
  const pageFrames = (await project()).frames!.filter((frame) => frame.mode !== 'camera');
  await expect(page.locator('.presenter-frame')).toHaveCount(pageFrames.length);
  await expect(page.locator('.presenter-stage')).not.toContainText('取景');

  expect(errors).toEqual([]);
});

test('v0.3 object stops, editor preview and speaker notes', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);
  const initial = await project();
  expect(initial.version).toBe(2);
  const pathLength = initial.path?.length ?? 0;
  const target = initial.objects.find((object) => object.type === 'text') ?? initial.objects[0]!;

  // Double-click adds an object stop instead of entering text editing.
  const node = page.locator(`.scene-object[data-object-id="${target.id}"]`);
  await expect(node).toBeVisible();
  await node.dblclick();

  await expect(page.locator('.editor-preview-bar')).toBeVisible();
  await expect(page.locator('.path-item--object')).toHaveCount(1);
  await expect(page.locator('.canvas-object.is-text-editing')).toHaveCount(0);
  await expect
    .poll(async () => (await project()).path?.length ?? 0)
    .toBe(pathLength + 1);

  const objectStep = (await project()).path!.find((step) => step.target.type === 'object');
  expect(objectStep).toBeTruthy();
  expect(objectStep!.target).toEqual({ type: 'object', objectId: target.id });
  expect(objectStep!.padding).toBeGreaterThan(0);

  // Speaker notes belong to the step and save through the normal autosave.
  const notes = page.getByRole('textbox', { name: '演讲者备注' });
  await notes.fill('这里强调核心结论，停顿两秒。');
  await notes.press('Control+Enter');
  await expect
    .poll(async () => {
      const steps = (await project()).path ?? [];
      return steps.find((step) => step.id === objectStep!.id)?.notes;
    })
    .toBe('这里强调核心结论，停顿两秒。');

  // The preview strip can scrub to any stop.
  const range = page.getByRole('slider', { name: '镜头进度' });
  await range.focus();
  await page.keyboard.press('Home');
  await expect(page.locator('.editor-preview-bar__label')).toContainText('第 1 /');
  await page.keyboard.press('End');
  await expect(page.locator('.editor-preview-bar__label')).toContainText(
    `第 ${pathLength + 1} /`,
  );

  // Notes never show on the audience stage until the presenter presses N.
  await page.getByRole('button', { name: '演示', exact: true }).click();
  await page.waitForURL(/\/present\//);
  await expect(page.locator('.presenter-controls')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('.presenter-controls__counter strong')).toHaveText(
    String(pathLength + 1),
  );
  await page.waitForTimeout(900);
  await expect(page.locator('.presenter-notes')).toHaveCount(0);
  await page.keyboard.press('n');
  await expect(page.locator('.presenter-notes')).toBeVisible();
  await expect(page.locator('.presenter-notes')).toContainText('这里强调核心结论');
  await page.keyboard.press('n');
  await expect(page.locator('.presenter-notes')).toHaveCount(0);

  expect(errors).toEqual([]);
});

test('v0.3 mind map mode creates, organizes and persists branches', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));

  await page.goto('/');
  await page.locator('.home-nav__actions .btn--primary').click();
  await page.waitForURL(/\/editor\//);
  await page.waitForTimeout(900);

  const projectId = page.url().split('/editor/')[1]!;
  await expect(page.locator('.scene-object').first()).toBeVisible();
  const project = async (): Promise<StoredProject> => readStoredProject(page, projectId);
  const mindmapObject = async () =>
    (await project()).objects.find((object) => object.type === 'mindmap');

  // M creates a two-sided map and opens the full-screen editor.
  await page.keyboard.press('m');
  await expect(page.locator('.mindmap-editor')).toBeVisible();
  await expect(page.locator('.mindmap-node')).toHaveCount(4);
  await expect(page.locator('.mindmap-node.is-root')).toContainText('核心主题');
  await expect.poll(async () => Boolean(await mindmapObject())).toBe(true);

  const created = (await mindmapObject())!;
  expect(created.map!.nodes).toHaveLength(4);

  // Tab adds a child and starts inline editing.
  await page.keyboard.press('Tab');
  const inlineEditor = page.locator('.mindmap-node.is-editing textarea');
  await expect(inlineEditor).toBeVisible();
  await inlineEditor.fill('市场分析');
  await inlineEditor.press('Enter');
  const marketNode = page.locator('.mindmap-node').filter({ hasText: '市场分析' }).first();
  await expect(marketNode).toBeVisible();
  await expect
    .poll(async () =>
      (await mindmapObject())!.map!.nodes.find((node) => node.text === '市场分析')?.parentId,
    )
    .toBe(created.map!.rootId);

  // Enter creates a sibling for the selected branch.
  await page.keyboard.press('Enter');
  await expect(inlineEditor).toBeVisible();
  await inlineEditor.fill('用户研究');
  await inlineEditor.press('Enter');
  await expect(
    page.locator('.mindmap-node').filter({ hasText: '用户研究' }).first(),
  ).toBeVisible();

  // Add a grandchild, collapse its parent, then recolor the whole branch.
  await marketNode.click();
  await page.keyboard.press('Tab');
  await expect(inlineEditor).toBeVisible();
  await inlineEditor.fill('竞品');
  await inlineEditor.press('Enter');
  const rivalNode = page.locator('.mindmap-node').filter({ hasText: '竞品' }).first();
  await expect(rivalNode).toBeVisible();

  await marketNode.click();
  await page.getByRole('button', { name: '折叠 1 个子主题' }).click();
  await expect(rivalNode).toHaveCount(0);
  await expect
    .poll(async () =>
      (await mindmapObject())!.map!.nodes.find((node) => node.text === '市场分析')?.collapsed,
    )
    .toBe(true);

  await page.getByRole('button', { name: '将分支设为 #3f7f6b' }).click();
  await expect
    .poll(async () => {
      const map = (await mindmapObject())!.map!;
      return map.nodes.find((node) => node.text === '竞品')?.color;
    })
    .toBe('#3f7f6b');

  await page.getByRole('button', { name: '展开 1 个隐藏主题' }).click();
  await expect(rivalNode).toBeVisible();
  await rivalNode.click();

  // Notes commit on blur and stay out of the canvas node.
  const noteField = page.getByRole('textbox', { name: '节点备注' });
  await noteField.fill('竞品的差异点');
  await page.keyboard.press('Tab');
  await expect
    .poll(async () =>
      (await mindmapObject())!.map!.nodes.find((node) => node.text === '竞品')?.note,
    )
    .toBe('竞品的差异点');

  // Direction is a map-level layout choice.
  await page
    .locator('.mindmap-editor')
    .getByRole('button', { name: '向右展开' })
    .click();
  await expect.poll(async () => (await mindmapObject())!.map!.direction).toBe('right');

  // Dragging a node onto another node changes its parent.
  await rivalNode.dragTo(page.locator('.mindmap-node.is-root'));
  await expect
    .poll(async () =>
      (await mindmapObject())!.map!.nodes.find((node) => node.text === '竞品')?.parentId,
    )
    .toBe(created.map!.rootId);

  // Back to canvas: the same tree renders statically and can reopen.
  await page.getByRole('button', { name: '返回画布' }).click();
  await expect(page.locator('.mindmap-editor')).toHaveCount(0);
  const canvasMindmap = page.locator(`[data-object-id="${created.id}"] .scene-mindmap`);
  await expect(canvasMindmap).toBeVisible();
  await expect(canvasMindmap).toContainText('市场分析');
  await canvasMindmap.dblclick();
  await expect(page.locator('.mindmap-editor')).toBeVisible();
  await page.getByRole('button', { name: '返回画布' }).click();

  // A mind map is a normal path target.
  await expect(page.locator('.inspector__title').first()).toContainText('脑图 1');
  await page.getByRole('button', { name: '将对象加入路径' }).click();
  await expect
    .poll(async () =>
      (await project()).path?.some(
        (step) => step.target.type === 'object' && step.target.objectId === created.id,
      ),
    )
    .toBe(true);

  // Presentation renders the mind map at its object stop.
  await page.getByRole('button', { name: '演示', exact: true }).click();
  await page.waitForURL(/\/present\//);
  await expect(page.locator('.presenter')).toBeVisible();
  await page.keyboard.press('End');
  await expect(page.locator('.presenter-stage .scene-mindmap')).toBeVisible();
  await expect(page.locator('.presenter-stage .scene-mindmap')).toContainText('市场分析');
  await page.keyboard.press('Escape');
  await page.waitForURL(/\/editor\//);

  // Everything survives a reload, including the tree, note and direction.
  await page.reload();
  await expect(page.locator('.scene-object').first()).toBeVisible();
  await page.getByRole('tab', { name: '脑图' }).click();
  const navItem = page.locator('.mindmap-nav__item').first();
  await expect(navItem).toContainText('脑图 1');
  await navItem.locator('.mindmap-nav__main').dblclick();
  await expect(page.locator('.mindmap-editor')).toBeVisible();
  await expect(page.locator('.mindmap-node.is-root')).toContainText('核心主题');
  await page.locator('.mindmap-node').filter({ hasText: '竞品' }).first().click();
  await expect(page.getByRole('textbox', { name: '节点备注' })).toHaveValue('竞品的差异点');

  const stored = (await mindmapObject())!;
  expect(stored.map!.direction).toBe('right');
  expect(stored.map!.nodes.find((node) => node.text === '竞品')!.parentId).toBe(
    stored.map!.rootId,
  );
  expect(stored.map!.nodes.find((node) => node.text === '市场分析')!.collapsed).toBe(false);

  // The workspace card renders the same static diagram as a thumbnail.
  await page.goto('/');
  const card = page.locator('.project-card:not(.project-card--new)').first();
  await expect(card).toBeVisible();
  await expect(card.locator('.scene-mindmap')).toHaveCount(1);
  await expect(card.locator('.scene-mindmap')).toContainText('市场分析');

  expect(errors).toEqual([]);
});
