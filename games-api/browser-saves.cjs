const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const gameUrl = game => origin + '/preview-500/launch-candidate/index.html?account=1&game=' + game;
const pass = 'disposable browser save password';

(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? {executablePath:process.env.MYSTIC_TEST_CHROMIUM,args:['--no-sandbox']} : {};
  const browser = await chromium.launch(options);
  let step = 'setup';
  try {
    async function device() {
      const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce"});
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      return context;
    }
    const a = await device(), b = await device();
    const one = await a.newPage(), two = await b.newPage();
    for (const page of [one,two]) page.setDefaultTimeout(7500);
    const termsVersion = (await fetch(origin + '/games-api/health').then(response => response.json())).termsVersion;
    async function verified(context, email, register = true) {
      const api = context.request, init = {headers:{Origin:origin}};
      const post = (name, data) => api.post(origin + '/games-api/' + name,{...init,data});
      if (register) {
        assert.equal((await post('register',{email,password:pass,terms_accepted:true,terms_version:termsVersion})).status(),202);
        for (let tries = 0; tries < 40; tries++) {
          const {link} = await api.get(origin + '/fixture-inbox?email=' + encodeURIComponent(email)).then(r => r.json());
          if (link) {
            assert.equal((await post('verify',{token:new URL(link).hash.slice(8)})).status(),200);
            break;
          }
          await new Promise(resolve => setTimeout(resolve,25));
        }
      }
      assert.equal((await post('login',{email,password:pass})).status(),200);
      for (const game of ['memory','treasures']) assert.equal((await post('library',{game})).status(),200);
    }
    const email = 'save-browser@example.com';
    await verified(a,email);
    await verified(b,email,false);
    const get = (context, game) => context.request.get(origin + '/games-api/economy/' + game).then(r => r.json());
    const snapshot = (page, level = 1) => page.evaluate(level => MysticCloudSaves.data.rounds.find(round => round.level === level), level);
    async function map(page, game, level = 1) {
      await page.goto(gameUrl(game),{waitUntil:'domcontentloaded'});
      await page.getByRole('button',{name:'Play level ' + level,exact:true}).waitFor();
    }
    async function round(page, game, resume = false, mode) {
      await page.locator('#map-play').tap();
      if (game === 'memory') assert(await page.locator('[data-map-option="timed"]').isDisabled());
    if (mode) await page.locator('[data-map-option="' + mode + '"]').tap();
      await page.locator(resume ? '#resume-level' : '#play-level').tap();
      await page.locator(game === 'memory' ? '#board .tile' : '#shelves .slot').first().waitFor();
    }
    async function exit(page) {
      await page.getByRole('button',{name:'Save & exit',exact:true}).tap();
      await page.waitForURL(/launch-candidate\/index\.html/);
    }

    step = 'legacy isolation and Memory open';
    await one.goto(platform + 'my-games.html');
    await one.evaluate(() => localStorage.setItem('mystic-preview-500:player:mystic-free-tree-v1:memory',
      JSON.stringify({version:1,completed:[1,2],cards:[],recordAwards:[],records:{},crystals:7})));
    await one.getByRole('link',{name:'Play',exact:true}).first().tap();
    await one.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    await round(one,'memory');
    await one.locator('#board .tile').first().tap();
    const memory = await snapshot(one);
    assert.deepEqual(memory.opened,[0]);

    step = 'Memory sync and second device';
    await exit(one);
    assert.deepEqual((await get(a,'memory')).data.rounds,[memory]);
    await map(two,'memory');
    await round(two,'memory',true);
    assert.deepEqual(await snapshot(two),memory);

    step = 'Memory completion and pending offline reward';
    const interrupt = route => route.request().method() === 'POST' ? route.abort() : route.fallback();
    await b.route('**/games-api/economy/memory',interrupt);
    const initialTile = memory.deck[0];
    const partner = memory.deck.findIndex((tile,i) => i > 0 && tile === initialTile);
    await two.locator('#board .tile').nth(partner).tap();
    await two.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.found.length === 2);
    for (const tile of new Set(memory.deck.filter(tile => tile !== initialTile))) {
      const indices = memory.deck.flatMap((value,i) => value === tile ? [i] : []);
      const found = (await snapshot(two)).found.length + 2;
      for (const index of indices) await two.locator('#board .tile').nth(index).tap();
      if (found < memory.deck.length) await two.waitForFunction(found =>
        MysticCloudSaves.data.rounds[0]?.found.length === found,found);
    }
    await two.getByText('Reward verification is pending.',{exact:false}).waitFor();
    assert.equal((await get(a,'memory')).ledger.coins,0);
    await b.unroute('**/games-api/economy/memory',interrupt);
    await two.evaluate(() => dispatchEvent(new Event('online')));
    await two.waitForFunction(() => MysticCloudSaves.data.completedThrough === 1);
    await two.waitForFunction(async () => (await fetch('/games-api/economy/memory').then(r => r.json())).data.completedThrough === 1,
      undefined,{polling:250});
    assert.deepEqual((await get(a,'memory')).data,{version:1,completedThrough:1,rounds:[]});
    await map(one,'memory',2);
    assert.equal(await one.locator('#coin-count').textContent(),'1');

    step = 'Treasures offline checkpoint and retry';
    await map(one,'treasures');
    await round(one,'treasures',false,'hard');
    const before = await snapshot(one);
    const front = before.shelves.flatMap(shelf => shelf.front);
    const filled = front.findIndex(tile => tile !== null);
    const free = front.findIndex(tile => tile === null);
    assert(filled >= 0 && free >= 0);
    const route = route => route.request().method() === 'POST' ? route.abort() : route.fallback();
    const beforeRevision = (await get(a,'treasures')).revision;
    await a.route('**/games-api/economy/treasures',route);
    await one.locator('#shelves .slot').nth(filled).press('Enter');
    await one.locator('#shelves .slot').nth(free).press('Enter');
    const treasure = await snapshot(one);
    assert.equal(treasure.moves,1,'Treasure selection should make one move');
    await exit(one);
    assert.equal((await get(a,'treasures')).revision,beforeRevision,'The interrupted upload should not reach the server');
    await a.unroute('**/games-api/economy/treasures',route);
    await one.reload({waitUntil:'domcontentloaded'});
    await one.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    assert.deepEqual((await get(a,'treasures')).data.rounds,[treasure]);
    await map(two,'treasures');
    await round(two,'treasures',true);
    assert.deepEqual(await snapshot(two),treasure);
    assert.equal(await two.locator('#moves').textContent(),String(treasure.moveLimit-1));

    step = 'local tab lock and account switch';
    const extra = await b.newPage();
    await extra.goto(gameUrl('treasures'));
    await extra.getByText('This game is open in another tab.',{exact:false}).waitFor();
    await extra.close();

    step = 'competing browser saves and explicit recovery';
    await map(one,'treasures');
    await round(one,'treasures',true);
    await two.locator('#undo').tap();
    await exit(two);
    const old = await get(b,'treasures');
    assert.equal(old.data.rounds[0].moves,0);
    await one.locator('#undo').tap();
    await exit(one);
    await one.getByText('Another device saved newer progress.',{exact:false}).waitFor();
    assert.equal((await get(a,'treasures')).revision,old.revision);
    const pendingKey = 'mystic-verified-save:' + old.player + ':treasures';
    assert(await one.evaluate(key => !!JSON.parse(localStorage.getItem(key)).draft,pendingKey));
    one.once('dialog', dialog => dialog.accept());
    await one.getByRole('button',{name:'Load cloud save'}).tap();
    await one.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    assert(await one.evaluate(key => Object.keys(localStorage).some(candidate => candidate.startsWith(key + ':backup:')),pendingKey));

    step = 'Treasures completion and game-scoped wallet';
    const boards = JSON.parse(execFileSync(process.execPath,[path.join(__dirname,'build-treasure-boards.cjs'),'--solutions','--mode=hard','--level=1'],{maxBuffer:8 * 1024 * 1024}));
    await round(one,'treasures',true);
    for (const [source,target] of boards.hard[0].solution) {
      await one.waitForFunction(() => !cascade);
      await one.locator('#shelves .slot').nth(source).press('Enter');
      await one.locator('#shelves .slot').nth(target).press('Enter');
      if (await one.locator('#win').isVisible()) break;
    }
    await one.waitForFunction(() => MysticCloudSaves.ledger.coins === 3);
    const earned = await get(a,'treasures');
    assert.equal(earned.data.completedThrough,1);
    assert.deepEqual(earned.data.rounds,[]);
    assert.equal((await get(a,'memory')).ledger.coins,1);

    step = 'account switch';
    await one.goto(platform + 'my-games.html');
    await one.getByRole('button',{name:'Sign out'}).tap();
    await one.waitForURL(/account\.html#signin/);
    const denied = await a.newPage();
    await denied.goto(gameUrl('treasures'));
    await denied.getByText('Sign in through My Games to open your account save.').waitFor();
    await denied.close();
    await verified(a,'another-browser@example.com');
    await map(one,'treasures');
    await one.locator('#map-play').tap();
    assert.equal(await one.locator('#resume-level').count(),0);
    assert.notEqual((await get(a,'treasures')).player,old.player);
    assert.deepEqual((await get(b,'treasures')).data,earned.data);
    assert.equal(await one.evaluate(() => JSON.parse(localStorage.getItem('mystic-preview-500:player:mystic-free-tree-v1:memory')).crystals),7);
    await one.goto(gameUrl('memory') + '&dev=1');
    assert(await one.evaluate(() => MysticLaunch.dev && !MysticLaunch.cloud));
    console.log('Mobile Chromium passed two-device save/resume, completion, offline retry, tab lock and account isolation.');
  } catch (error) {
    throw Error(step + ': ' + (error.message || '').split('\n')[0]);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
