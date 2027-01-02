import fs from 'node:fs/promises';
import path from 'node:path';
import { expect, test } from '@playwright/test';

function attachErrorListeners(page) {
  const errors = {
    consoleErrors: [],
    pageErrors: [],
    failedResponses: [],
    requestFailures: [],
  };

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      errors.consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    errors.pageErrors.push(err?.message || String(err));
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      errors.failedResponses.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on('requestfailed', (req) => {
    errors.requestFailures.push(`${req.failure()?.errorText || 'failed'} ${req.url()}`);
  });

  return errors;
}

function assertNoRuntimeErrors(errors, context = 'test') {
  expect(errors.consoleErrors, `${context}: console.error`).toEqual([]);
  expect(errors.pageErrors, `${context}: pageerror`).toEqual([]);
  expect(errors.failedResponses, `${context}: HTTP >= 400`).toEqual([]);
  expect(errors.requestFailures, `${context}: requestfailed`).toEqual([]);
}

async function readDownloadText(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function readDownloadBuffer(download) {
  const stream = await download.createReadStream();
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

test.describe('House Studio E2E Suite', () => {
  test('full 2D drafting, catalog, persistence, export/import, and 3D WebGL workflow', async ({ page }, testInfo) => {
    const errors = attachErrorListeners(page);

    // 1. Clean load on /micro-apps/house-designer/
    await page.goto('/micro-apps/house-designer/', { waitUntil: 'networkidle' });
    await expect(page.getByTestId('topbar')).toBeVisible();
    await expect(page.getByTestId('editor-2d-svg')).toBeVisible();
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Modern Courtyard Villa');
    await expect(page.getByTestId('total-area')).toContainText('m²');
    const villaAreaText = await page.getByTestId('total-area').textContent();
    expect(parseFloat(villaAreaText)).toBeGreaterThan(100);

    // 2. Template switching (Templates modal -> Cozy City Studio, Two-Story Family Home, Modern Courtyard Villa, Blank Canvas)
    await page.getByTestId('open-templates-btn').click();
    await expect(page.getByTestId('templates-modal')).toBeVisible();
    await page.getByTestId('template-card-cozy-city-studio').click();
    await expect(page.getByTestId('templates-modal')).toBeHidden();
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Cozy City Studio');
    const studioArea = parseFloat(await page.getByTestId('total-area').textContent());
    expect(studioArea).toBeGreaterThan(35);
    expect(studioArea).toBeLessThan(60);

    await page.getByTestId('open-templates-btn').click();
    await expect(page.getByTestId('template-card-two-story-family-home')).toContainText('151.0 m²');
    await page.getByTestId('template-card-two-story-family-home').click();
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Two-Story Family Home');
    await expect(page.getByTestId('total-area')).toHaveText('151.0 m²');
    await expect(page.getByTestId('floor-tab-home-ground')).toBeVisible();
    await expect(page.getByTestId('floor-tab-home-upper')).toBeVisible();

    await page.getByTestId('open-templates-btn').click();
    await page.getByTestId('template-card-modern-courtyard-villa').click();
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Modern Courtyard Villa');

    await page.getByTestId('open-templates-btn').click();
    await page.getByTestId('template-card-blank-canvas').click();
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Untitled Floor Plan');
    await expect(page.getByTestId('total-area')).toHaveText('0.0 m²');

    // 3. Room (R) drag-to-create on Blank Canvas -> area updates live & room appears in Inspector
    await page.keyboard.press('r');
    await expect(page.getByTestId('tool-room')).toHaveAttribute('aria-pressed', 'true');

    const svgBox = await page.getByTestId('editor-2d-svg').boundingBox();
    expect(svgBox).toBeTruthy();

    const rStartX = Math.round(svgBox.x + svgBox.width * 0.28);
    const rStartY = Math.round(svgBox.y + svgBox.height * 0.25);
    const rEndX = Math.round(svgBox.x + svgBox.width * 0.72);
    const rEndY = Math.round(svgBox.y + svgBox.height * 0.75);

    await page.mouse.move(rStartX, rStartY);
    await page.mouse.down();
    await page.mouse.move(rEndX, rEndY, { steps: 10 });
    await page.mouse.up();

    await expect(page.locator('[data-wall-id]')).toHaveCount(4);
    await expect(page.locator('[data-testid^="room-list-item-"]')).toHaveCount(1);
    const drawnRoomArea = parseFloat(await page.getByTestId('total-area').textContent());
    expect(drawnRoomArea).toBeGreaterThan(10);

    // 4. Wall (W) drawing -> divide the room vertically, then Door (D) & Window (N) placement
    const wallBoxesBefore = await page.locator('[data-wall-id]').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return {
          x: r.left,
          y: r.top,
          w: r.width,
          h: r.height,
          cx: r.left + r.width / 2,
          cy: r.top + r.height / 2,
        };
      }),
    );
    // Find horizontal top wall and bottom wall
    const horizWalls = wallBoxesBefore.filter((b) => b.w > b.h * 2).sort((a, b) => a.cy - b.cy);
    expect(horizWalls.length).toBe(2);
    const topWallBox = horizWalls[0];
    const botWallBox = horizWalls[1];

    await page.keyboard.press('w');
    await expect(page.getByTestId('tool-wall')).toHaveAttribute('aria-pressed', 'true');
    // Click top wall midpoint, then click bottom wall midpoint, then Enter to finish chain
    await page.mouse.click(Math.round(topWallBox.cx), Math.round(topWallBox.cy));
    await page.mouse.move(Math.round(botWallBox.cx), Math.round(botWallBox.cy), { steps: 5 });
    await page.mouse.click(Math.round(botWallBox.cx), Math.round(botWallBox.cy));
    await page.keyboard.press('Enter');

    // T-junction split yields 2 rooms and >= 5 walls (actually 7 walls)
    await expect(page.locator('[data-testid^="room-list-item-"]')).toHaveCount(2);
    const wallCountAfterSplit = await page.locator('[data-wall-id]').count();
    expect(wallCountAfterSplit).toBeGreaterThanOrEqual(5);

    // Place Door (D) on vertical partition wall (midpoint of room)
    const partitionWall = await page.locator('[data-wall-id]').evaluateAll((els) => {
      const boxes = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
      });
      // Vertical walls sorted by cx, middle one is the partition
      const verts = boxes.filter((b) => b.h > b.w * 2).sort((a, b) => a.cx - b.cx);
      return verts[Math.floor(verts.length / 2)];
    });
    expect(partitionWall).toBeTruthy();

    await page.keyboard.press('d');
    await expect(page.getByTestId('tool-door')).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(Math.round(partitionWall.cx), Math.round(partitionWall.cy));
    await expect(page.locator('[data-opening-id]')).toHaveCount(1);

    // Place Window (N) on an exterior horizontal wall segment
    const exteriorWallForWin = await page.locator('[data-wall-id]').evaluateAll((els) => {
      const boxes = els.map((el) => {
        const r = el.getBoundingClientRect();
        return { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
      });
      const horiz = boxes.filter((b) => b.w > b.h * 2).sort((a, b) => a.cy - b.cy);
      return horiz[0];
    });
    await page.keyboard.press('n');
    await expect(page.getByTestId('tool-window')).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(Math.round(exteriorWallForWin.cx), Math.round(exteriorWallForWin.cy));
    await expect(page.locator('[data-opening-id]')).toHaveCount(2);

    // Return to Select
    await page.keyboard.press('v');
    await expect(page.getByTestId('tool-select')).toHaveAttribute('aria-pressed', 'true');

    // 5. Furniture (F) Drawer: search/filter, place item, rotate 90°, input-focus guard, delete item
    await page.keyboard.press('f');
    await expect(page.getByTestId('furniture-drawer')).toBeVisible();

    await page.getByTestId('catalog-search-input').fill('sofa');
    await expect(page.getByTestId('catalog-item-sofa-3seat')).toBeVisible();
    await expect(page.getByTestId('catalog-item-toilet')).toHaveCount(0);

    await page.getByTestId('catalog-search-input').fill('');
    await page.getByTestId('catalog-cat-bedroom').click();
    await expect(page.getByTestId('catalog-item-bed-queen')).toBeVisible();

    await page.getByTestId('place-center-bed-queen').click();
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);
    await expect(page.getByTestId('rotate-90-btn')).toBeVisible();

    await page.getByTestId('rotate-90-btn').click();
    const furnTransform = await page.locator('[data-furniture-id]').first().getAttribute('transform');
    expect(furnTransform).toContain('rotate(-90)');

    // Keyboard shortcut input-focus guard: typing shortcut letters in Plan Title must NOT switch tools or delete furniture
    const titleInput = page.getByTestId('plan-title-input');
    await titleInput.click();
    await titleInput.fill('');
    await titleInput.type('Villa w r d n f');
    await titleInput.press('Backspace');
    await titleInput.press('Enter');
    await expect(titleInput).toHaveValue('Villa w r d n');
    await expect(page.getByTestId('tool-select')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);

    // Delete placed furniture item via Inspector Delete button
    await page.getByTestId('delete-selection-btn').click();
    await expect(page.locator('[data-furniture-id]')).toHaveCount(0);

    // 6. Unit toggle (m <-> ft), Theme toggle (light <-> dark), Room name & floor finish update
    await page.getByTestId('unit-toggle').click();
    await expect(page.getByTestId('unit-toggle')).toHaveText('ft');
    await expect(page.getByTestId('total-area')).toContainText('ft²');
    await page.getByTestId('unit-toggle').click();
    await expect(page.getByTestId('unit-toggle')).toHaveText('m');
    await expect(page.getByTestId('total-area')).toContainText('m²');

    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('.studio-app')).toHaveAttribute('data-theme', 'dark');
    await page.getByTestId('theme-toggle').click();
    await expect(page.locator('.studio-app')).toHaveAttribute('data-theme', 'light');

    // Select first room in Inspector, rename with focus guard, change floor material to terrazzo
    await page.locator('[data-testid^="room-list-item-"]').first().click();
    const roomNameInput = page.getByTestId('room-name-input');
    await expect(roomNameInput).toBeVisible();
    await roomNameInput.fill('Design Studio');
    await page.getByTestId('floor-mat-terrazzo').click();
    await expect(page.getByTestId('floor-mat-terrazzo')).toHaveClass(/is-active/);
    await expect(page.getByTestId('editor-2d-svg')).toContainText('Design Studio');

    // 7. Undo / Redo & localStorage persistence across reload
    await page.getByTestId('catalog-cat-living').click();
    await page.getByTestId('place-center-sofa-3seat').click();
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);

    await page.getByTestId('undo-btn').click();
    await expect(page.locator('[data-furniture-id]')).toHaveCount(0);

    await page.getByTestId('redo-btn').click();
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);

    // Reload page and confirm persistence
    await page.reload({ waitUntil: 'networkidle' });
    await expect(page.getByTestId('plan-title-input')).toHaveValue('Villa w r d n');
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);
    await expect(page.locator('[data-opening-id]')).toHaveCount(2);
    await expect(page.getByTestId('editor-2d-svg')).toContainText('Design Studio');

    // 8. Export (.floorplan.json, 2D SVG, 2D PNG) & Re-import (plus invalid JSON error handling)
    await page.getByTestId('file-menu-btn').click();
    const [jsonDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('file-export-json').click(),
    ]);
    expect(jsonDownload.suggestedFilename()).toMatch(/\.floorplan\.json$/);
    const exportedJsonText = await readDownloadText(jsonDownload);
    const parsedExport = JSON.parse(exportedJsonText);
    expect(parsedExport.format).toBe('house-studio-plan');
    expect(parsedExport.version).toBe(1);

    await page.getByTestId('file-menu-btn').click();
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('file-export-svg').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toMatch(/\.svg$/);
    const svgText = await readDownloadText(svgDownload);
    expect(svgText).toContain('<svg');
    expect(svgText).not.toContain('var(--');

    await page.getByTestId('file-menu-btn').click();
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('file-export-png').click(),
    ]);
    expect(pngDownload.suggestedFilename()).toMatch(/\.png$/);
    const pngBuf = await readDownloadBuffer(pngDownload);
    expect(pngBuf.length).toBeGreaterThan(1000);

    // Invalid JSON import produces error toast without crashing
    const badFilePath = testInfo.outputPath('corrupt.floorplan.json');
    await fs.writeFile(badFilePath, '{not valid json', 'utf8');
    await page.getByTestId('import-file-input').setInputFiles(badFilePath);
    await expect(page.getByTestId('toast-banner')).toBeVisible();
    await expect(page.getByTestId('toast-banner')).toHaveAttribute('role', 'alert');

    // Switch to Blank Canvas, then re-import exported .floorplan.json
    await page.getByTestId('file-menu-btn').click();
    await page.getByTestId('file-new-blank').click();
    await expect(page.getByTestId('total-area')).toHaveText('0.0 m²');

    const goodFilePath = testInfo.outputPath('reimport.floorplan.json');
    await fs.writeFile(goodFilePath, exportedJsonText, 'utf8');
    await page.getByTestId('import-file-input').setInputFiles(goodFilePath);
    await expect(page.getByTestId('editor-2d-svg')).toContainText('Design Studio');
    await expect(page.locator('[data-furniture-id]')).toHaveCount(1);

    // 9. Split and 3D View verification
    await page.getByTestId('view-split').click();
    await expect(page.getByTestId('editor-2d')).toBeVisible();
    const editor3d = page.getByTestId('editor-3d');
    await expect(editor3d).toBeVisible();
    await expect(editor3d).toHaveAttribute('data-webgl-ready', 'true');

    const wallsAttr = Number(await editor3d.getAttribute('data-scene-walls'));
    const roomsAttr = Number(await editor3d.getAttribute('data-scene-rooms'));
    const openingsAttr = Number(await editor3d.getAttribute('data-scene-openings'));
    const furnAttrBefore = Number(await editor3d.getAttribute('data-scene-furniture'));

    expect(wallsAttr).toBeGreaterThanOrEqual(5);
    expect(roomsAttr).toBe(2);
    expect(openingsAttr).toBe(2);
    expect(furnAttrBefore).toBe(1);

    // Add a furniture item in Split mode -> verify 3D telemetry updates live
    await page.keyboard.press('f');
    await expect(page.getByTestId('furniture-drawer')).toBeVisible();
    await page.getByTestId('place-center-coffee-table').click();
    await expect(editor3d).toHaveAttribute('data-scene-furniture', String(furnAttrBefore + 1));

    // Switch to full 3D View while FurnitureDrawer is open -> auto-closes drawer so cam-iso is unobstructed
    await page.getByTestId('view-3d').click();
    await expect(editor3d).toBeVisible();
    await expect(page.getByTestId('furniture-drawer')).toBeHidden();
    const desktopHudBox = await page.getByTestId('cam-iso').locator('..').boundingBox();
    expect(desktopHudBox).toBeTruthy();
    expect(desktopHudBox.height).toBeLessThanOrEqual(52);

    // Wait a couple animation frames for WebGL render and verify non-blank pixel variance
    const canvasPixelCheck = await page.evaluate(async () => {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const canvas = document.querySelector('[data-testid="editor-3d"] canvas');
      if (!canvas) return { ok: false, reason: 'missing canvas' };
      const w = canvas.width;
      const h = canvas.height;
      if (w < 10 || h < 10) return { ok: false, reason: `tiny canvas ${w}x${h}` };

      const off = document.createElement('canvas');
      off.width = 64;
      off.height = 64;
      const ctx = off.getContext('2d');
      ctx.drawImage(canvas, 0, 0, 64, 64);
      const data = ctx.getImageData(0, 0, 64, 64).data;

      let nonZeroAlpha = 0;
      const firstR = data[0];
      const firstG = data[1];
      const firstB = data[2];
      let distinctPixels = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 0) nonZeroAlpha += 1;
        if (
          Math.abs(data[i] - firstR) > 6
          || Math.abs(data[i + 1] - firstG) > 6
          || Math.abs(data[i + 2] - firstB) > 6
        ) {
          distinctPixels += 1;
        }
      }
      return { ok: nonZeroAlpha > 0 && distinctPixels > 20, nonZeroAlpha, distinctPixels, w, h };
    });
    expect(canvasPixelCheck.ok, JSON.stringify(canvasPixelCheck)).toBe(true);

    // 3D HUD toggles & presets
    await page.getByTestId('toggle-cutaway').click();
    await expect(page.getByTestId('toggle-cutaway')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('toggle-roof').click();
    await expect(page.getByTestId('toggle-roof')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('toggle-all-floors').click();
    await expect(page.getByTestId('toggle-all-floors')).toHaveAttribute('aria-pressed', 'false');

    await page.getByTestId('cam-top').click();
    await page.getByTestId('cam-eye').click();
    await page.getByTestId('cam-iso').click();
    await page.getByTestId('cam-reset').click();

    await page.getByTestId('lighting-golden').click();
    await expect(page.getByTestId('lighting-golden')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('lighting-studio').click();
    await expect(page.getByTestId('lighting-studio')).toHaveAttribute('aria-pressed', 'true');
    await page.getByTestId('lighting-daylight').click();
    await expect(page.getByTestId('lighting-daylight')).toHaveAttribute('aria-pressed', 'true');

    // First-Person Walkthrough mode verification
    await page.getByTestId('cam-walk').click();
    await expect(editor3d).toHaveAttribute('data-walk-mode', 'true');
    await expect(page.getByTestId('walk-location-pill')).toBeVisible();
    await expect(page.getByTestId('walk-minimap')).toBeVisible();
    await page.keyboard.down('KeyW');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyW');
    await page.getByTestId('exit-walk-btn').click();
    await expect(editor3d).toHaveAttribute('data-walk-mode', 'false');

    assertNoRuntimeErrors(errors, 'Full workflow');
  });

  test('responsive viewports (desktop 1440x900, tablet 768x1024, mobile 390x844) have zero overflow and accessible controls', async ({ page }) => {
    const errors = attachErrorListeners(page);

    const viewports = [
      { name: 'desktop', width: 1440, height: 900 },
      { name: 'tablet', width: 768, height: 1024 },
      { name: 'mobile', width: 390, height: 844 },
    ];

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/micro-apps/house-designer/', { waitUntil: 'networkidle' });

      await expect(page.getByTestId('topbar')).toBeVisible();
      await expect(page.getByTestId('tooldock')).toBeVisible();
      await expect(page.getByTestId('editor-2d-svg')).toBeVisible();

      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(
        overflow.scrollWidth,
        `${vp.name} horizontal overflow: ${overflow.scrollWidth} > ${overflow.innerWidth}`,
      ).toBeLessThanOrEqual(overflow.innerWidth);

      // Verify layout invariants & Inspector/Catalog toggles per viewport
      if (vp.name === 'tablet') {
        const fileBox = await page.getByTestId('file-menu-btn').boundingBox();
        const undoBox = await page.getByTestId('undo-btn').boundingBox();
        expect(fileBox && undoBox).toBeTruthy();
        expect(fileBox.x + fileBox.width).toBeLessThanOrEqual(undoBox.x + 1);
      }

      if (vp.name === 'mobile') {
        const dockBox = await page.getByTestId('tooldock').boundingBox();
        expect(dockBox).toBeTruthy();
        expect(dockBox.y).toBeGreaterThan(700);

        await page.getByTestId('mobile-layers-btn').click();
        await expect(page.getByTestId('mobile-layers-popover')).toBeVisible();
        const layersBox = await page.getByTestId('mobile-layers-popover').boundingBox();
        expect(layersBox).toBeTruthy();
        expect(layersBox.y).toBeGreaterThanOrEqual(0);
        await page.getByTestId('mobile-layers-btn').click();
      }

      if (vp.width < 1024) {
        await page.getByTestId('inspector-toggle').click();
        await expect(page.getByTestId('inspector-panel')).toBeVisible();
        await page.getByTestId('close-inspector-btn').click();
        await expect(page.getByTestId('inspector-panel')).toBeHidden();
      } else {
        await expect(page.getByTestId('inspector-panel')).toBeVisible();
      }

      // Switch to 3D and verify WebGL ready & zero overflow
      await page.getByTestId('view-3d').click();
      await expect(page.getByTestId('editor-3d')).toHaveAttribute('data-webgl-ready', 'true');
      if (vp.name === 'mobile') {
        const mobileHudBox = await page.getByTestId('cam-iso').locator('..').boundingBox();
        expect(mobileHudBox).toBeTruthy();
        expect(mobileHudBox.height).toBeLessThanOrEqual(88);
      }
      const overflow3d = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(overflow3d.scrollWidth).toBeLessThanOrEqual(overflow3d.innerWidth);
    }

    assertNoRuntimeErrors(errors, 'Responsive viewports');
  });
});
