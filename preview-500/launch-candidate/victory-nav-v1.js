/* Reuse the approved menu chrome after a successfully committed round. */
window.showVictoryNavigation = function(game, state, from) {
  if (document.getElementById('victory-header')) return;
  const style = document.createElement('style'); style.textContent = "\n#victory-header,#victory-nav{box-sizing:border-box;position:fixed;left:50%;transform:translateX(-50%);width:min(100%,440px);display:flex;align-items:center;justify-content:space-between;gap:8px;z-index:120;background:#203d36;color:#fff0d3;padding:8px 14px;margin:0;font:16px system-ui}\n#victory-header{top:0;padding-top:max(8px,env(safe-area-inset-top));min-height:60px;background:linear-gradient(180deg,#588a79,#315d50);border-radius:22px;border:1px solid #bca56e;box-shadow:inset 0 2px 3px #ffffff38,inset 0 -3px 4px #00000020,0 4px 8px #0005;}\n#victory-nav{bottom:0;justify-content:space-evenly;padding-bottom:max(12px,env(safe-area-inset-bottom));background:#102624}\n#victory-header button,#victory-nav button{box-sizing:border-box;font:inherit;color:#fff0d3;border:1px solid #c9b78c;border-radius:50%;cursor:pointer;padding:8px;min-height:44px}\n#victory-header button[data-action=profile]{background:linear-gradient(145deg,#79638d,#423550)}\n#victory-header button[data-action=settings]{background:linear-gradient(145deg,#62778d,#394c63)}\n#victory-header svg,#victory-nav svg{width:26px;height:26px;vertical-align:middle}\n#victory-header .wallet{display:flex;align-items:center;gap:5px;font-weight:650;font-variant-numeric:tabular-nums}\n#victory-header .gold{color:#e4bd70}\n#victory-header .gem{width:30px;height:30px;background:url('https://gcdn.picsart.com/editing-temp/0ad52c9d-8734-46b4-993f-6b3e5acb1f5a.png') 6.8% 8.5%/320% auto no-repeat;clip-path:polygon(49% 9%,53% 10%,66% 28%,65% 69%,59% 83%,51% 92%,43% 85%,37% 71%,34% 29%,45% 12%)}\n#victory-nav .nav{--top:#487267;--bottom:#24483e;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;flex:1;min-width:0;aspect-ratio:1;max-width:76px;padding:5px;font-weight:600;background:radial-gradient(ellipse at 32% 18%,#ffffff24,transparent 58%),linear-gradient(155deg,var(--top),var(--bottom));box-shadow:inset 0 2px 3px #ffffff42,inset 0 0 0 3px #ffffff16,inset 0 -5px 5px #00000030,0 4px 0 #091e1b,0 7px 9px #0006}\n#victory-nav .nav[data-action=garden]{--top:#66845a;--bottom:#344c34}\n#victory-nav .nav[data-action=cards]{--top:#79638d;--bottom:#423550}\n#victory-nav .nav[data-action=shop]{--top:#986746;--bottom:#63432e}\n#victory-nav .nav span{font-size:10px;line-height:1.05;white-space:normal;text-align:center}\n#victory-nav .nav svg{filter:drop-shadow(0 1px 1px #0006)}\n#victory-nav .nav:active{transform:translateY(2px)}\nbody.victory-navigation #playheader,body.victory-navigation #playnav,body.victory-navigation .candidate-tools{display:none!important}\nbody.victory-navigation #world{top:calc(60px + env(safe-area-inset-top));bottom:calc(100px + env(safe-area-inset-bottom));height:auto;max-height:none}\nbody.victory-navigation #win{padding-top:calc(76px + env(safe-area-inset-top));padding-bottom:calc(110px + env(safe-area-inset-bottom));overflow-y:auto}\nbody.victory-navigation #win article{max-height:100%;overflow:auto}\nbody.victory-navigation #celebrate-collection,body.victory-navigation #celebrate-menu,body.victory-navigation #celebrate-close{display:none!important}\n#victory-header button:focus-visible,#victory-nav button:focus-visible{outline:2px solid #fff;outline-offset:3px}\n#victory-profile{background:#1a3932;color:#fff0d2;border:1px solid #bba475;border-radius:16px;width:min(90%,360px);padding:20px}\n#victory-profile::backdrop{background:#0009}\n#victory-profile button{min-height:44px}\n\n/* Approved compact, continuous icon-only navigation. */\n:is(#menunav,#victory-nav){display:flex;align-items:stretch;justify-content:center;gap:0;box-sizing:border-box;width:min(92%,380px);height:56px;padding:0;margin:8px auto max(8px,env(safe-area-inset-bottom));border:1px solid #bca56e;border-radius:22px;overflow:hidden;background:linear-gradient(180deg,#659585,#315c50);box-shadow:inset 0 2px 3px #ffffff38,0 4px 8px #0005}\n:is(#menunav,#victory-nav) .nav{flex:1;min-width:0;max-width:none;min-height:44px;height:100%;aspect-ratio:auto;border:0;border-radius:0;border-right:1px solid #173b3455;padding:6px;outline:none;color:#f8dfab;background:linear-gradient(180deg,#588a79,#315d50);box-shadow:inset 0 1px 2px #ffffff18;display:grid;place-items:center}\n:is(#menunav,#victory-nav) .nav:last-child{border-right:0}\n:is(#menunav,#victory-nav) .nav.active{background:linear-gradient(160deg,#7ccbb0,#348b71 58%,#24614e);box-shadow:inset 0 2px 3px #d6ffe0aa,inset 0 -2px 3px #e6d29188;outline:none}\n:is(#menunav,#victory-nav) .nav svg{width:26px;height:26px;filter:drop-shadow(0 2px 1px #17382c88)}\n:is(#menunav,#victory-nav) .nav:active{transform:none;filter:brightness(.92)}\n:is(#menunav,#victory-nav) .nav:focus-visible{outline:2px solid #fff4d9;outline-offset:-4px}\n\n#victory-nav{position:fixed;left:50%;bottom:0;transform:translateX(-50%);z-index:120}body.victory-navigation #world{bottom:calc(76px + env(safe-area-inset-bottom))}body.victory-navigation #win{padding-bottom:calc(86px + env(safe-area-inset-bottom))}"; document.head.append(style);
  const wrap = document.createElement('div');
  wrap.innerHTML = "<header id=\"victory-header\"><button data-action=\"profile\" aria-label=\"Profile\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"8\" r=\"4\"/><path d=\"M4 22v-3a8 8 0 0 1 16 0v3\"/></svg></button><div class=\"wallet\" role=\"group\" aria-label=\"Rare crystals\"><i class=\"gem\" aria-hidden=\"true\"></i><span id=\"victory-crystals\">—</span></div><div class=\"wallet gold\" role=\"group\" aria-label=\"Mystic Coins\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><circle cx=\"12\" cy=\"12\" r=\"10\"/><circle cx=\"12\" cy=\"12\" r=\"7\"/><path d=\"m12 6 1.5 4.5L18 12l-4.5 1.5L12 18l-1.5-4.5L6 12l4.5-1.5z\"/></svg><span class=\"coins\" id=\"victory-coins\">—</span></div><button data-action=\"settings\" aria-label=\"Settings\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M9 3h6l1 3 3 1 3 5-2 2v3l-5 4-3-1-3 1-5-4v-3l-2-2 3-5 3-1z\"/><circle cx=\"12\" cy=\"12\" r=\"3\"/></svg></button></header><footer id=\"victory-nav\" aria-label=\"Main navigation\"><button type=\"button\" class=\"nav\" data-action=\"home\" aria-label=\"Home\" title=\"Home\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M3 11 12 3l9 8\" fill=\"none\" stroke=\"#ffe8b0\" stroke-width=\"2.4\"/><path d=\"M5 10 12 4l7 6v11h-5v-6h-4v6H5z\" fill=\"#eacb87\" stroke=\"#fff0c8\" stroke-width=\".7\"/></svg></button><button type=\"button\" class=\"nav\" data-action=\"garden\" aria-label=\"Sanctuaries\" title=\"Sanctuaries\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 21V10a7 7 0 0 1 14 0v11M3 21h18M12 19v-8m0 5-4-3m4 0 4-4\"/></svg></button><button type=\"button\" class=\"nav\" data-action=\"cards\" aria-label=\"Mystic Gallery\" title=\"Mystic Gallery\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"5\" width=\"15\" height=\"16\" rx=\"2\" transform=\"rotate(-12 10 13)\"/><rect x=\"8\" y=\"3\" width=\"14\" height=\"16\" rx=\"2\" fill=\"#326657\"/><circle cx=\"17.5\" cy=\"7\" r=\"1.5\" fill=\"currentColor\"/><path d=\"m9 17 5-6 3 3 2-2 2 5z\" fill=\"currentColor\" stroke=\"none\"/></svg></button><button type=\"button\" class=\"nav\" data-action=\"shop\" aria-label=\"Shop\" title=\"Shop\"><svg viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><path d=\"M5 8h14l2 13H3zM8 8V6a4 4 0 0 1 8 0v2\"/></svg></button></footer><dialog id=\"victory-profile\"><h2>Profile</h2><p>Progress and balances are saved on this browser. Profiles and account sync are unavailable in this candidate.</p><form method=\"dialog\"><button>Close</button></form></dialog>";
  document.body.append(wrap);
  document.body.classList.add('victory-navigation');
  document.getElementById('victory-crystals').textContent = MysticLaunch.crystals(state);
  document.getElementById('victory-coins').textContent = state.wallet.coins;
  addVictoryPurchaseReminder(game, state);
  const profile = document.getElementById('victory-profile');
  if (MysticLaunch.guest) {
    profile.querySelector('h2').textContent = 'Guest session';
    const panel = document.createElement('div');
    profile.querySelector('p').replaceWith(panel);
    MysticGuestPolicy.profile(panel, game);
  }
  const playerButton = wrap.querySelector('[data-action=profile]');
  if (MysticLaunch.cloud) bindPlayerAvatar(playerButton);
  else playerButton.onclick = () => profile.showModal();
  wrap.querySelector('[data-action=settings]').onclick = () => document.getElementById('round-settings-button').click();
  for (const button of wrap.querySelectorAll('#victory-nav button')) button.onclick = () => {
    const view = button.dataset.action;
    if (view === 'garden') { MysticLaunch.returnToMap(game, from); return; }
    location.assign(MysticLaunch.candidateUrl('index',{game,view}));
  };
};

