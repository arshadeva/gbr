// Render SVG -> PNG transparan memakai Chromium (Playwright).
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const [svgPath, pngPath, scale] = process.argv.slice(2);
  const svg = fs.readFileSync(svgPath, 'utf8').replace(/^<\?xml[^>]*>\s*/, '');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1000, height: 1000 }, deviceScaleFactor: Number(scale || 2) });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg}</body></html>`);
  await page.locator('svg').screenshot({ path: pngPath, omitBackground: true });
  await browser.close();
})();
