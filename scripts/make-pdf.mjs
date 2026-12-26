// Rebuilds the product document: npm run pdf
import { chromium } from '@playwright/test';
const dir = new URL('../docs/product/', import.meta.url);
const browser = await chromium.launch(), page = await browser.newPage();
await page.goto(new URL('assignment.html', dir).href);
await page.pdf({ path: decodeURIComponent(new URL('SignalDesk_Product_Assignment_Corrected.pdf', dir).pathname), preferCSSPageSize: true, printBackground: true, tagged: true, outline: true,
  displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="width:100%;text-align:center;font:8px Helvetica;color:#4c5a64"><span class="pageNumber"></span> / <span class="totalPages"></span></div>' });
await browser.close();
