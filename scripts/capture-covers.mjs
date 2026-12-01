import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = new URL('../public/work/', import.meta.url);
const executablePath = process.env.CHROME_PATH
  || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const width = 1600;
const height = 1000;

let server;
let browser;

try {
  let baseUrl = process.env.COVER_CAPTURE_URL;
  if (!baseUrl) {
    server = await createServer({ root, server: { host: '127.0.0.1', open: false } });
    await server.listen();
    const address = server.httpServer?.address();
    if (!address || typeof address === 'string') throw new Error('Vite did not expose a local port.');
    baseUrl = new URL(server.config.base, `http://127.0.0.1:${address.port}`).href;
  }
  const url = new URL(baseUrl);
  url.searchParams.set('capture', 'covers');

  browser = await puppeteer.launch({ executablePath, headless: true });
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  await page.goto(url.href, { waitUntil: 'load' });
  await page.waitForSelector('[data-capture]');
  await page.waitForFunction(() =>
    document.fonts.status === 'loaded'
      && [...document.querySelectorAll('[data-capture] img')].every((img) => img.complete),
  );
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.querySelectorAll('[data-capture] img')].map(async (img) => {
      if (!img.naturalWidth) throw new Error(`Cover image failed to load: ${img.currentSrc}`);
      await img.decode();
    }));
  });

  const covers = await page.$$('[data-capture]');
  await mkdir(output, { recursive: true });
  for (const cover of covers) {
    const id = await cover.evaluate((element) => element.dataset.capture);
    const bounds = await cover.boundingBox();
    if (!/^[a-z0-9-]+$/.test(id ?? '') || bounds?.width !== width || bounds.height !== height) {
      throw new Error(`Invalid cover capture target: ${id}`);
    }
    const filename = fileURLToPath(new URL(`${id}.webp`, output));
    await cover.screenshot({ path: filename, type: 'webp', quality: 88 });
    console.log(`Captured public/work/${id}.webp`);
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await Promise.all([browser?.close(), server?.close()]);
}
