const assert = require('node:assert/strict');
const {chromium} = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const email = 'profile-browser@example.com';
const password = 'a disposable browser profile password';

(async () => {
  const options = process.env.MYSTIC_TEST_CHROMIUM
    ? {executablePath:process.env.MYSTIC_TEST_CHROMIUM, args:['--no-sandbox']} : {};
  const browser = await chromium.launch(options);
  try {
    const context = await browser.newContext({viewport:{width:390,height:844}, hasTouch:true, reducedMotion:'reduce'});
    await context.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const post = (name, data) => context.request.post(origin + '/games-api/' + name,{headers:{Origin:origin},data});
    const {termsVersion} = await context.request.get(origin + '/games-api/health').then(r => r.json());
    assert.equal((await post('register',{email,password,terms_accepted:true,terms_version:termsVersion})).status(),202);
    const {link} = await context.request.get(origin + '/fixture-inbox').then(r => r.json());
    assert.equal((await post('verify',{token:new URL(link).hash.slice(8)})).status(),200);
    assert.equal((await post('login',{email,password})).status(),200);
    for (const game of ['memory','treasures']) assert.equal((await post('library',{game})).status(),200);
    await page.goto(platform + 'my-games.html');
    await page.getByRole('link',{name:'Player profile'}).tap();
    await page.getByLabel('Display name (optional)').fill('Willow');
    await page.locator('#avatar-grid label').filter({hasText:/^06Slot 6$/}).tap();
    await page.getByRole('button',{name:'Save profile'}).tap();
    await page.getByRole('heading',{name:'Willow',exact:true}).waitFor();
    for (const game of ['memory','treasures']) {
      await page.goto(origin + '/preview-500/launch-candidate/index.html?account=1&game=' + game);
      await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
      await page.getByRole('button',{name:'Profile',exact:true}).tap();
      await page.waitForURL(platform + 'profile.html?from=' + game);
      await page.getByRole('heading',{name:'Willow',exact:true}).waitFor();
      assert.equal(await page.locator('#avatar-grid input:checked').inputValue(),'avatar-06');
      await page.getByRole('link',{name:/Return to/}).tap();
      await page.waitForURL(new RegExp('game=' + game + '&view=home'));
    }
    await page.goto(origin + '/preview-500/launch-candidate/index.html?guest=1&game=memory');
    await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    await page.getByRole('button',{name:'Profile',exact:true}).tap();
    await page.getByRole('heading',{name:'Guest session',exact:true}).waitFor();
    assert(page.url().includes('guest=1'));
    console.log('My Games, both game profile controls, shared persistence and guest isolation passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
