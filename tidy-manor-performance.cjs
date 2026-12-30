// Serve the games root on localhost:8111. Run with Node and Playwright.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
// ENGINE=webkit uses the local Playwright WebKit build.
// DESKTOP=1 runs a separate, non-touch 350-object cold load at 1x.
const desktop = process.env.DESKTOP === '1';
const engine = process.env.ENGINE || 'chromium';

function instrument() {
  const stats = window.stats = {decodes:0, canvasBytes:0, high:0, maxTask:PerformanceObserver.supportedEntryTypes.includes('longtask')?0:null};
  const decode = HTMLImageElement.prototype.decode;
  HTMLImageElement.prototype.decode = function() {
    stats.decodes++;
    return decode.call(this);
  };
  // Upper bound if GC never runs. Count canvas dimensions, not GPU memory.
  const seen = new WeakSet();
  for (const key of ['width','height']) {
    const proto = HTMLCanvasElement.prototype;
    const desc = Object.getOwnPropertyDescriptor(proto,key);
    Object.defineProperty(proto,key,{...desc,set(value) {
      if (seen.has(this)) stats.canvasBytes -= this.width*this.height*4;
      seen.add(this);
      desc.set.call(this,value);
      stats.canvasBytes += this.width*this.height*4;
      stats.high = Math.max(stats.high,stats.canvasBytes);
    }});
  }
  if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
    new PerformanceObserver(records=>{
      for (const e of records.getEntries()) stats.maxTask=Math.max(stats.maxTask,e.duration);
    }).observe({type:'longtask'});
}

function sample() {
  const imgs = [...$('objects').querySelectorAll('img')];
  return {...stats, ms:Math.round(performance.now()), n:items.length,
    srcChars:imgs.reduce((n,img)=>n+img.src.length,0),
    unique:new Set(imgs.map(img=>img.src)).size, masks:alphaMasks.size,
    art:$('room').naturalWidth, marker:$('layout-debug').innerText,
    batches:active.length+queue.length, sizes:[...new Set([...active,...queue].map(b=>b.left))],
    types:new Set(items.map(o=>o.t)).size};
}

async function play() {
  let nearest=Infinity, peak=0;
  const w=$('scene').clientWidth,h=$('scene').clientHeight;
  for (let i=0;i<items.length;i++) {
    const a=items[i];
    for (const b of items.slice(i+1)) if (a.t===b.t)
      nearest=Math.min(nearest,Math.hypot((a.x-b.x)*w/100,(a.y-b.y)*h/100));
  }
  const blocked=items.findIndex((o,i)=>shapeBlocked(i));
  if(blocked!==-1){
    const path=items.map(o=>o.id).reverse();
    path.unshift(...path.splice(path.indexOf(items[blocked].id),1));
    if(validateLayout(path)) throw Error('Accepted blocked move');
  }
  while(items.length) {
    const n=items.length;
    await collect($('objects').lastElementChild);
    if(items.length!==n-1) throw Error('Proof blocked');
    peak=Math.max(peak,docks.length);
    for(const b of active){
      const label=$('baskets').querySelector('[data-t="'+b.t+'"] strong');
      if(Number(label?.textContent)!==b.left)throw Error('Stale basket count');
    }
    if(n%35===0) await new Promise(requestAnimationFrame);
  }
  return {nearest,peak,complete:won&&!active.length&&!queue.length&&!docks.length};
}

(async()=>{
  const browser=await ({chromium,webkit})[engine].launch(engine==='chromium'?
    {executablePath:process.env.CHROMIUM || '/usr/bin/chromium'}:{executablePath:webkit.executablePath()});
  try {
    const page=await browser.newPage(desktop?{viewport:{width:1280,height:720},reducedMotion:'reduce'}:{viewport:{width:390,height:844},deviceScaleFactor:3,
      isMobile:true,hasTouch:true,reducedMotion:'reduce'});
    await page.addInitScript(instrument);
    page.on('pageerror',err=>{throw err});
    const cdp=engine==='chromium'?await page.context().newCDPSession(page):null;
    for(const mode of desktop?['library&objects=350']:['library&objects=350','kitchen','sewing','botanical','library','library&objects=350']) {
      const first=!desktop&&page.url()==='about:blank';
      if(!first && mode.includes('350')) await page.setViewportSize({width:1280,height:720});
      for(const hard of mode.includes('350')?[true]:[false,true]) {
        await page.goto('http://127.0.0.1:8111/tidy-manor-development/?room='+mode+(hard?'&difficulty=hard':''));
        await page.waitForFunction(()=>document.querySelector('#layout-debug')||/failed|could not/.test(document.body.innerText));
        const r=await page.evaluate(sample);
        if(cdp) r.heap=(await cdp.send('Runtime.getHeapUsage')).usedSize;
        console.log(mode,JSON.stringify(r));
        assert.ok(r.art && r.sizes.every(n=>n>=3 && n<=5));
        assert.equal(r.types,hard?16:12);
        assert.equal(r.batches,Math.round(r.n/4));
        assert.equal(r.n,mode.includes('350')?350:({kitchen:180,sewing:170,botanical:150,library:181})[mode]);
        if(first){
          const cold=await page.evaluate(play);
          console.log('cold proof',JSON.stringify(cold));
          assert.ok(cold.complete && cold.nearest>=12 && cold.peak<=1);
        }
        if(first) for(let j=0;j<3;j++){
          const elapsed=await page.evaluate(async()=>{
            if(stats.maxTask!==null) stats.maxTask=0;
            const t=performance.now();
            await start();
            if(busy||items.length!==350) throw Error('Restart failed');
            return Math.round(performance.now()-t);
          });
          const next=await page.evaluate(sample);
          if(cdp) next.heap=(await cdp.send('Runtime.getHeapUsage')).usedSize;
          console.log('restart',elapsed,JSON.stringify(next));
        }
        const proof=await page.evaluate(play);
        console.log('proof',JSON.stringify(proof));
        assert.ok(proof.complete && proof.nearest>=12 && proof.peak<=1);
      }
    }
  } finally {await browser.close()}
})();
