const { chromium } = require('playwright');
const path = require('path');
const dir = __dirname;
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1100, height: 1200 } });
  await p.goto('file://' + path.join(dir, 'logos.html'));
  await p.evaluate(() => document.fonts.ready);
  for (const id of ['A', 'B', 'C', 'D']) {
    await p.locator('#' + id).screenshot({ path: path.join(dir, id + '.png') });
  }
  if (process.argv[2]) {
    await p.goto('file://' + path.join(dir, 'sheet.html'));
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    const s = await p.locator('#sheet');
    await s.screenshot({ path: path.join(dir, 'sheet.png') });
  }
  await b.close();
})();
