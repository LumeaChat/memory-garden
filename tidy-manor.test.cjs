// Run from the repository root with a local HTTP server on port 8111.
// Requires Playwright and Chromium. Each start increments the game seed.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function replay(round) {
  if (round) await start();
  if (busy) throw Error($('roomLoading').innerText);
  const W = $('scene').clientWidth, H = $('scene').clientHeight;
  const report = {
    room: previewParams.get("room"), batches: active.length+queue.length, seed: level * 971 + epoch - 1, W, H, debug: $('layout-debug').innerText,
    types: new Set(items.map(o => o.t)).size, total: items.length,
    close: 0, stacks: 0, stages: 0, peak: 0, multiple: 0, choices: 0
  };
  if ([...active, ...queue].some(b => b.left < 3 || b.left > 5)) throw Error('Batch size');
  const quotas = kitchenPreview ? [30,30,25,22,18,15,15,10,15] :
    sewingPreview ? [30,30,20,15,25,22,10,18] : [];
  quotas.forEach((count,i) => {
    if (items.filter(o=>o.zoneIndex===i).length!==count) throw Error('Surface quota');
  });
  for (const o of items) {
    const z=o.zone;
    if (Math.abs(o.x-z.x)>z.w/2 || Math.abs(o.y-z.y)>z.h/2 ||
        !Number.isFinite(o.s) || o.s<=0) throw Error('Invalid anchor or scale');
  }
  for (let i = 0; i < items.length; i++) {
    const a = items[i];
    for (const b of items.slice(i + 1)) {
      if (a.t !== b.t) continue;
      const gap = Math.hypot((a.x-b.x)*W/100, (a.y-b.y)*H/100);
      if (gap < 12) report.close++;
      if (gap === 0) report.stacks++;
    }
  }
  while (items.length) {
    const count = items.filter((o,i) => active.some(b => b.t === o.t) && !shapeBlocked(i)).length;
    report.choices += count;
    if (count >= 2) report.multiple++;
    const len = items.length;
    if (!active.some(b => b.t === items.at(-1).t)) report.stages++;
    await collect($('objects').lastElementChild);
    report.peak = Math.max(report.peak, docks.length);
    if (items.length !== len - 1) throw Error('Blocked move');
  }
  if (!won || queue.length || active.length || docks.length) throw Error('Incomplete game');
  return report;
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM || '/usr/bin/chromium'});
  try {
    for (const room of ['library','kitchen','sewing','botanical'])
    for (const [width,height] of [[390,844],[844,390]]) {
      for (const difficulty of room==='library' ? ['easy','hard','expert'] : ['easy','hard']) {
        const expert = difficulty==='expert';
        const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
        page.on("pageerror",console.error);
        await page.goto('http://127.0.0.1:8111/tidy-manor-development/?room='+room+'&difficulty=' + difficulty + (expert?'&objects=350':''));
        await page.waitForFunction(() => document.querySelector('#layout-debug') || /failed|could not/.test(document.body.innerText));
        for (let n = 0; n < (width===390&&!expert?2:1); n++) {
          const r = await page.evaluate(replay,n);
          console.log(JSON.stringify(r));
          if (expert) assert.equal(r.total,350);
          else if (room==='library') assert.ok(r.total>=180 && r.total<=200);
          else assert.equal(r.total,{botanical:150,kitchen:180,sewing:170}[room]);
          assert.equal(r.batches,Math.round(r.total/4));
          assert.equal(r.types,difficulty === 'easy' ? 12 : 16);
          assert.equal(r.close,0);
          assert.equal(r.stacks,0);
          assert.ok(r.peak <= 1);
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
  }
})();
