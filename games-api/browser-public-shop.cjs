const assert = require('node:assert/strict');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.MYSTIC_TEST_CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    page.setDefaultTimeout(5000);
    const errors = [], writes = [], intercepted = [];
    let simulateOwnership = false;
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === '/games-api/commerce/checkout') {
        intercepted.push(req.postDataJSON());
        return route.fulfill({status:409,json:{detail:'Intercepted locally.'}});
      }
      if (simulateOwnership && url.pathname === '/games-api/commerce' && req.method() === 'GET') {
        const response = await route.fetch();
        const json = await response.json();
        json.ownership = [{game:'memory',world:'life',source:'checkout'}];
        return route.fulfill({response,json});
      }
      if (req.method() !== 'GET' && /^\/games-api\/(commerce|library)/.test(url.pathname)) {
        writes.push(url.pathname);
        return route.abort();
      }
      return route.continue();
    });
    const button = name => page.getByRole('button',{name,exact:true});
    const email = 'shop@example.com';
    const credentials = async () => {
      await page.fill('#email',email);
      await page.fill('#password','disposable shop password');
    };
    for (const [offer,label] of [['both','Memory Gardens and Mystic Treasures · £4.99'],
                                 ['memory','Memory Gardens · £2.99'],['treasures','Mystic Treasures · £2.99']]) {
      await page.goto(platform);
      await page.locator('.platform-nav').getByText('Shop',{exact:true}).tap();
      await page.locator('.game-overview, #email').first().waitFor();
      assert.equal(new URL(page.url()).pathname,'/platform-preview/my-games.html');
      await page.locator('.game-overview').waitFor();
      assert.equal(await button('Upgrade · £2.99').count(),2);
      await page.getByText(/including applicable VAT/).waitFor();
      assert.equal(await page.locator('.library-card:visible,.library-session:visible, #staging-commerce details').count(),0);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      if (offer === 'both') await button('Both games · £4.99').tap();
      else await page.locator('[data-game-theme="'+offer+'"] button').tap();
      await page.locator('#intro').filter({hasText:label}).waitFor();
      if (offer === 'both') {
        await page.locator('#toggle').filter({hasText:'Create an account'}).tap();
        await credentials();
        await page.getByRole('checkbox',{name:'I accept the Terms & Conditions'}).check();
        await button('Create account').tap();
        await page.locator('.demo').filter({hasText:'verification link'}).waitFor();
        const {link} = await page.request.get(origin+'/fixture-inbox').then(r=>r.json());
        assert.equal(new URL(link).searchParams.get('intent'),'buy-both');
        await page.goto(link);
        await page.locator('.demo').filter({hasText:'has been verified'}).waitFor();
      }
      await credentials();
      await button('Sign in').tap();
      const review = page.locator('.selected-offer');
      await review.filter({hasText:label}).waitFor();
      assert.equal(await page.locator('dialog[open]').count(),0);
      await review.getByRole('button').tap();
      const dialog = page.getByRole('dialog',{name:'Confirm immediate digital supply'});
      await dialog.waitFor();
      assert.equal(await dialog.locator(':checked').count(),0);
      assert.equal(intercepted.length,0);
      await button('Back').tap();
      await page.getByText('Checkout closed.',{exact:true}).waitFor();
      assert.equal(intercepted.length,0);
      await review.getByRole('button').tap();
      for (const box of await dialog.getByRole('checkbox').all()) await box.check();
      await dialog.locator('[type=submit]').tap();
      await page.getByText('Intercepted locally.',{exact:true}).waitFor();
      assert.equal(intercepted.length,1);
      const {selection,consent} = intercepted.pop();
      assert.deepEqual(selection,{type:'games',games:offer === 'both' ? ['memory','treasures'] : [offer]});
      assert(consent.immediate_supply && consent.acknowledge_loss);
      if (offer === 'both') {
        simulateOwnership = true;
        await page.reload();
        await review.filter({hasText:'already own'}).waitFor();
        assert.equal(await review.getByRole('button').count(),0);
        assert.equal(await page.locator('.game-overview button').count(),1);
        simulateOwnership = false;
      }
      await button('Sign out').tap();
      await page.waitForURL(platform+'account.html#signin');
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(writes,[]);
    assert.deepEqual(intercepted,[]);
  } finally { await browser.close(); }
})().catch(error => {
  console.error(error.message.split('Call log:')[0].replace(/#verify=\S+/g,'[redacted]'));
  process.exitCode = 1;
});
