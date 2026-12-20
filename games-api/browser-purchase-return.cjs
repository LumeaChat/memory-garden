// Standalone local UI fixture. No server, customer records or external requests.
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const assert = require('node:assert/strict');
const path = require('node:path');
const origin = 'https://games.example.test';
const library = origin + '/platform-preview/my-games.html';
const orderId = 'a'.repeat(48);
const otherId = 'b'.repeat(48);
const returned = library + '?checkout=returned#order=' + orderId;
const order = {id:orderId,items:[['memory','life']],amount:299,status:'open',confirmation:false,reviewEvents:[]};
const previous = {...order,id:otherId,items:[['treasures','life']],status:'fulfilled',confirmation:true};
const state = {checkout:true,claims:true,paidPlay:true,orders:[previous,order],pending:order,
  ownership:[{game:'treasures',world:'life',source:'checkout'}]};
const claims = [];

(async () => {
  const browser = await chromium.launch({executablePath:process.env.MYSTIC_TEST_CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844}});
    page.setDefaultTimeout(4000);
    const errors = [];
    page.on('pageerror',error => errors.push(error.message));
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const p = url.pathname;
      if (!p.startsWith('/games-api/')) return route.fulfill({path:path.join(__dirname,'..',p)});
      if (p === '/games-api/commerce/claim') {
        const data = route.request().postDataJSON();
        claims.push(data);
        state.ownership.push({game:data.game,world:data.world,source:data.method});
        return route.fulfill({json:{source:data.method}});
      }
      assert.equal(route.request().method(),'GET');
      const responses = {health:{accounts:'staging'},profile:{email:'fiction@example.test'},
        library:{games:[{game:'memory'},{game:'treasures'}]},commerce:state};
      return route.fulfill({json:responses[p.slice('/games-api/'.length)]});
    });
    const thanks = page.locator('.purchase-thanks');
    const status = page.locator('#staging-commerce > [role=status]');
    async function visit(url) {
      await page.goto(url);
      await page.reload();
      await page.locator('#staging-commerce:not([hidden])').waitFor({state:'attached'});
    }
    await visit(library);
    await page.evaluate(id => {
      window.MysticCheckoutDestination({url:'https://checkout.stripe.com/g/pay/cs_test_fixture',order:{status:'open',id}});
    }, orderId);
    for (const [value,message] of [['open','still open'],['processing','waiting'],['expired','expired'],['cancelled','cancelled']]) {
      order.status = value;
      state.pending = ['expired','cancelled'].includes(value) ? null : order;
      await visit(returned);
      assert.equal(await thanks.count(),0);
      assert.ok((await status.innerText()).includes(message));
    }
    order.status = 'fulfilled';
    state.pending = null;
    state.ownership.push({game:'memory',world:'life',source:'checkout'});
    await visit(returned);
    assert.equal(await thanks.count(),0);
    order.confirmation = true;
    for (const url of [library+'?checkout=returned',library+'?checkout=cancelled#order='+orderId,
                       library+'?checkout=returned#order='+otherId]) {
      await visit(url);
      assert.equal(await thanks.count(),0);
    }
    state.orders = [previous];
    await visit(returned);
    assert.equal(await thanks.count(),0);
    state.orders.push(order);
    order.status = 'processing';
    state.pending = order;
    await visit(returned);
    assert.equal(await thanks.count(),0);
    order.status = 'fulfilled';
    state.pending = null;
    await page.getByRole('button',{name:'Refresh purchase status'}).click();
    await thanks.waitFor();
    await page.reload();
    await thanks.waitFor();
    assert.match(await thanks.innerText(),/Memory Gardens upgrade/);
    assert.doesNotMatch(await thanks.innerText(),/Mystic Treasures/);
    assert.equal(await thanks.locator('a.button').count(),1);
    await thanks.locator('a.button').click();
    const options = page.locator('.sanctuary-grid.free').first();
    await options.waitFor();
    assert.equal(await options.locator('button').count(),3);
    const choice = options.locator('button').first();
    await choice.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog',{name:'Moonlight'});
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({state:'detached'});
    assert.equal(await choice.evaluate(b=>b===document.activeElement),true);
    assert.equal(claims.length,0);
    await choice.click();
    await dialog.getByRole('button',{name:'Choose for free'}).click();
    await page.getByRole('link',{name:'Play Moonlight in Memory Gardens'}).waitFor();
    assert.deepEqual(claims,[{game:'memory',world:'moon',method:'complimentary'}]);
    assert.match(await page.getByRole('link',{name:'Play Moonlight in Memory Gardens'}).getAttribute('href'),/account=1&game=memory&world=moon/);
    assert.equal(await page.locator('.sanctuary-grid.free button').count(),0);
    assert.equal(await page.locator('.purchase-lock').count(),2);
    assert.equal(await page.locator('.locked button').count(),4);
    for (const image of await page.locator('.sanctuary-card img').all()) {
      assert.match(await image.getAttribute('src'),/-(empty)\.webp$/);
      await image.evaluate(img=>img.decode());
    }
    await page.getByRole('link',{name:'Visit Shop'}).click();
    await page.locator('#staging-commerce fieldset input').first().check();
    await page.locator('#staging-commerce fieldset input').last().check();
    await page.getByRole('button',{name:'Test bundle · £1.49'}).waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(errors,[]);
    console.log('Verified exact returns, non-success states, reload, keyboard cancellation, claims, artwork, Play and bundle.');
  } finally { await browser.close(); }
})().catch(error=>{ console.error(error); process.exitCode=1; });
