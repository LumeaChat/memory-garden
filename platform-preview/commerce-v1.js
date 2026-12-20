/* The public design preview never initiates Checkout. */
(async () => {
  if (location.hostname === 'github.io' || location.hostname.endsWith('.github.io')) return;
  const root = document.querySelector('#staging-commerce');
  if (!root) return;
  const {games,worlds,money,thankYou,ownershipPanel,shopPanel,confirmChoice} = MysticPurchase;
  const routes = {
    library:'my-games.html',
    choose:game => 'my-games.html?game=' + game + '#sanctuaries-' + game,
    play:(game,id) => '../preview-500/launch-candidate/index.html?account=1&game=' + game + '&world=' + id
  };
  const params = new URLSearchParams(location.search);
  const initialGame = Object.hasOwn(games, params.get('game')) ? params.get('game') : '';
  const shop = MysticNav.shop;
  const detailGame = initialGame || Object.keys(games).find(game => location.hash === '#sanctuaries-' + game);
  const session = shop ? await window.MysticAccountReady : null;
  if (shop && !session) return;
  if (session?.guest) {
    // Public cards use only catalogue prices. Never fetch private commerce for a guest.
    root.hidden = false;
    root.replaceChildren();
    element('p','Choose an upgrade. All prices are in GBP, including applicable VAT.',root);
    function select(parent, id, label) {
      const choice = document.createElement('button');
      choice.className = 'button';
      choice.type = 'button';
      choice.textContent = label;
      choice.onclick = () => location.assign('account.html?intent=buy-' + id + '#signin');
      parent.append(choice);
    }
    MysticPurchase.gameOverview(root, game => game + '.html', (tile,game) =>
      select(tile,game,'Upgrade · ' + money(session.prices.single)));
    const bundle = document.createElement('p');
    bundle.style.textAlign = 'center';
    select(bundle,'both','Both games · ' + money(session.prices.both));
    MysticPurchase.upgradeMessage(bundle);
    root.append(bundle);
    return;
  }
  const returned = params.getAll('checkout').length === 1 && params.get('checkout') === 'returned';
  const orderId = location.hash.match(/^#order=([a-f0-9]{48})$/)?.[1];
  let state, busy = false;
  async function api(path, body) {
    const response = await fetch('/games-api/commerce' + path, {cache:'no-store', credentials:'same-origin', redirect:'error',
      ...(body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})});
    const result = await response.json();
    if (!response.ok) throw Error(result.detail || 'Test checkout is temporarily unavailable.');
    return result;
  }
  try {
    state = await api('');
  } catch {
    if (shop) {
      root.hidden = false;
      root.textContent = 'The shop is temporarily unavailable.';
    }
    return;
  }
  document.querySelector('#commerce-heading').hidden = shop;
  document.querySelector('#commerce-heading').textContent = shop ? 'Shop' : detailGame ? 'Game details' : 'Purchase history';
  const status = document.createElement('p');
  status.setAttribute('role','status');
  const offers = document.createElement('div');
  root.append(status, offers);

  function element(tag, label, parent = offers) {
    const node = document.createElement(tag);
    node.textContent = label;
    parent.append(node);
    return node;
  }
  function button(label, action, parent = offers) {
    const node = element('button',label,parent);
    node.type = 'button';
    node.className = 'button';
    node.onclick = async () => {
      if (busy) return;
      busy = true;
      node.setAttribute('aria-disabled','true');
      status.textContent = 'Checking your account…';
      try {
        if (await action() === false) return;
        state = await api('');
        render();
      } catch (error) {
        status.textContent = error.message;
        status.scrollIntoView({block:'nearest'});
      } finally {
        busy = false;
        node.removeAttribute('aria-disabled');
      }
    };
    return node;
  }
  const ownership = (game, world) => state.ownership.find(item => item.game === game && item.world === world);
  async function checkout(selection, resume = false) {
    const consent = resume ? null : await MysticCheckoutConsent(state.checkoutTerms, 'terms.html');
    if (!resume && !consent) {
      status.textContent = 'Checkout closed.';
      return;
    }
    const {url, order} = await api('/checkout', {selection, consent});
    let target;
    try {
      target = MysticCheckoutDestination({url, order, production: state.production});
    } catch (error) {
      status.textContent = error.message;
      status.scrollIntoView({block:'nearest'});
      return;
    }
    if (target) {
      location.assign(target);
      return;
    }
    status.textContent = order.status === 'expired' ? 'Checkout expired. You can start again.' :
      'Payment confirmation is pending. Refresh purchase status after Checkout finishes.';
  }
  function selectionFor(order) {
    return order.items[0][1] === 'life'
      ? {type:'games', games:order.items.map(([game]) => game)}
      : {type:'sanctuaries', game:order.items[0][0], worlds:order.items.map(([,world]) => world)};
  }
  function bundle(list, selection, parent) {
    if (list.length < 2) return;
    const fieldset = element('fieldset','',parent);
    element('legend','Choose a bundle',fieldset);
    const choices = list.map(([id,label]) => {
      const option = element('label','',fieldset);
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = id;
      option.append(input, ' ' + label + ' ');
      return input;
    });
    const buy = button('Select at least two', () => checkout(selection(picked())),fieldset);
    if (selection([]).type === 'games') {
      MysticPurchase.upgradeMessage(fieldset);
      fieldset.lastElementChild.style.setProperty('margin-top', '24px', 'important');
    }
    const picked = () => choices.filter(input => input.checked).map(input => input.value);
    const price = length => list.length === 2 && selection([]).type === 'games' ? 499 : ({2:149,3:199})[length];
    function refresh() {
      buy.disabled = picked().length < 2;
      buy.textContent = buy.disabled ? 'Select at least two' : (state.production ? 'Bundle · ' : 'Test bundle · ') + money(price(picked().length));
    }
    fieldset.onchange = refresh;
    refresh();
  }
  async function claim(game,id,crystals) {
    if (!await confirmChoice(id,crystals,game)) {
      status.textContent = '';
      return false;
    }
    await api('/claim',{game,world:id,method:crystals ? 'crystals' : 'complimentary'});
    status.textContent = worlds[id] + ' is ready to play in ' + games[game] + '.';
  }
  function purchaseReturn() {
    if (!returned) return;
    let expected;
    try { expected = sessionStorage.getItem('mystic-checkout-order'); } catch { /* No verified return. */ }
    const order = orderId && orderId === expected && state.orders.find(row => row.id === orderId);
    if (!order) {
      status.textContent = 'Check your purchase history for the latest status.';
      return;
    }
    if (order.status === 'fulfilled' && order.confirmation && !order.reviewEvents.length &&
        order.items.length && order.items.every(([game,id]) => ownership(game,id)?.source === 'checkout')) {
      const main = root.closest('main');
      if (main.classList.contains('show-purchase')) return;
      const page = thankYou(main,state,order,routes);
      main.classList.add('show-purchase');
      document.title = 'Thank you · Mystic Games';
      page.tabIndex = -1;
      page.focus({preventScroll:true});
      window.scrollTo(0,0);
      return;
    }
    const messages = {
      cancelled:'Checkout was cancelled.',
      expired:'Checkout expired. You can start again.',
      failed:'Payment was unsuccessful.',
      open:'Checkout is still open. Refresh purchase status after payment.',
      processing:'We’re waiting for payment confirmation. Refresh purchase status shortly.',
      creating:'Checkout is being prepared.'
    };
    status.textContent = messages[order.status] || 'This purchase needs review. Contact support@lumealuminaries.com.';
  }
  function render() {
    root.hidden = !shop && !detailGame && !state.pending && !state.orders.length && !params.has('checkout') && !status.textContent;
    offers.replaceChildren();
    for (const card of document.querySelectorAll('.library-card')) {
      const upgrade = card.querySelector('.secondary');
      if (!upgrade) continue;
      const game = card.dataset.game;
      if (!Object.hasOwn(games,game)) continue;
      upgrade.href = 'my-games.html?game=' + game + '#sanctuaries-' + game;
      const owned = ownership(game,'life');
      upgrade.textContent = owned ? 'View ownership' : 'Game details';
      if (owned && state.paidPlay) card.querySelector('.status').textContent = 'Full game · 500 levels';
    }
    if (state.pending) {
      const order = state.pending;
      element('p','Current checkout · ' + money(order.amount) + ' · ' + order.status);
      if (state.checkout && (order.status === 'open' || order.status === 'creating')) {
        button(state.production ? 'Resume checkout' : 'Resume test checkout', () => checkout(selectionFor(order), true));
      }
      if (order.status === 'open') button('Cancel checkout', async () => {
        if (!confirm(state.production ? 'Cancel this checkout?' : 'Cancel this test checkout?')) { status.textContent = ''; return false; }
        const result = await api('/cancel',{});
        status.textContent = result.status === 'cancelled' ? 'Checkout cancelled.' : 'Payment confirmation is pending.';
      });
      button('Refresh purchase status', async () => { status.textContent = 'Purchase status refreshed.'; });
    }
    const actions = {
      button, claim, checkout, bundle, play:routes.play,
      details:routes.choose,
      shop:game => 'my-games.html?view=shop&game=' + game + '#staging-commerce',
      buy:(game,id) => checkout({type:'sanctuaries',game,worlds:[id]})
    };
    if (session?.offer) {
      const selected = session.offer;
      const review = element('section','');
      review.className = 'selected-offer';
      element('h3',selected.label,review);
      MysticPurchase.upgradeMessage(review);
      if (selected.games.some(game => ownership(game,'life'))) {
        element('p','You already own part or all of this selection. Review your games below.',review);
      } else if (state.pending || !state.checkout) {
        element('p',state.pending ? 'Resolve your current checkout first.' : 'Checkout is currently unavailable.',review);
      } else {
        element('p','Including applicable VAT. Review the terms before continuing.',review);
        button('Review purchase', () => checkout({type:'games',games:selected.games}),review);
      }
    }
    if (shop) shopPanel(offers,state,actions,detailGame);
    else if (detailGame) ownershipPanel(offers,state,detailGame,actions);
    if (state.orders.length) {
      const history = element('details','');
      element('summary','Purchase history',history);
      const list = element('ul','',history);
      for (const order of state.orders) {
        const descriptions = order.items.map(([game,world]) => games[game] + (world === 'life' ? ' upgrade' : ' · ' + worlds[world]));
        const line = element('li',descriptions.join(', ') + ' · ' + money(order.amount) + ' · ' + order.status +
          (order.reviewEvents.length ? ' · Payment review recorded' : ''),list);
        if (order.confirmation) {
          if (state.production) button('Retry confirmation email', async () => {
            const result = await api('/confirmation/' + encodeURIComponent(order.id) + '/retry', {});
            status.textContent = result.message;
          }, line);
          const receipt = element('a','Download purchase confirmation',line);
          receipt.href = '/games-api/commerce/confirmation/' + encodeURIComponent(order.id);
          line.insertBefore(document.createTextNode(' · '),receipt);
        }
      }
    }
    purchaseReturn();
    if (detailGame && !returned && !shop && location.hash === '#sanctuaries-' + detailGame) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView();
    }
  }
  if (params.get('checkout') === 'cancelled') status.textContent = 'You left Checkout. Resume or cancel the pending order below.';
  if (returned) {
    // Revalidate the authenticated order instead of restoring a cached thank-you page.
    addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
    addEventListener('storage', event => {
      if (event.key === 'mystic-staging-sign-in-change') location.replace(routes.library);
    });
  }
  addEventListener('staging-library-ready', render);
  render();
  if (!state.pending && initialGame && location.hash === '#sanctuaries-' + initialGame) {
    document.getElementById('sanctuaries-' + initialGame).scrollIntoView();
  } else if (initialGame || params.has('checkout')) root.scrollIntoView();
})();
