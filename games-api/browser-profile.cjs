const assert = require('node:assert/strict');
const {chromium} = require(process.env.MYSTIC_TEST_PLAYWRIGHT);
const origin = process.argv[2];
const platform = origin + '/platform-preview/';
const email = 'profile-browser@example.com';
const password = 'a disposable browser profile password';

async function checkCircularAvatar(tile, radio) {
  const {size, radius, border, background, width, height} = await tile.evaluate(label => {
    const image = label.querySelector('img');
    const style = getComputedStyle(label);
    const rect = label.getBoundingClientRect();
    return {size:image.getBoundingClientRect().width, radius:getComputedStyle(image).borderRadius,
      border:style.borderTopWidth, background:style.backgroundColor, width:rect.width, height:rect.height};
  });
  assert(size > 48 && width >= 44 && height >= 44);
  assert.equal(radius,'50%');
  assert.equal(border,'0px');
  assert.equal(background,'rgba(0, 0, 0, 0)');
  await radio.focus();
  await radio.press('Space');
  assert(await radio.isChecked());
  const image = tile.locator('img');
  assert.match(await image.evaluate(el => getComputedStyle(el).boxShadow), /rgb\(244, 203, 115\)/);
  assert.equal(await image.evaluate(el => getComputedStyle(el).outlineStyle),'solid');
}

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
    await page.goto(platform + 'account.html#register');
    await page.getByText('Choose an avatar (optional)',{exact:true}).tap();
    assert.equal(await page.locator('.registration-avatars input[value^="avatar-"]').count(),16);
    assert(await page.getByRole('radio',{name:'Skip for now'}).isChecked());
    const dragon = page.getByRole('radio',{name:'Dragon',exact:true});
    const dragonTile = page.locator('.registration-avatars label').filter({has:dragon});
    assert.equal((await dragonTile.textContent()).trim(),'');
    await checkCircularAvatar(dragonTile, dragon);
    await page.getByLabel('Display name (optional)').fill('New Willow');
    await page.locator('#email').fill(email);
    await page.locator('#password').fill(password);
    await page.getByRole('checkbox',{name:'I accept the Terms & Conditions'}).check();
    await page.getByRole('button',{name:'Create account',exact:true}).tap();
    await page.getByText('If eligible, check your email.',{exact:true}).waitFor();
    const {link} = await context.request.get(origin + '/fixture-inbox').then(r => r.json());
    assert.equal((await post('verify',{token:new URL(link).hash.slice(8)})).status(),200);
    assert.equal((await post('login',{email,password})).status(),200);
    for (const game of ['memory','treasures']) assert.equal((await post('library',{game})).status(),200);
    await page.goto(platform + 'my-games.html');
    await page.getByRole('link',{name:'Player profile'}).tap();
    await page.getByRole('heading',{name:'New Willow',exact:true}).waitFor();
    assert.equal(await page.locator('#avatar-grid input:checked').inputValue(),'avatar-16');
    assert(await page.locator('#selected-medallion img').evaluate(async image => {
      await image.decode();
      return image.naturalWidth === 256;
    }));
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const header = page.locator('.profile-bar');
    const start = await header.boundingBox();
    assert.equal(await header.evaluate(el => getComputedStyle(el).backgroundColor),'rgb(16, 40, 36)');
    await page.evaluate(() => window.scrollTo(0, 420));
    assert(await page.evaluate(() => window.scrollY > 0));
    assert.equal((await header.boundingBox()).y,start.y);
    const shortcut = page.getByRole('navigation',{name:'Profile navigation'})
      .getByRole('link',{name:'Name and avatar'});
    await shortcut.focus();
    await shortcut.press('Enter');
    await page.waitForURL(/#identity-title$/);
    const heading = page.getByRole('heading',{name:'Name and avatar',exact:true});
    assert.equal(await heading.evaluate(el => document.activeElement === el),true);
    assert((await heading.boundingBox()).y >= start.height);
    const profileDragon = page.getByRole('radio',{name:'Dragon',exact:true});
    await checkCircularAvatar(page.locator('#avatar-grid label').filter({has:profileDragon}), profileDragon);
    await page.getByLabel('Display name (optional)').fill('Willow');
    await page.locator('#avatar-grid label').filter({has:page.getByRole('radio',{name:'Spiral Guardian'})}).tap();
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
      await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
      assert.equal(new URL(page.url()).searchParams.get('game'),game);
    }
    await page.goto(origin + '/preview-500/launch-candidate/index.html?guest=1&game=memory');
    await page.getByRole('button',{name:'Play level 1',exact:true}).waitFor();
    await page.getByRole('button',{name:'Profile',exact:true}).tap();
    await page.getByRole('heading',{name:'Guest session',exact:true}).waitFor();
    assert(page.url().includes('guest=1'));
    assert.equal(await page.locator('.avatar-option').count(),0);
    assert.equal(await page.locator('#registration-display-name').count(),0);
    console.log('My Games, both game profile controls, shared persistence and guest isolation passed.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
