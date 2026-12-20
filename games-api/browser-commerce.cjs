const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const email = 'checkout-browser@example.com';
const password = 'a disposable browser checkout password';

async function consent(page) {
  const dialog = page.getByRole('dialog',{name:'Confirm immediate digital supply'});
  const supply = dialog.getByRole('checkbox',{name:/expressly consent/});
  const cancellation = dialog.getByRole('checkbox',{name:/I acknowledge/});
  assert.equal(await supply.isChecked(), false);
  assert.equal(await cancellation.isChecked(), false);
  await supply.check();
  await cancellation.check();
  await dialog.getByRole('button',{name:'Continue to test checkout'}).tap();
}

(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? {executablePath:process.env.MYSTIC_TEST_CHROMIUM,args:['--no-sandbox']} : {};
  const browser = await chromium.launch(options);
  let step = 'sign-in';
  try {
    const context = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    await context.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.origin === 'https://checkout.stripe.com') {
        const session = url.pathname.split('/').pop();
        assert.match(session,/^cs_test_[a-f0-9]+$/);
        return route.fulfill({contentType:'text/html', body:
          '<form method="post" action="' + origin + '/fixture-checkout/' + session +
          '"><button>Confirm fake test payment</button></form>'});
      }
      return route.abort();
    });
    const post = (context, path, data) => context.request.post(origin + '/games-api/' + path,
      {headers:{Origin:origin},data});
    await page.goto(origin+'/');
    await page.getByRole('link',{name:'Play for free'}).first().tap();
    await page.waitForURL(/platform-preview\/memory\.html/);
    await page.getByRole('button',{name:'Upgrade · £2.99',exact:true}).tap();
    await page.getByRole('link',{name:'Continue to account'}).tap();
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('checkbox', {name:'I accept the Terms & Conditions'}).check();
    await page.getByRole('button',{name:'Create account'}).tap();
    await page.getByText('If eligible, check your email.',{exact:true}).waitFor();
    let link;
    for (let tries = 0; tries < 40 && !link; tries++) {
      ({link} = await context.request.get(origin + '/fixture-inbox').then(response => response.json()));
      if (!link) await new Promise(resolve => setTimeout(resolve,25));
    }
    assert(link);
    assert.equal(new URL(link).searchParams.get('intent'),'upgrade');
    await page.goto(link);
    await page.getByText('Email verified. You can sign in.',{exact:true}).waitFor();
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button',{name:'Sign in',exact:true}).tap();
    await page.waitForURL(/my-games\.html\?game=memory&intent=upgrade/);
    await page.getByRole('button',{name:'Test upgrade · £2.99',exact:true}).first().waitFor();
    const gameURL = (game,world) => origin + '/preview-500/launch-candidate/index.html?account=1&game=' + game + '&world=' + world;
    const garden = page => page.locator('#menunav [data-action="garden"]');
    const sanctuary = (page, name) => page.locator('.sanctuary-row').filter({hasText:name});
    const get = (context, game, world) => context.request.get(origin + '/games-api/economy/' + game + '?world=' + world)
      .then(response => response.json());
    step = 'free locked card, approved victory and secure upgrade';
    await page.goto(gameURL('memory','life'));
    await garden(page).tap();
    await sanctuary(page,'Moonlight').getByRole('heading').tap();
    await page.getByRole('heading',{name:'Unlock the full game · £2.99',exact:true}).waitFor();
    await page.locator('#modal').getByRole('button',{name:'Close',exact:true}).tap();
    await page.goto(gameURL('memory','life') + '&view=explore');
    await page.locator('.shopcard').filter({hasText:'Mystic Treasures'}).waitFor();
    await page.goto(gameURL('memory','life'));
    await page.getByRole('button',{name:'Play level 1',exact:true}).tap();
    await page.locator('#play-level').tap();
    await page.locator('#board .tile').first().waitFor();
    assert.equal(await page.locator('#board img.tile-icon').count(),12);
    const deck = await page.evaluate(() => MysticCloudSaves.data.rounds[0].deck);
    for (const value of new Set(deck)) {
      const pair = deck.flatMap((id,index) => id === value ? [index] : []);
      const found = await page.evaluate(() => MysticCloudSaves.data.rounds[0].found.length + 2);
      for (const index of pair) await page.locator('#board .tile').nth(index).tap();
      if (found < deck.length) await page.waitForFunction(found =>
        MysticCloudSaves.data.rounds[0]?.found.length === found,found);
    }
    await page.getByText('Level complete. Congratulations!',{exact:true}).waitFor();
    await page.locator('#victory-purchase').getByRole('link',{name:'Explore our games'}).waitFor();
    await page.locator('#victory-purchase').getByRole('button',{name:'Upgrade · £2.99',exact:true}).tap();
    await consent(page);
    await page.waitForURL(/checkout\.stripe\.com/);
    const checkout = page.url();
    await page.goto(platform + 'my-games.html?checkout=returned');
    await page.getByText('Current checkout · £2.99 · open',{exact:true}).waitFor();
    assert.equal(await page.getByText('Upgrade owned.',{exact:false}).count(),0);
    await page.getByRole('button',{name:'Resume test checkout'}).tap();
    await page.waitForURL(checkout);
    step = 'signed confirmation and complimentary sanctuary';
    await page.getByRole('button',{name:'Confirm fake test payment'}).tap();
    await page.waitForURL(/my-games\.html\?checkout=returned/);
    await page.getByRole('link',{name:'Choose your free sanctuary'}).tap();
    await page.getByText('Upgrade owned · Tree of Life levels 1–500',{exact:true}).waitFor();
    await page.getByText('Full game · 500 levels',{exact:true}).waitFor();
    await page.goto(gameURL('memory','life'));
    await page.getByRole('button',{name:'Choose your free sanctuary'}).tap();
    await sanctuary(page,'Moonlight').getByRole('heading').tap();
    await page.getByRole('button',{name:'Choose for free',exact:true}).tap();
    await page.waitForURL(/world=moon/);
    await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    assert.equal((await get(context,'memory','life')).ledger.crystals,0);

    step = 'cash remains available and crystal spending uses server balance';
    await garden(page).tap();
    await sanctuary(page,'Tropical Paradise').getByRole('heading').tap();
    assert(await page.getByRole('button',{name:'Unlock · 10 crystals',exact:true}).isDisabled());
    await page.getByRole('button',{name:'Unlock · £0.99',exact:true}).tap();
    await consent(page);
    await page.getByRole('button',{name:'Confirm fake test payment'}).tap();
    await page.getByRole('link',{name:'Play Tropical Paradise in Memory Gardens',exact:true}).waitFor();
    const {player} = await get(context,'memory','life');
    const funded = await context.request.post(origin + '/fixture-progress/' + player + '/memory/life?crystals=10');
    assert.equal(funded.status(),200);
    await page.goto(gameURL('memory','life'));
    await garden(page).tap();
    await sanctuary(page,'Enchanted Forest').getByRole('heading').tap();
    await page.getByRole('button',{name:'Unlock · 10 crystals',exact:true}).tap();
    await page.getByRole('button',{name:'Use 10 crystals',exact:true}).tap();
    await page.waitForURL(/world=forest/);
    assert.deepEqual((await get(context,'memory','life')).limits,[500,500,500,500]);
    assert.equal((await get(context,'memory','life')).ledger.crystals,0);
    step = 'fresh device restores ownership';
    const fresh = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    await fresh.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.origin === 'https://checkout.stripe.com') {
        const session = url.pathname.split('/').pop();
        assert.match(session,/^cs_test_[a-f0-9]+$/);
        return route.fulfill({contentType:'text/html', body:
          '<form method="post" action="' + origin + '/fixture-checkout/' + session +
          '"><button>Confirm fake test payment</button></form>'});
      }
      return route.abort();
    });
    assert.equal((await post(fresh,'login',{email,password})).status(),200);
    const restored = await fresh.newPage();
    await restored.goto(platform + 'my-games.html');
    await restored.getByRole('link',{name:'Play Moonlight in Memory Gardens',exact:true}).waitFor({timeout:7500});
    step = 'owned sanctuary opens from the game map';
    await restored.getByRole('link',{name:'Play',exact:true}).tap();
    await restored.getByRole('button',{name:'Play level 2',exact:true}).waitFor({timeout:7500});
    await restored.locator('#menunav [data-action="garden"]').tap();
    const owned = restored.locator('.sanctuary-row').filter({hasText:'Moonlight'}).getByRole('button',{name:'Play',exact:true});
    await owned.tap();
    await restored.waitForURL(/world=moon/);
    await restored.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    assert.equal(await restored.locator('#map-world').inputValue(),'moon');
    step = 'level 500 on two devices and gallery artwork';
    const seed = async (context,game,world) => {
      const {player} = await get(context,game,world);
      const response = await context.request.post(origin + '/fixture-progress/' + player + '/' + game + '/' + world);
      assert.equal(response.status(),200);
    };
    const play = page => page.getByRole('button',{name:'Play level 500',exact:true});
    await seed(fresh,'memory','moon');
    await restored.reload({waitUntil:'domcontentloaded'});
    await play(restored).tap();
    await restored.locator('#play-level').tap();
    await restored.locator('#board .tile').first().waitFor();
    assert.equal(await restored.locator('#board .tile').count(),20);
    assert.equal(await restored.locator('body').getAttribute('data-sanctuary'),'moon');
    await restored.locator('#board .tile').first().tap();
    const round = await restored.evaluate(() => MysticCloudSaves.data.rounds[0]);
    await restored.getByRole('button',{name:'Save & exit',exact:true}).tap();
    await restored.waitForURL(/launch-candidate\/index\.html/);
    await page.goto(gameURL('memory','moon'));
    await play(page).tap();
    await page.locator('#resume-level').tap();
    await page.locator('#board .tile').first().waitFor();
    assert.deepEqual((await get(context,'memory','moon')).data.rounds[0].opened,[0]);
    const match = round.deck.findIndex((tile,index) => index > 0 && tile === round.deck[0]);
    await page.locator('#board .tile').nth(match).tap();
    await page.waitForFunction(() => MysticCloudSaves.data.rounds[0]?.found.length === 2);
    for (const tile of new Set(round.deck.filter(value => value !== round.deck[0]))) {
      const indices = round.deck.flatMap((value,index) => value === tile ? [index] : []);
      const found = await page.evaluate(() => MysticCloudSaves.data.rounds[0].found.length + 2);
      for (const index of indices) await page.locator('#board .tile').nth(index).tap();
      if (found < 20) await page.waitForFunction(found => MysticCloudSaves.data.rounds[0]?.found.length === found,found);
    }
    await page.waitForFunction(() => MysticCloudSaves.data?.completedThrough === 500);
    assert.deepEqual((await get(context,'memory','moon')).ledger.receipt.earned,
      ['milestone-crystal','card-500','sanctuary-crystal','sanctuary-crystal']);
    await restored.goto(gameURL('memory','moon') + '&view=cards');
    await restored.locator('[data-gallery-world="1"]').tap();
    const card = restored.locator('[data-reward-index="5"] img');
    await card.waitFor();
    await restored.waitForFunction(() => document.querySelector('[data-reward-index="5"] img')?.naturalWidth > 0);
    assert.match(await card.getAttribute('src'),/moonlight\/memory-garden\/lunar-wisdom\.png$/);

    step = 'Treasures welcome checkout and maximum-density gameplay';
    await restored.goto(origin+'/');
    step = 'open Treasures welcome';
    await restored.getByRole('link',{name:'Play for free'}).last().tap();
    await restored.waitForURL(/platform-preview\/treasures\.html/);
    step = 'open Treasures upgrade';
    await restored.getByRole('button',{name:'Upgrade · £2.99',exact:true}).tap();
    step = 'return from welcome to My Games';
    await restored.getByRole('link',{name:'Continue to account'}).tap();
    await restored.waitForURL(/my-games\.html\?game=treasures&intent=upgrade/);
    step = 'start Treasures Checkout';
    await restored.getByRole('button',{name:'Test upgrade · £2.99',exact:true}).tap();
    await consent(restored);
    step = 'confirm Treasures Checkout';
    await restored.getByRole('button',{name:'Confirm fake test payment'}).tap();
    await restored.getByText('Upgrade owned · Tree of Life levels 1–500',{exact:true}).last().waitFor();
    await restored.goto(gameURL('memory','life') + '&view=explore');
    await restored.getByText('You already own all our other available games.').waitFor();
    assert.equal(await restored.locator('.shopcard').count(),0);
    step = 'seed verified Hard level 500';
    await seed(fresh,'treasures','life');
    await restored.goto(gameURL('treasures','life'));
    await play(restored).tap();
    await restored.locator('[data-map-option="hard"]').tap();
    await restored.locator('#play-level').tap();
    await restored.locator('#shelves .slot').first().waitFor();
    const treasure = await restored.evaluate(() => MysticCloudSaves.data.rounds[0]);
    assert.equal(treasure.total,30);
    assert.equal(treasure.level,500);
    assert.equal(treasure.puzzleVersion,2);
    assert.equal(await restored.locator('#shelves .shelf').count(),6);
    step = 'Treasures background quick control';
    await restored.getByRole('button',{name:'Turn background sounds on',exact:true}).tap();
    await restored.getByRole('button',{name:'Turn background sounds off',exact:true}).waitFor();
    step = 'play maximum-density Hard round';
    const solutions = JSON.parse(execFileSync(process.execPath,[require.resolve('./build-treasure-boards.cjs'),'--solutions','--mode=hard','--level=500'],{maxBuffer:8 * 1024 * 1024}));
    for (const [source,target] of solutions.hard[0].solution) {
      await restored.waitForFunction(() => !cascade);
      await restored.locator('#shelves .slot').nth(source).press('Enter');
      await restored.locator('#shelves .slot').nth(target).press('Enter');
      if (await restored.evaluate(() => matched === total)) break;
    }
    step = 'reload during final cascade';
    assert(await restored.evaluate(() => cascade && matched === total));
    await restored.reload({waitUntil:'domcontentloaded'});
    await restored.waitForFunction(() => MysticCloudSaves.data?.completedThrough === 500);
    await restored.getByText('Level complete. Congratulations!',{exact:true}).waitFor();
    assert.equal((await get(fresh,'treasures','life')).ledger.coins,3);
    console.log('Mobile Chromium passed victory checkout, complimentary choice, cash and crystal unlocks, owned-game filtering, level 500 gameplay and gallery artwork.');
  } catch (error) {
    throw Error(step + ': ' + (error.message || '').replace(/#(?:verify|reset)=[^\s"']+/g, '#[redacted]'));
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