/* Show offers after the verified win and filter the catalogue by confirmed ownership. */
async function addVictoryPurchaseReminder(game, state) {
  const next = document.getElementById(game === 'memory' ? 'celebrate-next' : 'next');
  if (!next || document.getElementById('victory-purchase')) return;
  const launch = window.MysticLaunch;
  const paid = state.limits[0] > 100;
  const section = document.createElement('section');
  section.id = 'victory-purchase';
  section.setAttribute('aria-label','Discover Mystic Games');
  const css = document.createElement('style');
  css.textContent = `
    #victory-purchase{box-sizing:border-box;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px 0;text-align:center;margin:7px auto 0;padding:7px 6px;border:1px solid #d5bd8570;border-radius:14px;background:#24473e;width:100%;max-width:380px;color:#fff4d9;font:13px/1.25 system-ui}
    #victory-purchase[hidden],#victory-purchase [hidden]{display:none!important}
    #victory-purchase .offer-heading,#victory-purchase .offer-footer{grid-column:1/-1}
    #victory-purchase .offer-heading{font-size:15px;font-weight:650;color:#ffe5ad}
    #victory-purchase .offer-panel{display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:3px;min-width:0;padding:2px 5px}
    #victory-purchase .offer-panel:only-of-type{grid-column:1/-1}
    #victory-purchase .offer-panel strong{font-size:14px}
    #victory-purchase .offer-panel span{font-size:12px;line-height:1.25}
    #victory-purchase .offer-links{display:grid;justify-items:center;gap:0;margin-top:auto;width:100%}
    #victory-purchase a,#victory-purchase button{box-sizing:border-box;font:600 13px/1.2 system-ui!important;min-height:44px;display:inline-flex;align-items:center;justify-content:center;max-width:100%;width:auto!important;margin:0!important;padding:4px 6px!important;cursor:pointer;text-align:center;text-shadow:none!important}
    #victory-purchase a{color:#ffe2a2;text-decoration:underline}
    #victory-purchase button{background:linear-gradient(var(--game-top),var(--game-mid),var(--game-bottom))!important;color:var(--game-ink)!important;border:1px solid var(--game-rim)!important;border-radius:10px;box-shadow:none!important}
    body.round-page.complete[data-game-theme="memory"] #world #celebrate #celebrate-next,body.round-page[data-game-theme="treasures"].victory-navigation #win #next{width:fit-content!important;max-width:100%;padding:10px 24px!important;align-self:center;display:block;margin-inline:auto}
    body.round-page.complete[data-game-theme="memory"] #world #celebrate #celebrate-view{display:block;width:fit-content!important;max-width:100%;margin:0 auto!important;padding:4px 8px!important;background:transparent!important;border:0!important;box-shadow:none!important;color:#ffe2a2!important;text-decoration:underline;text-shadow:none;font-weight:600;min-height:44px}
    #victory-purchase a.offer-button{background:#e0c17f!important;color:#17372f!important;border:1px solid #f1d8a0!important;border-radius:10px;box-shadow:none!important;text-decoration:none}
    #victory-purchase small{font-size:10px;color:#fff4d9}
    #victory-purchase .explore{border-left:1px solid #d5bd8550}
    #victory-purchase.single{grid-template-columns:1fr}
    #victory-purchase.single .offer-panel{grid-column:1/-1;border-left:0}
    #victory-purchase a:focus-visible,#victory-purchase button:focus-visible{outline:2px solid #fff;outline-offset:2px}
    body.round-page.complete[data-game-theme="memory"] #world #celebrate>div:last-child{max-height:49dvh;overflow-y:auto}
    body.round-page.complete[data-game-theme="memory"].memory-full-sanctuary #world #celebrate>div:last-child{max-height:none;overflow:visible}
    #victory-upgrade-info{width:min(90%,360px);box-sizing:border-box;background:#1a3932;color:#fff0d2;border:1px solid #bba475;border-radius:16px;padding:20px}
    #victory-upgrade-info::backdrop{background:#0009}
    #victory-upgrade-info button{min-height:44px}
  `;
  document.head.append(css);
  next.parentElement.append(section);
  section.classList.add('single');
  section.innerHTML = '<strong class="offer-heading">Discover your next adventure.</strong>';
  if (!paid) {
    section.insertAdjacentHTML('beforeend','<div class="offer-panel"><strong>Upgrade this game</strong><span>500 levels and more sanctuaries.</span><div class="offer-links"><a href="#victory-upgrade-info">Find out more</a><button type="button">Upgrade · £2.99</button></div></div><small class="offer-footer">One-off payment · No ads · No subscription<strong class="upgrade-message">NO ADS - NO SUBSCRIPTIONS</strong></small>');
    const info = document.createElement('dialog');
    info.id = 'victory-upgrade-info';
    info.innerHTML = '<h2>Unlock the full game · £2.99</h2><strong class="upgrade-message">NO ADS - NO SUBSCRIPTIONS</strong><p>Continue this free sanctuary through level 500 and immediately choose your first full game sanctuary with 500 levels. No crystals required. Keep all your rewards and progress. Unlock further sanctuaries for £0.99 each or ten collected crystals.</p><p>One-off payment • No ads • No subscription</p><p>Payments are not enabled in this preview.</p><form method="dialog"><button>Close</button></form>';
    document.body.append(info);
    section.querySelector('a').onclick = event => {event.preventDefault();info.showModal();};
    if (launch.cloud) info.querySelector('p:nth-of-type(3)').textContent = 'Test checkout confirms your upgrade.';
    if (launch.guest) {
      info.querySelector('p').textContent = 'Continue Tree of Life through level 500 and choose one complimentary sanctuary. Further sanctuaries cost £0.99 or 10 crystals each.';
      info.querySelector('p:nth-of-type(3)').textContent = 'Upgrades require a confirmed account. Guest progress and rewards are temporary.';
    }
    section.querySelector('button').onclick = async event => {
      if (launch.guest) return MysticGuestPolicy.account(game, 'upgrade');
      if (!launch.cloud) return info.showModal();
      const button = event.currentTarget;
      button.disabled = true;
      try {
        await MysticInterface.checkout({type:'games',games:[game]});
      } catch (error) {
        let status = section.querySelector('[role=status]');
        if (!status) {
          status = document.createElement('small');
          status.className = 'offer-footer';
          status.setAttribute('role','status');
          section.append(status);
        }
        status.textContent = error.message;
        button.disabled = false;
      }
    };
  }
  section.hidden = paid;
  try {
    const others = Object.keys(launch.names).filter(id => id !== game);
    const hasOffers = launch.cloud
      ? MysticInterface.unownedGames(others, (await MysticInterface.commerce()).ownership).length > 0
      : (await Promise.all(others.map(id => launch.snapshot(id,'life')))).some(s => s.limits[0] === 100);
    if (hasOffers) {
      const explore = document.createElement('div');
      explore.className = 'offer-panel' + (!paid ? ' explore' : '');
      explore.innerHTML = paid ? '<strong>Enjoying Mystic Games?</strong><a class="offer-button">Explore our games</a>' : '<strong>Explore our games</strong><span>Discover more Mystic Games.</span><div class="offer-links"><a class="offer-button">Explore our games</a></div>';
      explore.querySelector('a').href = launch.candidateUrl('index',{game,view:'explore'});
      section.insertBefore(explore,section.querySelector('.offer-footer'));
      if (!paid) section.classList.remove('single');
      section.hidden = false;
    }
  } catch (error) { console.warn('Explore catalogue unavailable',error); }
  if (section.hidden) {
    const panel = document.createElement('div');
    panel.className = 'offer-panel';
    panel.innerHTML = '<strong>Revisit your discoveries</strong><a class="offer-button">View your collection</a>';
    panel.querySelector('a').href = launch.candidateUrl('index',{game,view:'cards'});
    section.append(panel);
    section.hidden = false;
  }
}
