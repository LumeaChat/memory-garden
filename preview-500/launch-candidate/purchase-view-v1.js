/* Presentation only. All claims, checkout and navigation are supplied by the caller. */
window.MysticPurchase = (() => {
  const assets = new URL('../assets/sanctuary-thumbs/', document.currentScript.src);
  const games = {memory:'Memory Garden', treasures:'Mystic Treasures'};
  const worlds = {moon:'Moonlight', tropical:'Tropical Paradise', forest:'Enchanted Forest'};
  const money = pence => new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'}).format(pence / 100);
  const owner = (state, game, world) => state.ownership.find(x => x.game === game && x.world === world);
  const chosen = (state, game) => Object.keys(worlds).find(id => owner(state,game,id)?.source === 'complimentary');
  function add(parent, tag, text, style) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (style) node.className = style;
    parent.append(node);
    return node;
  }
  function picture(parent, id) {
    const image = add(parent,'img');
    image.alt = '';
    image.src = new URL(id + '-empty.webp',assets).href;
  }
  function link(parent, text, href, label) {
    const node = add(parent,'a',text,'button');
    node.href = href;
    if (label) node.setAttribute('aria-label',label);
    return node;
  }
  function confirmChoice(world, crystals) {
    const label = worlds[world];
    const dialog = add(document.body,'dialog','','sanctuary-confirm');
    dialog.setAttribute('aria-labelledby','choice-heading');
    dialog.setAttribute('aria-describedby','choice-detail');
    picture(dialog,world);
    add(dialog,'h2',label).id = 'choice-heading';
    add(dialog,'p',crystals ? 'Use 10 crystals to unlock all 500 levels?' :
      'Choose this as your free sanctuary? You can choose one per upgraded game.').id = 'choice-detail';
    const form = add(dialog,'form');
    form.method = 'dialog';
    const cancel = add(form,'button','Cancel');
    cancel.value = 'cancel';
    cancel.autofocus = true;
    add(form,'button',crystals ? 'Use 10 crystals' : 'Choose for free','button').value = 'confirm';
    return new Promise(resolve => {
      dialog.addEventListener('close', () => {
        dialog.remove();
        resolve(dialog.returnValue === 'confirm');
      }, {once:true});
      dialog.showModal();
    });
  }

  function sanctuaries(parent, state, game, actions) {
    const selected = chosen(state,game);
    const entries = Object.entries(worlds);
    const owned = entries.filter(([id]) => owner(state,game,id));
    owned.sort(([a],[b]) => Number(b === selected) - Number(a === selected));
    const remaining = entries.filter(([id]) => !owner(state,game,id));
    function group(items, title, mode) {
      if (!items.length) return;
      add(parent,'h4',title);
      const grid = add(parent,'div','', 'sanctuary-grid ' + mode);
      for (const [id,label] of items) {
        const card = add(grid,'article','', 'sanctuary-card');
        const art = add(card,'div','', 'sanctuary-picture');
        picture(art,id);
        if (mode === 'locked') add(art,'span','🔒','purchase-lock').setAttribute('aria-label','Locked');
        const body = add(card,'div','', 'sanctuary-info');
        add(body,'h5',label);
        const row = add(body,'div','', 'sanctuary-actions');
        if (mode === 'owned') {
          if (state.paidPlay) link(row,'Play',actions.play(game,id),'Play ' + label + ' in ' + games[game]);
          else add(row,'span','Owned');
        } else if (!state.pending && state.claims) {
          const locked = mode === 'locked';
          actions.button(locked ? '10 crystals' : 'Choose for free', () => actions.claim(game,id,locked),row);
          if (locked && state.checkout) actions.button('£0.99', () => actions.buy(game,id),row);
        }
      }
    }
    group(owned,'Your sanctuaries','owned');
    group(remaining,selected ? 'More sanctuaries' : 'Choose your free sanctuary',selected ? 'locked' : 'free');
    return selected ? remaining : [];
  }

  function thankYou(parent, state, order, routes) {
    const page = add(parent,'section','', 'purchase-thanks');
    const hero = add(page,'div','', 'purchase-hero');
    picture(hero,order.items[0][1]);
    add(hero,'h1','Thank you for choosing Mystic Games! Your next adventure awaits.');
    const body = add(page,'div','', 'purchase-summary');
    add(body,'p','Purchase confirmed · ' + money(order.amount),'purchase-total');
    for (const [game,id] of order.items) {
      const row = add(body,'article','', 'purchase-item');
      picture(row,id);
      const item = add(row,'div');
      const upgrade = id === 'life';
      const due = upgrade && !chosen(state,game);
      add(item,'h2',games[game] + (upgrade ? ' upgrade' : ' · ' + worlds[id]));
      add(item,'p',(upgrade ? 'Tree of Life · ' : '') + '500 levels' +
        (due ? ' and one free sanctuary of your choice' : ''));
      if (due) link(row,'Choose your free sanctuary',routes.choose(game));
      else if (state.paidPlay) link(row,'Play',routes.play(game,id),'Play ' + (worlds[id] || 'Tree of Life') + ' in ' + games[game]);
    }
    add(body,'p','We hope your adventures bring you many moments of joy, discovery and relaxation. Enjoy your magical journey!','purchase-wish');
    add(body,'a','Return to My Games','purchase-return').href = routes.library;
    return page;
  }
  return {games, worlds, money, sanctuaries, thankYou, confirmChoice};
})();
