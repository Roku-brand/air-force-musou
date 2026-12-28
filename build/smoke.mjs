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
  // Observe real Web Audio starts without replacing decoding or playback.
  function trackInputs(){
    window.voices=[];
    window.tones=0;
    const tone=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args){
      tone.apply(this,args);
      window.tones++;
    };
    const print=CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      if(this.canvas.id==='sky'&&args[0]==='ミサイル  命中')window.missileHit=true;
      return print.apply(this,args);
    };
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args);
      if(!this.loop)window.voices.push({offset:args[1],state:this.context.state});
    };
    const pad={mapping:'standard',axes:[0,0],buttons:[]};
    const idle={mapping:'standard',axes:[0,0],buttons:[]};
    Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[idle,pad]});
  }
  await page.addInitScript(trackInputs);
  async function checkTouch(url){
    const mobile=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:844,height:390}});
    mobile.setDefaultTimeout(10000);
    mobile.on('pageerror',err=>errors.push(err.message));
    await mobile.addInitScript(trackInputs);
    await mobile.goto(url);
    const notch=await mobile.addStyleTag({content:':root{--top:20px;--bottom-safe:21px;--left:44px;--right:44px}'});
    await mobile.setViewportSize({width:390,height:844});
    await mobile.waitForSelector('html.sideways #career');
    await mobile.waitForFunction(()=>{
      const canvas=document.querySelector('#sky'),box=canvas.getBoundingClientRect();
      return canvas.clientWidth===844&&canvas.clientHeight===390&&box.width===390&&box.height===844;
    });
    const geometry=()=>mobile.evaluate(()=>['go','shop','career','history','switcher'].map(id=>{
      const b=document.getElementById(id);
      return [b.offsetLeft,b.offsetTop,b.clientWidth,b.clientHeight];
    }));
    const portraitLayout=await geometry();
    await mobile.tap('#career');
    await mobile.waitForSelector('.grade-list');
    await mobile.tap('#page-back');
    await mobile.setViewportSize({width:844,height:390});
    await mobile.waitForFunction(()=>!document.documentElement.classList.contains('sideways')&&document.querySelector('#sky').clientWidth===844);
    assert.deepEqual(await geometry(),portraitLayout);
    await mobile.tap('#stage-toggle');
    await mobile.tap('#stage-options select[aria-label="難易度"]');
    await mobile.waitForSelector('#option-picker[open]');
    await mobile.setViewportSize({width:390,height:844});
    await mobile.waitForSelector('html.sideways #option-cards');
    await mobile.tap('#option-cards button:nth-child(2)');
    assert.equal(await mobile.inputValue('#stage-options select[aria-label="難易度"]'),'1');
    await mobile.tap('#page-back');
    await mobile.setViewportSize({width:844,height:390});
    await mobile.waitForFunction(()=>!document.documentElement.classList.contains('sideways'));
    const deckSwipe=async()=>mobile.evaluate(()=>{
      const el=document.getElementById('apron');
      for(const [type,x] of [['pointerdown',540],['pointermove',350],['pointerup',350]]){
        el.dispatchEvent(new PointerEvent(type,{bubbles:true,pointerId:42,pointerType:'touch',clientX:x,clientY:160}));
      }
      return document.querySelector('#loadout strong').textContent;
    });
    assert.equal(await deckSwipe(),'F-35A');
    await mobile.tap('#prev-plane');
    await mobile.tap('#gallery');
    assert.equal(await deckSwipe(),'F-07');
    await mobile.tap('#gallery');
    await mobile.tap('#shop');
    const fit=await mobile.locator('#fighters-link').boundingBox();
    assert.ok(fit.y+fit.height<=369);
    await mobile.tap('#page-back');
    await mobile.tap('#map');
    await mobile.tap('[data-site="6"]');
    await mobile.goBack();
    await mobile.waitForSelector('.theater');
    await mobile.tap('#page-back');
    assert.equal((await mobile.locator('#world').boundingBox()).width,844);
    await notch.evaluate(el=>el.remove());
    await mobile.tap('#go');
    const client=await mobile.context().newCDPSession(mobile);
    const points={};
    for(const [i,id] of ['stick','gun','fire','brake','boost'].entries()){
      const box=await mobile.locator('#'+id).boundingBox();
      points[id]={x:box.x+box.width*.5,y:box.y+box.height*.5,id:i+1};
    }
    for(const id of ['brake','boost']){
      const box=await mobile.locator('#'+id).boundingBox();
      const missile=await mobile.locator('#fire').boundingBox();
      assert.ok(box.y>=0&&box.y+box.height<missile.y&&box.x>=0&&box.x+box.width<=844);
    }
    const send=(type,...ids)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:ids.map(k=>points[k])});
    const expectHeld=ids=>mobile.waitForFunction(expected=>
      [...document.querySelectorAll('.held')].map(e=>e.id).join(',')===expected,ids);
    const fired=()=>mobile.evaluate(()=>window.voices.filter(v=>v.offset===.03||v.offset===.117).length);
    await send('touchStart','stick','gun','fire');
    await expectHeld('gun,fire');
    await mobile.waitForFunction(()=>[.03,.117].every(offset=>window.voices.some(v=>v.offset===offset)));
    await send('touchEnd','gun');
    await expectHeld('fire');
    await send('touchEnd');
    await expectHeld('');
    const before=await fired();
    await mobile.waitForTimeout(700);
    assert.equal(await fired(),before);
    await send('touchStart','brake','gun','fire');
    await expectHeld('brake,gun,fire');
    await send('touchCancel');
    await expectHeld('');
    await mobile.tap('#flare');
    await mobile.waitForSelector('#flare.cooling');
    await mobile.keyboard.down('Period');
    await expectHeld('boost');
    await mobile.keyboard.up('Period');
    await expectHeld('');
    await mobile.keyboard.down('Comma');
    await expectHeld('brake');
    await mobile.keyboard.up('Comma');
    await expectHeld('');
    // A finger that slips off the button and comes back can resume the hold.
    points.out={...points.gun,x:points.gun.x-85};
    points.first={...points.stick,x:points.stick.x+35};
    points.second={id:10,x:points.stick.x-35,y:points.stick.y};
    points.rim={...points.stick,x:points.stick.x+60};
    const stickSign=sign=>mobile.waitForFunction(direction=>{
      const transform=document.querySelector('#stick i').style.transform;
      return Math.sign(new DOMMatrix(transform).m41)===direction;
    },sign);
    await send('touchStart','first','gun');
    await expectHeld('gun');
    await stickSign(1);
    await send('touchMove','first','out');
    await expectHeld('');
    await send('touchMove','first','gun');
    await expectHeld('gun');
    await send('touchStart','second');
    await send('touchEnd','first');
    await stickSign(-1);
    await send('touchEnd');
    await stickSign(0);
    await expectHeld('');
    // Browser restrictions on pointer capture and gamepads are independent
    // of touch input. Neither should interrupt a sortie.
    await mobile.evaluate(()=>{
      Element.prototype.setPointerCapture=()=>{throw new DOMException('Unavailable','NotFoundError')};
      Object.defineProperty(navigator,'getGamepads',{value:()=>{throw new DOMException('Blocked','SecurityError')}});
    });
    await send('touchStart','rim','gun');
    await stickSign(1);
    await expectHeld('gun');
    await send('touchEnd');
    await stickSign(0);
    await expectHeld('');
    const shots=await fired();
    for(let i=1;i<=3;i++){
      await mobile.waitForTimeout(220);
      await mobile.tap('#gun');
      await mobile.waitForFunction(count=>window.voices.filter(v=>v.offset===.03||v.offset===.117).length>=count,shots+i);
    }
    await mobile.waitForTimeout(300);
    assert.equal(await fired(),shots+3);
    await mobile.close();
    console.log('Touch reentry, stick handover, capture fallback and rapid taps OK');
    console.log('Multi-touch release, cancellation, flare and throttle OK');
  }
  async function checkControls(){
    const tones=()=>page.evaluate(()=>window.tones);
    await page.click('#stage-toggle');
    assert.equal(await tones(),1);
    await page.click('#page-back');
    assert.equal(await tones(),2);
    await page.click('#sound');
    await page.click('#stage-toggle');
    await page.click('#page-back');
    assert.equal(await tones(),2);
    await page.click('#sound');
    assert.equal(await tones(),4);
    console.log('Home sounds and mute OK');
    await page.click('#gallery');
    assert.ok(await page.isHidden('#go'));
    await page.keyboard.press('Escape');
    await page.click('#wallet');
    await page.click('#page-back');
    await page.click('#settings');
    await page.click('#help');
    const sensitivity=page.getByRole('slider',{name:'操縦感度'});
    assert.equal(await sensitivity.inputValue(),'65');
    await sensitivity.fill('45');
    await page.keyboard.press('Escape');
    await page.waitForSelector('#help');
    await page.keyboard.press('Escape');
    await page.reload();
    await page.click('#go');
    await page.keyboard.press('Space');
    await page.keyboard.press('f');
    await page.waitForFunction(()=>[.117,.03].every(offset=>window.voices.some(v=>v.offset===offset&&v.state==='running')));
    await page.waitForFunction(()=>window.missileHit,null,{timeout:20000});
    console.log('First missile confirmed on HUD');
    await page.keyboard.press('p');
    assert.equal(await sensitivity.inputValue(),'45');
    await sensitivity.fill('65');
    await page.click('#actions button:last-child');
    await page.click('#go');
    await page.evaluate(()=>{
      window.voices=[];
      const pad=navigator.getGamepads()[1];
      pad.axes=[.25,.2];
      pad.buttons[0]=pad.buttons[1]=pad.buttons[6]={pressed:true};
    });
    await page.waitForFunction(()=>[.117,.03].every(offset=>window.voices.some(v=>v.offset===offset)));
    await page.evaluate(()=>{const pad=navigator.getGamepads()[1];pad.buttons=[];pad.axes=[0,0]});
    await page.keyboard.press('p');
    await page.click('#actions button:last-child');
    assert.deepEqual(errors,[]);
    console.log('Sensitivity, first shot audio and simulated gamepad OK');
  }
  async function sortie(i){
    await page.click('#open-hangar');
    await page.click('#roster button:nth-child('+(i+1)+')');
    await page.click('#choose');
    await page.click('#stage-toggle');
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
    await checkControls();
    await sortie(2);
    assert.equal(models.size,0);
    console.log('Offline launch OK');
    server=await createServer({server:{host:'127.0.0.1',open:false}});
    await server.listen();
    await page.goto(server.resolvedUrls.local[0]);
  }
  await checkControls();
  await page.click('#sound');
  for(let i=0;i<5;i++){
    await sortie(i);console.log('Sortie OK',await page.textContent('#current-plane'));
  }
  await page.click('#stage-toggle');
  await page.click('#missions button:nth-child(6)');
  await page.click('#go');
  const deck=page.locator('#deck-action');
  await deck.waitFor({state:'visible'});
  assert.match(await deck.innerText(),/発艦/);
  await deck.click();
  await page.waitForFunction(()=>document.querySelector('#deck-action').textContent.includes('帰投'),null,{timeout:35000});
  await page.keyboard.press('l');
  await page.waitForFunction(()=>document.querySelector('#deck-action').textContent.includes('解除'));
  await deck.click();
  await page.waitForFunction(()=>!document.querySelector('#deck-action').textContent.includes('解除'));
  assert.equal(await page.evaluate(()=>document.querySelector('#world').getContext('webgl2')?.getError()),0);
  console.log('Naval raid, deck launch and return controls OK');
  await page.reload();
  assert.equal(await page.textContent('#current-plane'),'X-01');
  await page.click('#stage-toggle');
  await page.click('#missions button:nth-child(7)');
  await page.waitForFunction(()=>document.querySelector('#art img.active')?.naturalWidth>0);
  assert.match(await page.textContent('#objective'),/指揮巡洋艦/);
  await page.click('#go');
  await deck.waitFor({state:'visible'});
  await page.waitForTimeout(1100);
  assert.match(await deck.innerText(),/帰投/);
  assert.equal(await page.evaluate(()=>document.querySelector('#world').getContext('webgl2')?.getError()),0);
  await page.keyboard.press('p');
  await page.click('#actions button:last-child');
  console.log('Strait fleet and WebGL OK');
  assert.equal(await page.isVisible('#stages'),false);
  await page.click('#stage-toggle');
  await page.click('#page-back');
  assert.equal(await page.isVisible('#missions'),false);
  await page.click('#settings');
  assert.equal(await page.locator('.tabs button').count(),3);
  assert.equal(await page.locator('#base-home').count(),0);
  await page.getByLabel('ホーム',{exact:true}).selectOption('1');
  await page.getByLabel('上部の安全余白').selectOption('44');
  assert.equal((await page.locator('#sky').boundingBox()).y,0);
  assert.ok((await page.locator('#page-back').boundingBox()).y>=44);
  assert.equal(await page.isVisible('dialog[open]'),false);
  await page.getByLabel('上部の安全余白').selectOption('0');
  await page.getByLabel('時間帯').selectOption('2');
  await page.click('#page-back');
  await page.click('#org');
  assert.equal(await page.locator('[data-unit]').count(),33);
  await page.selectOption('#posting','32-0');
  await page.click('#appoint');
  assert.equal(await page.textContent('#post'),'（施設中隊員）');
  await page.click('[data-unit="32"]');
  assert.equal(await page.textContent('#bar-title'),'軍組織構成');
  assert.equal(await page.textContent('.unit-lead h2'),'施設中隊');
  assert.equal(await page.locator('#assign').count(),0);
  await page.reload();
  await page.waitForSelector('[data-screen=unit]');
  assert.equal(await page.textContent('#post'),'（施設中隊員）');
  await page.click('#page-back');
  assert.equal(await page.inputValue('#posting'),'32-0');
  assert.equal(await page.locator('#assign').count(),0);
  await page.click('#page-back');
  await page.click('#settings');
  await page.getByRole('button',{name:'チート解放'}).click();
  await page.check('#cheat');
  await page.fill('#balance','320000000000');
  await page.selectOption('#grade','10');
  await page.click('#apply-preview');
  assert.equal(await page.textContent('#rank'),'大尉');
  await page.click('#page-back');
  await page.click('#career');
  assert.equal(await page.locator('[data-grade]:enabled').count(),11);
  assert.ok(await page.isDisabled('[data-grade="11"]'));
  await page.click('[data-grade="3"]');
  assert.equal(await page.textContent('#rank'),'兵長');
  await page.reload();
  await page.waitForSelector('[data-grade="3"][aria-pressed=true]');
  await page.click('[data-grade="10"]');
  assert.equal(await page.textContent('#rank'),'大尉');
  await page.click('#page-back');
  await page.click('#org');
  await page.click('[data-unit="4"]');
  await page.click('#appoint');
  assert.equal(await page.textContent('#post'),'（第一機動隊長）');
  await page.selectOption('#count','2');
  await page.click('#assign');
  assert.match(await page.textContent('#balance-left'),/保存済み/);
  await page.click('[data-unit="3"]');
  assert.equal(await page.locator('#assign').count(),0);
  await page.click('#page-back');
  await page.click('#page-back');
  await page.click('#staff');
  assert.match(await page.innerText('#info'),/準備中/);
  await page.click('#page-back');
  await page.click('#history');
  await page.click('#page-back');
  await page.click('#shop');
  await page.click('#fighters-link');
  await page.click('[data-model="1"]');
  await page.click('#page-back');
  await page.waitForSelector('[data-model="1"]');
  await page.click('#page-back');
  await page.click('#fighters-link');
  assert.equal(await page.locator('.fleet-list button:disabled').count(),3);
  assert.match(await page.innerText('[data-model="0"]'),/完売/);
  await page.click('[data-model="2"]');
  await page.click('.try-flight');
  await page.waitForSelector('#trial-end');
  await page.click('#trial-end');
  await page.click('#actions button:first-child');
  assert.equal(await page.textContent('#actions button:first-child'),'完売');
  assert.ok(await page.isDisabled('#actions button:first-child'));
  await page.click('.fit');
  assert.equal(await page.textContent('#air-name'),'B-2');
  assert.equal(await page.locator('#performance-bars meter').count(),3);
  assert.equal(await page.locator('#performance-bars meter').first().getAttribute('value'),'5');
  await page.selectOption('#paint','1');
  await page.click('#resupply');
  await page.click('[data-buy=missiles]');
  await page.click('[data-buy=bullets]');
  assert.equal(await page.textContent('#money'),'195億9,900万円');
  await page.click('#actions button');
  assert.equal(await page.textContent('#air-name'),'B-2');
  assert.equal(await page.inputValue('#paint'),'1');
  assert.equal(await page.getAttribute('#ammo','aria-valuemax'),'4');
  await page.locator('#ammo').press('End');
  for(let i=0;i<6;i++)await page.click('#bullets-row button:last-child');
  assert.equal(await page.textContent('#stock-missiles'),'0発');
  assert.equal(await page.textContent('#stock-bullets'),'80発');
  await page.selectOption('#paint','2');
  await page.click('#choose');
  await page.reload();
  await page.click('#open-hangar');
  assert.equal(await page.inputValue('#paint'),'2');
  assert.equal(await page.getAttribute('#ammo','aria-valuenow'),'4');
  assert.equal(await page.getAttribute('#bullets','aria-valuenow'),'120');
  await page.click('#roster button:first-child');
  assert.equal(await page.getAttribute('#bullets','aria-valuemax'),'80');
  await page.click('#page-back');
  await page.click('#map');
  await page.click('[data-site="6"]');
  await page.click('#actions button:first-child');
  await page.click('#command');
  await page.selectOption('#plan label:first-child select','艦隊攻撃');
  await page.click('#actions button:first-child');
  assert.equal(await page.inputValue('#orders label:first-child select'),'艦隊攻撃');
  await page.selectOption('#orders label:last-child select','集中攻撃');
  await page.click('#watch');
  await page.waitForSelector('#operations.watching');
  await page.click('#pause');
  await page.click('#actions button:last-child');
  console.log('Test flight, equipment persistence, map, command orders and pause OK');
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
  await checkTouch(page.url());
  assert.deepEqual(errors,[]);
  console.log('Five models, missions, persistence and eight GLB downloads OK');
}finally{
  if(errors.length)console.error(errors.slice(0,3));
  await browser.close();await server?.close();
}
