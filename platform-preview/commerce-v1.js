/* The public design preview never initiates Checkout. */
(async () => {
  if (location.hostname === 'github.io' || location.hostname.endsWith('.github.io')) return;
  const root = document.querySelector('#staging-commerce');
  if (!root) return;
  const games = {memory:'Memory Garden',treasures:'Mystic Treasures'};
  const worlds = {moon:'Moonlight',tropical:'Tropical Paradise',forest:'Enchanted Forest'};
  const params = new URLSearchParams(location.search);
  const initialGame = Object.hasOwn(games, params.get('game')) ? params.get('game') : '';
  let state, busy = false;
  const money = pence => new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(pence/100);
  async function api(path, body) {
    const response = await fetch('/games-api/commerce' + path, {cache:'no-store', credentials:'same-origin', redirect:'error',
      ...(body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)})});
    const result = await response.json();
    if (!response.ok) throw Error(result.detail || 'Test checkout is temporarily unavailable.');
    return result;
  }
  try {
    state = await api('');
    if (!state.checkout && !state.ownership.length) return;
  } catch { return; }
  root.hidden = false;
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
      busy = node.disabled = true;
      status.textContent = 'Checking your account…';
      try {
        await action();
        state = await api('');
        render();
      } catch (error) {
        status.textContent = error.message;
      } finally { busy = node.disabled = false; }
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
      target = MysticCheckoutDestination({url, order});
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
  function bundle(list, selection) {
    if (list.length < 2) return;
    const fieldset = element('fieldset','');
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
    const picked = () => choices.filter(input => input.checked).map(input => input.value);
    const price = length => list.length === 2 && selection([]).type === 'games' ? 299 : ({2:149,3:199})[length];
    function refresh() {
      buy.disabled = picked().length < 2;
      buy.textContent = buy.disabled ? 'Select at least two' : 'Test bundle · ' + money(price(picked().length));
    }
    fieldset.onchange = refresh;
    refresh();
  }
  function render() {
    offers.replaceChildren();
    for (const card of document.querySelectorAll('.library-card')) {
      const upgrade = card.querySelector('.secondary');
      if (!upgrade) continue;
      const game = card.dataset.game;
      if (!Object.hasOwn(games,game)) continue;
      upgrade.href = '#staging-commerce';
      const owned = ownership(game,'life');
      upgrade.textContent = owned ? 'View ownership' : 'Test upgrade';
      if (owned && state.paidPlay) card.querySelector('.status').textContent = 'Full game · 500 levels';
    }
    if (state.pending) {
      const order = state.pending;
      element('p','Current checkout · ' + money(order.amount) + ' · ' + order.status);
      if (state.checkout && (order.status === 'open' || order.status === 'creating')) {
        button('Resume test checkout', () => checkout(selectionFor(order), true));
      }
      if (order.status === 'open') button('Cancel checkout', async () => {
        if (!confirm('Cancel this test checkout?')) return;
        const result = await api('/cancel',{});
        status.textContent = result.status === 'cancelled' ? 'Checkout cancelled.' : 'Payment confirmation is pending.';
      });
      button('Refresh purchase status', async () => { status.textContent = 'Purchase status refreshed.'; });
    }
    const available = [];
    const sequence = initialGame ? [initialGame,...Object.keys(games).filter(game => game !== initialGame)] : Object.keys(games);
    for (const game of sequence) {
      element('h3',games[game]);
      if (!ownership(game,'life')) {
        available.push([game,games[game]]);
        if (state.checkout && !state.pending) button('Test upgrade · £1.99', () => checkout({type:'games',games:[game]}));
        continue;
      }
      element('p', state.paidPlay ? 'Upgrade owned · Tree of Life levels 1–500' :
        'Upgrade owned. Paid levels are awaiting gameplay verification.');
      const unowned = Object.entries(worlds).filter(([world]) => !ownership(game,world));
      const complimentary = Object.keys(worlds).some(world => ownership(game,world)?.source === 'complimentary');
      for (const [world,label] of Object.entries(worlds)) {
        const owner = ownership(game,world);
        const line = element('p',label);
        if (owner && state.paidPlay) {
          const play = element('a',' · Play',line);
          play.setAttribute('aria-label','Play ' + label + ' in ' + games[game]);
          play.href = '../preview-500/launch-candidate/index.html?account=1&game=' + game + '&world=' + world;
        } else if (owner) line.append(' · Owned. Gameplay awaiting verification.');
        if (owner || !state.claims || state.pending) continue;
        const method = complimentary ? 'crystals' : 'complimentary';
        button(complimentary ? 'Unlock · 10 crystals' : 'Choose for free', async () => {
          if (!confirm('Unlock ' + label + (complimentary ? ' for 10 crystals?' : ' for free?'))) return;
          await api('/claim',{game,world,method});
          status.textContent = label + ' ownership confirmed.';
        });
        if (complimentary && state.checkout) button('Test purchase · £0.99', () => checkout({type:'sanctuaries',game,worlds:[world]}));
      }
      if (complimentary && state.checkout && !state.pending) bundle(unowned, worlds => ({type:'sanctuaries',game,worlds}));
    }
    if (state.checkout && !state.pending) bundle(available, games => ({type:'games',games}));
    if (state.orders.length) {
      const history = element('details','');
      element('summary','Purchase history',history);
      const list = element('ul','',history);
      for (const order of state.orders) {
        const descriptions = order.items.map(([game,world]) => games[game] + (world === 'life' ? ' upgrade' : ' · ' + worlds[world]));
        const line = element('li',descriptions.join(', ') + ' · ' + money(order.amount) + ' · ' + order.status +
          (order.reviewEvents.length ? ' · Payment review recorded' : ''),list);
        if (order.confirmation) {
          const receipt = element('a','Download purchase confirmation',line);
          receipt.href = '/games-api/commerce/confirmation/' + encodeURIComponent(order.id);
          line.insertBefore(document.createTextNode(' · '),receipt);
        }
      }
    }
  }
  if (params.get('checkout') === 'returned') status.textContent = 'Checkout returned. Ownership appears after payment is verified.';
  if (params.get('checkout') === 'cancelled') status.textContent = 'You left Checkout. Resume or cancel the pending order below.';
  addEventListener('staging-library-ready', render);
  render();
  if (initialGame || params.has('checkout')) root.scrollIntoView();
})();
