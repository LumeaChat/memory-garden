const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const candidate = origin + '/preview-500/launch-candidate/';
const platform = origin + '/platform-preview/';
const warning = 'Guest progress and rewards cannot be transferred to an account. A new account starts at level 1. If you already have an account, your saved account progress will be restored.';
const intro = 'No account needed. Your progress and rewards are temporary. If you leave your guest session or create an account later, you’ll lose them and start again at level 1.';
(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? {executablePath:process.env.MYSTIC_TEST_CHROMIUM,args:['--no-sandbox']} : {};
  const browser = await chromium.launch(options);
  let step = 'direct route';
  try {
    const context = await browser.newContext({viewport:{width:320,height:667},hasTouch:true,reducedMotion:'reduce'});
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const guestKeys = () => page.evaluate(() => Object.keys(sessionStorage).filter(key => key.includes(':guest:')));
    const openGuest = async game => {
      await page.goto(platform + game + '.html',{waitUntil:'domcontentloaded'});
      await page.getByRole('button',{name:'Play for free',exact:true}).tap();
      await page.getByText(intro,{exact:true}).waitFor();
      await page.getByRole('link',{name:'Create a free account'}).waitFor();
      await page.getByRole('link',{name:'Sign in'}).waitFor();
      if (process.env.MYSTIC_GUEST_SCREENSHOTS) await page.screenshot({path:process.env.MYSTIC_GUEST_SCREENSHOTS+'/'+game+'-choice.png'});
      await page.getByRole('link',{name:'Play as a guest'}).tap();
      await page.waitForURL(/guest=1/);
      await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    };
    const mode = async (option) => {
      await page.getByRole('button',{name:'Play level 1',exact:true}).tap();
      await page.locator('[data-map-option="'+option+'"]').tap();
      await page.locator('#play-level').tap();
    };
    const profile = () => page.locator('#menuheader [data-action="profile"]').tap();
    const transition = () => page.locator('.guest-transition[open]');
    assert.equal((await context.request.get(origin + '/games-api/economy/memory')).status(),401);
    assert.equal((await context.request.post(origin + '/games-api/commerce/checkout',
      {headers:{origin},data:{selection:{type:'games',games:['memory']}}})).status(),401);
    await page.goto(candidate + 'index.html?game=memory');
    await page.waitForURL(/platform-preview\/memory\.html/);

    step = 'Memory guest win and refresh';
    await openGuest('memory');
    await mode('classic');
    await page.locator('#board .tile').first().waitFor();
    await page.waitForFunction(()=>!preview&&!busy);
    const pairs = await page.evaluate(()=>Object.values(deck.reduce((groups,n,i)=>{(groups[n]??=[]).push(i); return groups;},{})));
    for (const [a,b] of pairs) {
      await page.locator('#board .tile').nth(a).tap();
      await page.locator('#board .tile').nth(b).tap();
      await page.waitForFunction(()=>!busy);
    }
    await page.getByText('Level complete. Congratulations!',{exact:true}).waitFor();
    assert.equal(await page.evaluate(async ()=>(await MysticLaunch.snapshot('memory')).wallet.coins),1);
    await page.locator('#celebrate-next').tap();
    await page.getByRole('button',{name:'Play level 2',exact:true}).waitFor();
    await page.reload({waitUntil:'domcontentloaded'});
    await page.getByRole('button',{name:'Play level 2',exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(()=>Object.keys(localStorage)),[]);
    assert.deepEqual(await page.evaluate(()=>indexedDB.databases()),[]);

    step = 'guest exits, cancelled warning and confirmed upgrade';
    await profile();
    await page.getByRole('button',{name:'Create a free account'}).tap();
    await transition().getByText(warning,{exact:true}).waitFor();
    await transition().getByRole('button',{name:'Go back'}).tap();
    assert((await guestKeys()).length>1);
    await page.getByRole('button',{name:'Sign in',exact:true}).tap();
    await transition().getByText(warning,{exact:true}).waitFor();
    await transition().getByRole('button',{name:'Go back'}).tap();
    await page.locator('dialog[open]').getByRole('button',{name:'Close',exact:true}).tap();
    await page.locator('#menunav [data-action="shop"]').tap();
    await page.locator('[data-action="shopbuy-memory"]').tap();
    await transition().getByText(warning,{exact:true}).waitFor();
    if (process.env.MYSTIC_GUEST_SCREENSHOTS) await page.screenshot({path:process.env.MYSTIC_GUEST_SCREENSHOTS+'/guest-upgrade-warning.png'});
    await transition().getByRole('button',{name:'Continue'}).tap();
    await page.waitForURL(/account\.html\?game=memory&intent=upgrade#register/);
    assert.deepEqual(await guestKeys(),[]);
    const email = 'guest-switch@example.com', password = 'disposable guest account password';
    const post = (path, data) => context.request.post(origin+'/games-api/'+path,{headers:{origin},data});
    const termsVersion = (await fetch(origin + '/games-api/health').then(response => response.json())).termsVersion;
    assert.equal((await post('register',{email,password,terms_accepted:true,terms_version:termsVersion})).status(),202);
    const {link} = await context.request.get(origin+'/fixture-inbox?email='+email).then(r=>r.json());
    assert.equal((await post('verify',{token:new URL(link).hash.slice(8)})).status(),200);
    assert.equal((await post('login',{email,password})).status(),200);
    assert.equal((await post('library',{game:'memory'})).status(),200);
    const saved = await context.request.get(origin+'/games-api/economy/memory').then(r=>r.json());
    assert.equal(saved.data.completedThrough,0);
    assert.equal(saved.ledger.coins,0);
    assert.deepEqual(saved.ledger.cards,[]);
    assert.deepEqual(saved.data.rounds,[]);
    assert.equal((await post('logout',{})).status(),200);

    step = 'Treasures interruption and session end';
    await openGuest('treasures');
    await mode('medium');
    await page.locator('#shelves .slot').first().waitFor();
    const [from,to] = await page.evaluate(()=>{
      const tiles=shelves.flatMap(s=>s.front);
      return [tiles.findIndex(tile=>tile!==null),tiles.indexOf(null)];
    });
    await page.locator('#shelves .slot').nth(from).press('Enter');
    await page.locator('#shelves .slot').nth(to).press('Enter');
    await page.waitForURL(/action=resume/);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#shelves .slot').first().waitFor();
    assert.deepEqual(await page.evaluate(()=>[moves,shelves.length]),[1,5]);
    await page.getByRole('button',{name:'Save & exit',exact:true}).tap();
    await page.waitForURL(/index\.html.*guest=1/);
    await profile();
    await page.getByRole('button',{name:'End guest session',exact:true}).tap();
    await transition().getByRole('button',{name:'Continue'}).tap();
    await page.waitForURL(/platform-preview\/treasures\.html/);
    assert.deepEqual(await guestKeys(),[]);
    await openGuest('treasures');
    assert.equal(await page.evaluate(async ()=>(await MysticLaunch.snapshot('treasures')).next),1);

    step = 'guest direct-route entitlements and timing gate';
    await page.goto(candidate+'treasures.html?guest=1&account=1&dev=1&world=life&level=101&mode=hard&action=play');
    await page.getByText('Choose an unlocked level from the map.',{exact:true}).waitFor();
    assert(await page.evaluate(()=>MysticLaunch.guest&&!MysticLaunch.cloud&&!MysticLaunch.dev));
    await page.goto(candidate+'memory.html?guest=1&world=moon&level=1&mode=classic&action=play');
    await page.getByText('Choose an unlocked level from the map.',{exact:true}).waitFor();
    await page.goto(candidate+'memory.html?guest=1&world=life&level=1&mode=timed&action=play');
    await page.getByText('Choose an unlocked level from the map.',{exact:true}).waitFor();
    step = 'guest milestone rewards';
    const seedProgress = async (game,level) => page.evaluate(([game,level])=>{
      const completed=Array.from({length:level-1},(_,i)=>i+1);
      const cards=level>25?[25]:[];
      MysticLaunch.storage.setItem('ledger:'+game, JSON.stringify({
        wallet:{coins:0,exchanges:0,purchases:{}},worlds:{},
        rewards:{version:1,completed,cards,crystals:Math.floor((level-1)/25),
          records:{},recordAwards:[],bonus100:false,bonus500:false}
      }));
    },[game,level]);
    await seedProgress('memory',25);
    await page.goto(candidate+'memory.html?guest=1&level=25&mode=classic&action=play');
    await page.locator('#board .tile').first().waitFor();
    await page.waitForFunction(()=>!preview&&!busy);
    const milestonePairs=await page.evaluate(()=>Object.values(deck.reduce((groups,n,i)=>{(groups[n]??=[]).push(i); return groups;},{})));
    for (const [a,b] of milestonePairs) {
      await page.locator('#board .tile').nth(a).tap();
      await page.locator('#board .tile').nth(b).tap();
      await page.waitForFunction(()=>!busy);
    }
    await page.locator('#magic-reward[open]').waitFor();
    assert.deepEqual(await page.evaluate(async ()=>(await MysticLaunch.snapshot('memory')).rewards.cards),[25]);
    await seedProgress('treasures',75);
    await page.goto(candidate+'treasures.html?guest=1&level=75&mode=easy&action=play');
    await page.locator('#shelves .slot').first().waitFor();
    const solution=JSON.parse(execFileSync(process.execPath,[require.resolve('./build-treasure-boards.cjs'),
      '--solutions','--mode=easy','--level=75'])).easy[0].solution;
    for (const [a,b] of solution) {
      await page.locator('#shelves .slot').nth(a).press('Enter');
      await page.locator('#shelves .slot').nth(b).press('Enter');
    }
    await page.locator('#magic-reward[open]').waitFor();
    assert.deepEqual(await page.evaluate(async ()=>(await MysticLaunch.snapshot('treasures')).rewards.cards),[25,75]);
    assert.deepEqual(errors,[]);
    console.log('Mobile guest journey passed in both games, including interrupted round, new-account separation, and direct access denial.');
  } catch (error) {
    throw Error(step + ': ' + error.message.split('\n')[0]);
  } finally { await browser.close(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
