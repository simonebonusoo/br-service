// Misura LCP, CLS e peso trasferito sulle pagine principali (richiede `npm run preview`).
// Rete simulata: 4G lenta (1,6 Mbit/s, 150 ms) e CPU rallentata 4×, viewport mobile.
import { chromium } from '@playwright/test';

const BASE = process.env.BASE ?? 'http://127.0.0.1:4322';
const PAGINE = ['/', '/servizi/', '/catalogo/', '/catalogo/folletto-vk150/', '/preventivo/', '/contatti/'];
const browser = await chromium.launch();
const righe = [];
for (const url of PAGINE) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  let byte = 0;
  cdp.on('Network.loadingFinished', (e) => (byte += e.encodedDataLength));
  await page.addInitScript(() => {
    window.__lcp = 0;
    window.__cls = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__cls += e.value; })).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto(BASE + url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const m = await page.evaluate(() => ({ lcp: window.__lcp, cls: window.__cls, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0 }));
  righe.push({ pagina: url, 'FCP ms': Math.round(m.fcp), 'LCP ms': Math.round(m.lcp), CLS: m.cls.toFixed(3), 'kB': Math.round(byte / 1024) });
  await ctx.close();
}
await browser.close();
console.table(righe);
