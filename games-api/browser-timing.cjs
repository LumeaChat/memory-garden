const assert = require('node:assert/strict');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const game = origin + '/preview-500/launch-candidate/index.html?account=1&game=memory';
const email = 'timing-browser@example.com';
const password = 'a disposable timing password';

(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? {executablePath:process.env.MYSTIC_TEST_CHROMIUM,args:['--no-sandbox']} : {};
  const browser = await chromium.launch(options);
  let step = 'setup';
  try {
    async function device() {
      const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
      await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
      const page = await context.newPage();
      page.setDefaultTimeout(7500);
      return {context,page};
    }
    const a = await device(), b = await device();
    const post = (context, path, data) => context.request.post(origin + '/games-api/' + path,
      {headers:{Origin:origin},data});
    const termsVersion = (await fetch(origin + '/games-api/health').then(response => response.json())).termsVersion;
    assert.equal((await post(a.context,'register',{email,password,terms_accepted:true,terms_version:termsVersion})).status(),202);
    let link;
    for (let tries = 0; tries < 40 && !link; tries++) {
      ({link} = await a.context.request.get(origin + '/fixture-inbox').then(response => response.json()));
      if (!link) await new Promise(resolve => setTimeout(resolve,25));
    }
    assert(link);
    assert.equal((await post(a.context,'verify',{token:new URL(link).hash.slice(8)})).status(),200);
    for (const {context} of [a,b]) assert.equal((await post(context,'login',{email,password})).status(),200);
    assert.equal((await post(a.context,'library',{game:'memory'})).status(),200);
    const get = ({context}) => context.request.get(origin + '/games-api/economy/memory').then(r => r.json());
    const advance = ms => a.context.request.post(origin + '/fixture-advance-clock?milliseconds=' + ms);
    const tile = (device, index) => device.page.locator('#board .tile').nth(index);
    const pauseDialog = ({page}) => page.locator('#round-pause[open]').getByRole('button',{name:'Resume'});
    async function begin({page}) {
      step = 'open timing map';
      await page.goto(game,{waitUntil:'domcontentloaded'});
      await page.locator('#map-play').tap();
      step = 'select timing pilot';
      await page.locator('[data-map-option="timed"]').tap();
      await page.locator('#play-level').tap();
      step = 'start issued timer';
      await pauseDialog({page}).tap();
      await page.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.clockRunning);
    }
    step = 'play, confirmed settings pause and save';
    await begin(a);
    step = "confirm timed move and settings pause";
    await advance(12000);
    await tile(a,0).tap();
    await a.page.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.opened[0] === 0);
    await a.page.locator('#round-settings-button').tap();
    await a.page.locator('#round-settings[open]').waitFor();
    assert.equal((await get(a)).data.rounds[0].clockLeft,48000);
    await advance(30000);
    await a.page.locator('#round-settings').getByRole('button',{name:'Close',exact:true}).tap();
    assert.equal((await get(a)).data.rounds[0].clockRunning,false);
    await a.page.getByRole('button',{name:'Save & exit',exact:true}).tap();
    await a.page.waitForURL(/launch-candidate\/index\.html/);

    step = 'resume and win on second device';
    await b.page.goto(game,{waitUntil:'domcontentloaded'});
    await b.page.locator('#map-play').tap();
    await b.page.locator('#resume-level').tap();
    await pauseDialog(b).tap();
    await b.page.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.clockRunning);
    const round = (await get(b)).data.rounds[0];
    assert.equal(round.clockLeft,48000);
    const partner = round.deck.findIndex((value,i) => i > 0 && value === round.deck[0]);
    await tile(b,partner).tap();
    await b.page.waitForFunction(() => !busy && found.length === 2);
    for (const value of new Set(round.deck.filter(value => value !== round.deck[0]))) {
      const pair = round.deck.flatMap((tile,i) => tile === value ? [i] : []);
      await tile(b,pair[0]).tap();
      await b.page.waitForFunction(index => opened.includes(index),pair[0]);
      const next = await b.page.evaluate(() => found.length + 2);
      await tile(b,pair[1]).tap();
      await b.page.waitForFunction(next => !busy && found.length === next,next);
    }
    await b.page.waitForFunction(() => completedRound && MysticCloudSaves.ledger.coins === 1);
    assert.equal((await get(a)).data.completedThrough,1);

    step = 'interrupted move cannot survive expiry';
    await a.page.goto(game,{waitUntil:'domcontentloaded'});
    await a.page.locator('[data-map-level="1"]').tap();
    await a.page.locator('[data-map-option="timed"]').tap();
    await a.page.locator('#play-level').tap();
    await pauseDialog(a).tap();
    await a.page.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.clockRunning);
    const failPost = route => route.request().method() === 'POST' ? route.abort() : route.fallback();
    await a.context.route('**/games-api/economy/memory',failPost);
    await tile(a,0).tap();
    await a.page.getByText('This operation is pending confirmation.',{exact:true}).waitFor();
    assert.deepEqual((await get(a)).data.rounds[0].opened,[]);
    await advance(60001);
    await a.context.unroute('**/games-api/economy/memory',failPost);
    await a.page.evaluate(() => dispatchEvent(new Event('online')));
    await a.page.getByText('Time is up! Your garden is waiting for another try.',{exact:true}).waitFor();
    const expired = await get(a);
    assert.equal(expired.ledger.coins,1);
    assert.deepEqual(expired.data.rounds[0].opened,[]);
    console.log('Mobile Chromium passed verified timer pause, cross-device resume, win and disconnected expiry.');
  } catch (error) {
    throw Error(step + ': ' + (error.message || '').split('\n')[0]);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
