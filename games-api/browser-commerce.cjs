const assert = require('node:assert/strict');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const email = 'checkout-browser@example.com';
const password = 'a disposable browser checkout password';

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
    assert.equal((await post(context,'register',{email,password})).status(),202);
    let link;
    for (let tries = 0; tries < 40 && !link; tries++) {
      ({link} = await context.request.get(origin + '/fixture-inbox').then(response => response.json()));
      if (!link) await new Promise(resolve => setTimeout(resolve,25));
    }
    assert(link);
    assert.equal((await post(context,'verify',{token:new URL(link).hash.slice(8)})).status(),200);
    assert.equal((await post(context,'login',{email,password})).status(),200);
    assert.equal((await post(context,'library',{game:'memory'})).status(),200);
    await page.goto(platform + 'my-games.html?intent=upgrade&game=memory');
    step = 'checkout and pending return';
    await page.getByRole('button',{name:'Test upgrade · £1.99',exact:true}).first().tap();
    await page.waitForURL(/checkout\.stripe\.com/);
    const checkout = page.url();
    await page.goto(platform + 'my-games.html?checkout=returned');
    await page.getByText('Current checkout · £1.99 · open',{exact:true}).waitFor();
    assert.equal(await page.getByText('Upgrade owned.',{exact:false}).count(),0);
    await page.getByRole('button',{name:'Resume test checkout'}).tap();
    await page.waitForURL(checkout);
    step = 'signed confirmation and complimentary sanctuary';
    await page.getByRole('button',{name:'Confirm fake test payment'}).tap();
    await page.waitForURL(/my-games\.html\?checkout=returned/);
    await page.getByText('Upgrade owned. Paid levels are awaiting gameplay verification.',{exact:true}).waitFor();
    page.once('dialog', dialog => dialog.accept());
    await page.getByRole('button',{name:'Choose for free',exact:true}).first().tap();
    await page.getByText('Moonlight · Owned. Gameplay awaiting verification.',{exact:true}).waitFor();
    step = 'fresh device restores ownership';
    const fresh = await browser.newContext({viewport:{width:390,height:844},hasTouch:true});
    await fresh.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    assert.equal((await post(fresh,'login',{email,password})).status(),200);
    const restored = await fresh.newPage();
    await restored.goto(platform + 'my-games.html');
    await restored.getByText('Moonlight · Owned. Gameplay awaiting verification.',{exact:true}).waitFor({timeout:7500});
    step = 'owned sanctuary remains gated in the game';
    await restored.getByRole('link',{name:'Play',exact:true}).tap();
    await restored.getByRole('button',{name:'Play level 1',exact:true}).waitFor({timeout:7500});
    await restored.locator('#menunav [data-action="garden"]').tap();
    const owned = restored.getByRole('button',{name:'Owned · play pending',exact:true});
    await owned.waitFor({timeout:7500});
    assert(await owned.isDisabled());
    console.log('Mobile Chromium passed fake Checkout, pending return, webhook ownership, restoration and paid-play gating.');
  } catch (error) {
    throw Error(step + ': ' + (error.message || '').split('\n')[0]);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
