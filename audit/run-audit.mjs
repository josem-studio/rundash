import { chromium } from 'playwright';

const BASE_URL = 'http://localhost:5177/';
const OUT_DIR = './audit';

const browser = await chromium.launch();
const context = await browser.newContext();

// Desktop viewport
const desktop = await context.newPage();
await desktop.setViewportSize({ width: 1440, height: 900 });
await desktop.goto(BASE_URL, { waitUntil: 'networkidle' });
await desktop.screenshot({ path: `${OUT_DIR}/desktop-1440.png`, fullPage: true });
console.log('Captura escritorio guardada.');

// Mobile viewport
const mobile = await context.newPage();
await mobile.setViewportSize({ width: 390, height: 844 });
await mobile.goto(BASE_URL, { waitUntil: 'networkidle' });
await mobile.screenshot({ path: `${OUT_DIR}/mobile-390.png`, fullPage: true });
console.log('Captura móvil guardada.');

await browser.close();