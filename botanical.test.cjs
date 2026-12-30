// Run from the repository root with a local HTTP server on port 8111.
// Requires Playwright and Chromium. Each start increments the game seed.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');

async function replay(round) {
  if (round) await start();
  if (busy) throw Error($('roomLoading').innerText);
  const W = $('scene').clientWidth, H = $('scene').clientHeight;
  const report = {
    seed: level * 971 + epoch - 1, W, H, debug: $('layout-debug').innerText,
    types: new Set(items.map(o => o.t)).size, total: items.length,
    close: 0, stacks: 0, stages: 0, peak: 0, multiple: 0, choices: 0
  };
  if ([...active, ...queue].some(b => b.left < 3 || b.left > 5)) throw Error('Batch size');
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
    for (const [width,height] of [[390,844],[1280,720],[844,390]]) {
      for (const difficulty of ['easy','hard']) {
        const page = await browser.newPage({viewport:{width,height}, reducedMotion:'reduce'});
        await page.goto('http://127.0.0.1:8111/tidy-manor-development/?room=botanical&difficulty=' + difficulty);
        await page.waitForFunction(() => document.querySelector('#layout-debug') || /failed|could not/.test(document.body.innerText));
        for (let n = 0; n < 3; n++) {
          const r = await page.evaluate(replay,n);
          console.log(JSON.stringify(r));
          assert.equal(r.total,150);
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
