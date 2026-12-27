import { chromium } from 'playwright';

const base = 'http://localhost:4173';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: 'screenshots/home.png' });

await page.getByRole('button', { name: 'SCM Chat' }).first().click();
await page.waitForTimeout(600);
await page.screenshot({ path: 'screenshots/chat.png' });

await page.getByRole('button', { name: 'Inventory Calculators' }).first().click();
await page.waitForTimeout(900);
await page.screenshot({ path: 'screenshots/calculator.png' });

await browser.close();
console.log('screenshots done');
