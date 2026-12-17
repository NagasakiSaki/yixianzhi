const {chromium}=require('@playwright/test');
const {once}=require('node:events');
const assert=require('node:assert/strict');
process.env.DESKTOP_PORT='0';
const server=require('./desktop/server.cjs');

(async()=>{
  let browser;
  try{
    await once(server,'listening');
    const origin='http://127.0.0.1:'+server.address().port;
    browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe'});
    const page=await browser.newPage({viewport:{width:1180,height:830}});
    page.setDefaultTimeout(5500);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    page.on('request',r=>{if(r.url().startsWith('http')&&!r.url().startsWith(origin+'/'))errors.push('external request')});
    await page.goto(origin);
    const app=page.frameLocator('iframe');
    await app.locator('#showPerson').click();
    assert.equal(await app.locator('#selectedPieces img').count(),3);
    await app.locator('#resizeTray').click();
    await app.locator('[data-tray=more]').waitFor();
    await app.locator('#btnGenerate').click();
    await app.locator('#resultLink').waitFor();
    await app.locator('#btnGenerate').click();
    await app.locator('#repeatTryon [value=view]').click();
    await app.locator('#viewer.show').waitFor();
    assert.equal(await app.locator('#vItems button').count(),3);
    await page.selectOption('#device','320,640');
    await page.click('[data-go=tryon]');
    await app.locator('#showBoard').waitFor();
    assert.equal(await app.locator('body').evaluate(el=>el.clientWidth),320);
    assert.deepEqual(errors,[]);
    console.log('PASS desktop preview, offline collage, duplicate history and viewport');
  }finally{
    await browser?.close();
    server.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
