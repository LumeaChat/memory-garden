const assert = require('node:assert/strict');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
(async () => {
  const browser = await chromium.launch({executablePath:process.env.MYSTIC_TEST_CHROMIUM});
  try {
    const page = await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
    page.setDefaultTimeout(6000);
    await page.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const nav = page.locator('.platform-nav');
    const go = name => nav.getByRole('link',{name,exact:true}).tap();
    const check = async active => {
      assert.deepEqual(await nav.locator('a').allTextContents(),['Explore Games','My Games','Shop']);
      if (active) assert.equal(await nav.locator('[aria-current]').textContent(),active);
      for (const width of [320,390,1280]) {
        await page.setViewportSize({width,height:800});
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth &&
          [...document.querySelectorAll('.platform-nav a')].every(a => {
            const b = a.getBoundingClientRect();
            return b.left >= 0 && b.right <= innerWidth && b.height >= 44 && b.bottom <= innerHeight &&
              a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2));
          })),active + ' at ' + width);
      }
    };
    const email = 'navigation@example.com';
    const credentials = async () => {
      await page.fill('#email',email);
      await page.fill('#password','local disposable password');
    };
    const submit = name => page.getByRole('button',{name,exact:true}).tap();
    await page.goto(platform);
    await page.locator('.platform-player:visible').waitFor();
    await check('Explore Games');
    await page.getByRole('link',{name:'Sign in',exact:true}).tap();
    await page.locator('#toggle').filter({hasText:'Create an account'}).tap();
    await credentials();
    await page.getByRole('checkbox',{name:'I accept the Terms & Conditions'}).check();
    await submit('Create account');
    await page.locator('.demo').filter({hasText:'verification link'}).waitFor();
    await page.locator('#toggle').tap();
    await credentials();
    const login = page.waitForResponse(r => r.url() === origin+'/games-api/login');
    await submit('Sign in');
    assert.equal((await login).status(),401);
    const {link} = await page.request.get(origin+'/fixture-inbox').then(r=>r.json());
    await page.goto(link);
    await page.locator('.demo').filter({hasText:'has been verified'}).waitFor();
    await credentials();
    await submit('Sign in');
    await page.waitForURL(platform+'#games');
    await page.locator('.platform-player .avatar-neutral').waitFor();
    await go('My Games');
    await page.locator('#library-empty a').waitFor();
    await check('My Games');
    assert.equal(await page.getByRole('link',{name:'Sign in'}).count(),0);
    assert(await page.locator('#staging-commerce').isHidden());
    await page.locator('#library-empty a').tap();
    await page.waitForURL(platform+'#games');
    await go('Shop');
    await page.locator('.game-overview').waitFor();
    await check('Shop');
    await page.locator('.platform-player').tap();
    await page.locator('#account-panels').waitFor();
    await check();
    await page.locator('#avatar-grid label').last().tap();
    await submit('Save profile');
    await page.locator('.platform-player img').waitFor();
    await page.goto(platform+'account.html?game=treasures&intent=upgrade#register');
    await page.waitForURL(platform+'my-games.html?game=treasures&intent=upgrade');
    await page.locator('.game-overview').waitFor();
    await go('My Games');
    await page.waitForURL(platform+'my-games.html');
    await page.locator('.platform-player img').waitFor();
    await page.locator('.library-card[data-game="treasures"]:visible').waitFor();
    await check('My Games');
    assert.equal(await page.locator('.library-card:visible').count(),1);
    await page.locator('.library-card:visible .secondary').tap();
    await page.locator('#commerce-heading').filter({hasText:'Game details'}).waitFor();
    await submit('Sign out');
    await page.waitForURL(platform+'account.html#signin');
    await page.goto(platform+'memory.html');
    await submit('Play for free');
    assert.match(await page.locator('[data-guest-entry]').getAttribute('href'), /guest=1&game=memory$/);
    await page.getByRole('link',{name:'Create a free account'}).tap();
    await page.fill('#email','selected@example.com');
    await page.fill('#password','another disposable password');
    await page.getByRole('checkbox',{name:'I accept the Terms & Conditions'}).check();
    await submit('Create account');
    await page.locator('.demo').filter({hasText:'verification link'}).waitFor();
    const selected = await page.request.get(origin+'/fixture-inbox?email=selected@example.com').then(r=>r.json());
    const verify = new URL(selected.link);
    assert.equal(verify.searchParams.get('game'),'memory');
    verify.searchParams.set('next','https://example.invalid');
    await page.goto(verify.href);
    await page.locator('.demo').filter({hasText:'has been verified'}).waitFor();
    await page.fill('#email','selected@example.com');
    await page.fill('#password','another disposable password');
    await submit('Sign in');
    await page.waitForURL(/launch-candidate\/index\.html\?account=1&game=memory/);
    await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    assert.deepEqual(errors,[]);
  } finally { await browser.close(); }
})();
