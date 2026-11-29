import { chromium } from 'playwright';
import { spawn } from 'child_process';
import net from 'net';

const OUT_DIR = './audit';

// Function to find an open port or check if 5173 is available
function checkPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.once('error', () => resolve(false));
    server.once('listening', () => {
      server.close();
      resolve(true);
    });
    server.listen(port);
  });
}

async function run() {
  console.log('Iniciando auditoría visual con Playwright...');

  // Start dev server on port 5199 to avoid conflicts
  const vite = spawn('npx', ['vite', '--port', '5199', '--strictPort'], {
    shell: true,
    stdio: 'inherit'
  });

  // Wait a bit for Vite to start
  await new Promise(r => setTimeout(r, 3000));

  const BASE_URL = 'http://localhost:5199/';
  const browser = await chromium.launch();

  const viewports = [
    { name: 'desktop-1440', width: 1440, height: 900 },
    { name: 'desktop-1280', width: 1280, height: 800 },
    { name: 'tablet-1024', width: 1024, height: 768 },
    { name: 'mobile-390', width: 390, height: 844 },
  ];

  for (const vp of viewports) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 2,
    });
    const page = await context.newPage();
    await page.goto(BASE_URL, { waitUntil: 'networkidle' });

    // Screenshot closed coach
    await page.screenshot({ path: `${OUT_DIR}/${vp.name}-closed.png`, fullPage: false });
    console.log(`Captura guardada: ${vp.name}-closed.png`);

    // Click FAB to open coach and take screenshot
    try {
      const fab = page.locator('button:has(svg)').last();
      await fab.click();
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${OUT_DIR}/${vp.name}-coach-open.png`, fullPage: false });
      console.log(`Captura guardada: ${vp.name}-coach-open.png`);
    } catch (e) {
      console.log(`No se pudo abrir el coach en ${vp.name}:`, e.message);
    }

    await context.close();
  }

  await browser.close();
  vite.kill();
  process.exit(0);
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
