/* Developer examples only. This static page has no account, checkout or storage adapter. */
const {games,worlds,thankYou,ownershipPanel,shopPanel,confirmChoice} = MysticPurchase;
const main = document.querySelector('main');
const orders = {
  upgrade: {amount:199, items:[['memory','life']]},
  both: {amount:299, items:[['memory','life'],['treasures','life']]},
  extra: {amount:99, items:[['memory','tropical']]},
  bundle: {amount:149, items:[['treasures','tropical'],['treasures','forest']]}
};
const routes = {choose:game => '#choose-' + game, play:() => '#play', library:'#owned'};
function render() {
  const view = location.hash.slice(1) || 'upgrade';
  for (const link of document.querySelectorAll('nav a')) {
    if (link.hash === '#' + view) link.setAttribute('aria-current','page');
    else link.removeAttribute('aria-current');
  }
  main.replaceChildren();
  const state = {paidPlay:true,claims:true,checkout:true,ownership:[]};
  if (Object.hasOwn(orders,view)) {
    thankYou(main,state,orders[view],routes);
    return;
  }
  const panel = document.createElement('section');
  panel.id = 'staging-commerce';
  panel.className = 'instructions';
  main.append(panel);
  const title = document.createElement('h2');
  const message = document.createElement('p');
  message.setAttribute('role','status');
  const grid = document.createElement('div');
  panel.append(title,message,grid);
  const examples = {pending:'We’re waiting for payment confirmation. Refresh purchase status shortly.',
    cancelled:'Checkout was cancelled.', expired:'Checkout expired. You can start again.',
    play:'Play opens the selected landscape in the signed-in game. This example stops here.'};
  if (Object.hasOwn(examples,view)) {
    title.textContent = 'My Games';
    message.textContent = examples[view];
    return;
  }
  const game = ['choose-treasures','ownership-treasures'].includes(view) ? 'treasures' : 'memory';
  title.textContent = view === 'upgrades' ? 'Shop' : 'Game details';
  const sequence = [game,...Object.keys(games).filter(id => id !== game)];
  for (const id of sequence) {
    if (view === 'upgrades' || (id !== game && view !== 'all')) continue;
    state.ownership.push({game:id,world:'life'});
    if (view === 'all' || view.startsWith('ownership-')) state.ownership.push({game:id,world:'moon',source:'complimentary'});
  }
  if (view === 'owned') state.ownership.push({game,world:'moon',source:'complimentary'});
  function button(label, action, parent) {
    const node = document.createElement('button');
    node.className = 'button';
    node.textContent = label;
    node.onclick = action;
    parent.append(node);
  }
  function show() {
    grid.replaceChildren();
    const example = () => { message.textContent = 'Example only. No checkout was started.'; };
    const actions = {
      details:game => '#ownership-' + game,
      shop:() => '#upgrades',
      button, play:routes.play, buy:example, checkout:example,
      bundle(items,selection,parent) {
        if (items.length === 2) button(selection([]).type === 'games' ? 'Both games · £2.99' :
          'Both remaining sanctuaries · £1.49',example,parent);
      },
      async claim(game,world,crystals) {
        if (!await confirmChoice(world,crystals,game)) return;
        state.ownership.push({game,world,source:crystals ? 'crystals' : 'complimentary'});
        message.textContent = worlds[world] + ' is ready to play in ' + games[game] + '.';
        show();
      }
    };
    if (view === 'upgrades') shopPanel(grid,state,actions);
    else ownershipPanel(grid,state,game,actions);
  }
  show();
}
addEventListener('hashchange',() => {
  if (!location.hash.startsWith('#sanctuaries-')) render();
});
render();
