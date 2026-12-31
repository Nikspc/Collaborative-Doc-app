// Captures real screenshots of the running app for the submission.
// Usage: node scripts/screenshots.mjs   (server must be running on :4000)
import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'docs', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const BASE = process.env.BASE_URL || 'http://localhost:4000';
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const shot = (name) => page.screenshot({ path: path.join(outDir, name) });

// 1. Auth screen
await page.goto(BASE);
await page.waitForSelector('.auth-card');
await shot('01-login.png');

// 2. Quick-login as alice -> dashboard
await page.click('text=Alice (owner)');
await page.waitForSelector('.dashboard-main');
await page.waitForSelector('.doc-card');
await page.waitForTimeout(400);
await shot('02-dashboard-owner.png');

// 3. Open the sample document -> editor
await page.click('.doc-card');
await page.waitForSelector('.ProseMirror');
await page.waitForTimeout(500);
await shot('03-editor.png');

// 4. Share dialog
await page.click('button:has-text("Share")');
await page.waitForSelector('.modal');
await page.waitForTimeout(300);
await shot('04-share-dialog.png');
await page.click('.modal .btn.ghost');

// 5. Attachments panel
await page.click('button:has-text("Attachments")');
await page.waitForSelector('.modal');
await page.waitForTimeout(300);
await shot('05-attachments.png');
await page.click('.modal .btn.ghost');

// 6. Edit + save indicator
await page.click('.ProseMirror');
await page.keyboard.type(' Edited live for the screenshot.');
await page.waitForTimeout(1200);
await shot('06-editor-saved.png');

// 7. Back to dashboard as bob -> shared view
await page.click('text=← Documents');
await page.waitForSelector('.dashboard-main');
await page.click('button:has-text("Sign out")');
await page.waitForSelector('.auth-card');
await page.click('text=Bob (editor)');
await page.waitForSelector('.doc-card');
await page.waitForTimeout(400);
await shot('07-dashboard-shared.png');

// 8. Bob opens shared doc (editor access banner)
await page.click('.doc-card');
await page.waitForSelector('.ProseMirror');
await page.waitForTimeout(400);
await shot('08-editor-editor-access.png');

// Restore the sample doc content is NOT needed - the added sentence stays, it's harmless.
await browser.close();
console.log('Screenshots written to', outDir);
