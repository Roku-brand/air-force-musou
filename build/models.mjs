import {createServer} from 'vite';
import {chromium} from 'playwright-core';
import {mkdir,writeFile} from 'node:fs/promises';

const server=await createServer({server:{host:'127.0.0.1',open:false}});
let browser;
try{
  await server.listen();
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome'});
  const page=await browser.newPage();
  page.on('pageerror',e=>console.error(e.message));
  await page.goto(server.resolvedUrls.local[0]+'build/bake.html');
  await page.waitForFunction(()=>typeof window.bake==='function');
  await mkdir('models',{recursive:true});
  for(const name of ['falcon','enemy','f35','b2','zero','shade','carrier','ship']){
    const data=Buffer.from(await page.evaluate(id=>window.bake(id),name),'base64');
    if(data.toString('ascii',0,4)!=='glTF'||data.readUInt32LE(8)!==data.length)throw Error(name);
    await writeFile('models/'+name+'.glb',data);
    console.log(name,data.length);
  }
} finally{
  await browser?.close();
  await server.close();
}
