import {chromium} from 'playwright-core';
import {strict as assert} from 'node:assert';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createServer} from 'vite';

const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
const errors=[];
let server;
try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  page.setDefaultTimeout(10000);
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',msg=>{
    if(msg.type()==='error'||/fallback|unavailable/i.test(msg.text()))errors.push(msg.text().slice(0,160));
  });
  page.on('response',response=>{if(response.status()>=400)errors.push(response.url())});
  const models=new Set();
  page.on('requestfinished',r=>{if(r.url().endsWith('.glb'))models.add(r.url().split('/').pop())});
  async function sortie(i){
    await page.click('#open-hangar');
    await page.click('#roster button:nth-child('+(i+1)+')');
    await page.click('#choose');
    await page.click('#missions button:nth-child('+(i+1)+')');
    await page.click('#go');
    await page.keyboard.down('w');await page.keyboard.down('f');
    await page.waitForTimeout(360);
    await page.keyboard.up('w');await page.keyboard.up('f');
    assert.equal(await page.evaluate(()=>document.querySelector('#world').getContext('webgl2')?.getError()),0);
    await page.keyboard.press('v');await page.click('#return-flight');
    await page.keyboard.press('p');await page.click('#actions button:last-child');
    assert.deepEqual(errors,[]);
  }
  if(process.env.GAME_URL){
    await page.goto(process.env.GAME_URL);
  }else{
    await page.goto(pathToFileURL(resolve('index.html')).href);
    await sortie(2);
    assert.equal(models.size,0);
    console.log('Offline launch OK');
    server=await createServer({server:{host:'127.0.0.1',open:false}});
    await server.listen();
    await page.goto(server.resolvedUrls.local[0]);
  }
  await page.click('#sound');
  for(let i=0;i<5;i++){
    await sortie(i);console.log('Sortie OK',await page.textContent('#current-plane'));
  }
  await page.reload();
  assert.equal(await page.textContent('#current-plane'),'X-01');
  assert.equal(models.size,8,[...models].join(', '));
  if(!process.env.GAME_URL){
    const data=await page.evaluate(async()=>{
      const {model,warmup}=await import('/src/assets.ts');
      const {aircraft}=await import('/src/sortie.ts');
      await Promise.all(aircraft.map(plane=>warmup(3,plane)));
      return aircraft.map(plane=>model(plane.id,()=>null)?.userData.source);
    });
    assert.deepEqual(data,Array(5).fill('glb'));
  }
  assert.deepEqual(errors,[]);
  console.log('Five models, missions, persistence and eight GLB downloads OK');
}finally{
  if(errors.length)console.error(errors.slice(0,3));
  await browser.close();await server?.close();
}
