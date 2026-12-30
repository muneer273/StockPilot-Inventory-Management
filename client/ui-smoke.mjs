import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
const browser=await chromium.launch({headless:true,...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),args:['--no-sandbox']});
const url=process.env.STOCKPILOT_URL||'http://127.0.0.1:5096';
try{
 const page=await browser.newPage({viewport:{width:1440,height:980},acceptDownloads:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(url);await page.getByRole('button',{name:/Manager demo/}).waitFor();await page.screenshot({path:'../docs/login.png'});
 await page.getByRole('button',{name:/Manager demo/}).click();await page.getByRole('heading',{name:'Inventory overview'}).waitFor();await page.getByText('Stock under control.').waitFor();await page.getByText('Wireless keyboard',{exact:true}).waitFor();await page.getByRole('button',{name:'Close notification'}).click();await page.screenshot({path:'../docs/dashboard.png',fullPage:true});
 await page.getByRole('button',{name:/^Products/}).click();await page.getByRole('heading',{name:'Product catalog'}).waitFor();
 await page.screenshot({path:'../docs/products.png',fullPage:true});
 await page.getByRole('button',{name:'Add product'}).click();const dlg=page.getByRole('dialog');
 await dlg.getByLabel('Product name').fill('UI smoke item');await dlg.getByLabel('SKU').fill('UI-'+Date.now());await dlg.getByLabel('Supplier').fill('Demo supplier');await dlg.getByLabel('Location').fill('A-99');await dlg.getByLabel('Unit cost (NOK)').fill('49.90');await dlg.getByLabel('Reorder level').fill('2');await dlg.getByRole('button',{name:'Save product'}).click();await page.getByText('Product saved.').waitFor();
 await page.getByPlaceholder('Search products, SKU or location…').fill('UI smoke item');await page.getByRole('button',{name:/UI smoke item/}).click();await dlg.getByRole('button',{name:'Record movement'}).click();await dlg.getByLabel('Quantity',{exact:true}).fill('5');await dlg.getByLabel('Reference').fill('UI-RECEIPT');await dlg.getByRole('button',{name:'Save movement'}).click();await page.getByText('Stock movement recorded.').waitFor();
 await page.getByRole('button',{name:'Movements',exact:true}).click();await page.getByRole('heading',{name:'Stock movements'}).waitFor();await page.getByText('UI-RECEIPT',{exact:false}).waitFor();await page.screenshot({path:'../docs/movements.png',fullPage:true});
 await page.getByRole('button',{name:'Reports',exact:true}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'Download stock CSV'}).click();assert.ok((await download).suggestedFilename().endsWith('.csv'));
 const mobile=await browser.newPage({viewport:{width:390,height:844},isMobile:true,deviceScaleFactor:1});await mobile.goto(url);await mobile.getByRole('button',{name:/Warehouse demo/}).click();await mobile.getByRole('heading',{name:'Inventory overview'}).waitFor();await mobile.getByText('Wireless keyboard',{exact:true}).waitFor();await mobile.getByRole('button',{name:'Close notification'}).click();await mobile.screenshot({path:'../docs/mobile.png',fullPage:true});
 assert.deepEqual(errors,[]);console.log('Browser smoke passed: login, dashboard, product creation, receipt, movement history, CSV download, mobile warehouse.');
}finally{await browser.close()}
