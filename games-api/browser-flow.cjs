const assert = require('node:assert/strict');
const path = require('node:path');
const { chromium } = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const email = 'player@example.com';
const password = 'a disposable test password';

(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? { executablePath: process.env.MYSTIC_TEST_CHROMIUM, args: ['--no-sandbox'] } : {};
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
    const text = async value => {
      try {
        await page.getByText(value, { exact: true }).waitFor({ timeout: 5000 });
      } catch {
        const status = await page.locator('.demo').textContent();
        throw Error('Expected status “' + value + '”, received “' + status + '”.');
      }
    };
    await page.route('https://gcdn.picsart.com/**', route => route.abort());
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.getByRole('link', {name:'Play for free'}).first().tap();
    await page.waitForURL(/platform-preview\/memory\.html/);
    await page.getByRole('button', { name: 'Play for free' }).tap();
    await page.getByRole('link', { name: 'Create a free account' }).tap();
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('checkbox', {name:'I accept the Terms & Conditions'}).check();
    await page.getByRole('button', { name: 'Create account' }).tap();
    await text('If eligible, check your email.');

    const receive = async () => {
      for (let attempt = 0; attempt < 20; attempt++) {
        const { link } = await fetch(origin + '/fixture-inbox').then(response => response.json());
        if (link) return link;
        await new Promise(resolve => setTimeout(resolve, 50));
      }
      throw Error('The local fixture did not receive mail.');
    };
    await page.goto(await receive());
    await text('Email verified. You can sign in.');
    assert(!page.url().includes('#verify='));
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).tap();
    await page.waitForURL(/my-games\.html/);
    await text('Signed in as ' + email);
    assert.equal(await page.getByRole('link', { name: 'Play', exact: true }).count(), 1);
    assert.equal(await page.getByRole('link', { name: 'Find out more', exact: true }).count(), 1);
    assert.match(await page.getByRole('link', { name: 'Play', exact: true }).getAttribute('href'), /game=memory$/);
    const geometry = await page.locator('.library-card').evaluateAll(cards => cards.map(card => {
      const box = card.getBoundingClientRect();
      return { x: box.x, right: box.right, y: box.y };
    }));
    assert(geometry[0].right <= geometry[1].x && geometry[0].y === geometry[1].y && geometry[1].right <= 390);
    if (process.env.MYSTIC_TEST_SCREENSHOT) await page.screenshot({path: process.env.MYSTIC_TEST_SCREENSHOT});
    await page.getByRole('link', {name:'Play',exact:true}).tap();
    await page.waitForURL(/launch-candidate\/index\.html.*account=1/);
    await page.getByRole('button',{name:'Play level 1',exact:true}).tap();
    await page.locator('[data-map-option="memory"]').tap();
    await page.locator('#play-level').tap();
    await page.waitForFunction(() => typeof preview !== 'undefined' && preview && playMode === 'memory');
    await page.waitForURL(/action=resume/);
    await page.reload({waitUntil:'domcontentloaded'});
    await page.locator('#board .tile').first().waitFor();
    assert.equal(await page.evaluate(() => preview),false);
    await page.goto(platform+'my-games.html');
    await page.getByRole('button', { name: 'Sign out' }).tap();
    await page.waitForURL(/account\.html#signin/);

    await page.getByRole('link', { name: 'Forgot password?' }).tap();
    await page.locator('#email').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).tap();
    await text('If eligible, check your email.');
    let link;
    for (let attempt=0; attempt<20; attempt++) {
      link = await receive();
      if (link.includes('#reset=')) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    assert(link.includes('#reset='));
    await page.goto(link);
    await page.locator('#password').fill('a new disposable test password');
    await page.getByRole('button', { name: 'Change password' }).tap();
    await text('Password changed. Please sign in again.');

    let apiRequests = 0;
    await page.route('https://preview-example.github.io/**', async route => {
      const name = new URL(route.request().url()).pathname.split('/').pop();
      if (route.request().url().includes('/games-api/')) apiRequests++;
      if (['account.html','welcome.css','accounts-v1.js'].includes(name)) {
        await route.fulfill({ path: path.resolve(__dirname, '../platform-preview', name) });
      } else await route.abort();
    });
    await page.goto('https://preview-example.github.io/account.html');
    assert(await page.locator('#email').isDisabled());
    assert(await page.locator('#password').isDisabled());
    assert.equal(apiRequests, 0);
    console.log('Mobile Chromium passed staging verification, sign-in, library, sign-out, reset and inert Pages.');
  } finally { await browser.close(); }
})().catch(error => {
  // Avoid printing Playwright call logs, which can include a test email link.
  console.error(error.name + ': ' + (error.message || '').split('\n')[0].replace(/#(?:verify|reset)=[^\s"']+/g, '#[redacted]'));
  process.exitCode = 1;
});
