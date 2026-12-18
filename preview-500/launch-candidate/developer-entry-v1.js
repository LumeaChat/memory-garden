(() => {
  const launch = MysticLaunch;
  const get = id => document.getElementById(id);
  const game = get('dev-game'), level = get('dev-level'), mode = get('dev-mode');
  const highlights = {1:'First round',10:'Landscape transition',20:'Landscape transition',
    25:'Card and crystal',50:'Crystal and transition',75:'Card and crystal',100:'Free cap and bonus',101:'Second cycle',150:'Card',250:'Card',375:'Card',499:'Final approach',500:'Card and bonuses'};
  const access=get('dev-access'), world=get('dev-world');
  for (const id of launch.worlds) world.add(new Option(MysticArt.sets[id].name,id));
  function updateAccess() {
    const paid=access.value==='paid';
    if (!paid) world.value='life';
    world.disabled=!paid;
    const previous=level.value;
    level.replaceChildren();
    const featured=document.createElement('optgroup'), all=document.createElement('optgroup');
    featured.label='Suggested checks';
    all.label='Other levels';
    for (let n=1;n<=(paid?500:100);n++) {
      (highlights[n]?featured:all).append(new Option('Level '+n+(highlights[n]?' · '+highlights[n]:''),n));
    }
    level.append(featured,all);
    if (previous && Number(previous)<=(paid?500:100)) level.value=previous;
    updateGame();
  }
  access.onchange=updateAccess;
  world.onchange=updateGame;
  if (launch.world!=='life' && launch.worlds.includes(launch.world)) {
    access.value='paid';
    world.value=launch.world;
  }
  game.value = launch.storage.getItem('developer:last-game') === 'treasures' ? 'treasures' : 'memory';
  function updateGame() {
    launch.storage.setItem('developer:last-game', game.value);
    mode.replaceChildren(...Object.entries(launch.games[game.value]).map(([id,label]) => new Option(label,id)));
    mode.value = launch.preference(game.value);
    get('dev-map').href = launch.candidateUrl('index', {game: game.value,world:world.value});
  }
  let previewLevel = 21;
  function showObjects(number) {
    previewLevel = number;
    for (const button of document.querySelectorAll('[data-tree]')) {
      button.setAttribute('aria-pressed', Number(button.dataset.tree) === number);
      button.style.textDecoration = Number(button.dataset.tree) === number ? 'underline' : '';
    }
    get('tree-objects').replaceChildren(...Array.from({length:10}, (_, value) => {
      const sprite = TreeSprites.get(game.value, 1, number, value);
      const image = new Image();
      image.src = sprite.src;
      image.alt = image.title = sprite.name;
      image.style.width = '100%';
      return image;
    }));
  }
  get('tree-preview').ontoggle = () => {
    if (get('tree-preview').open) showObjects(previewLevel);
  };
  for (const button of document.querySelectorAll('[data-tree]')) {
    button.onclick = () => showObjects(Number(button.dataset.tree));
  }
  get('tree-play').onclick = () => {
    world.value = 'life';
    updateAccess();
    level.value = previewLevel;
    mode.value = game.value === 'memory' ? 'classic' : 'hard';
    get('dev-scenario').value = 'completion';
    get('scenario').requestSubmit();
  };
  game.onchange = () => {
    updateGame();
    if (get('tree-preview').open) showObjects(previewLevel);
  };
  updateAccess();
  get('scenario').onsubmit = async event => {
    event.preventDefault();
    const button = get('dev-play');
    button.disabled = true;
    try {
      const selected = game.value, number = Number(level.value), difficulty = mode.value;
      await launch.prepareTest(selected, number, difficulty, {
        paid:access.value==='paid', id:world.value, funded: get('dev-funded').checked, record: get('dev-scenario').value === 'record'
      });
      location.assign(launch.roundUrl(selected, number, difficulty, 'play',world.value));
    } catch (error) {
      get('dev-status').textContent = error.message;
      button.disabled = false;
    }
  };
  get('dev-reset').onclick = async () => {
    if (!confirm('Reset both games’ developer test data? Player saves are kept.')) return;
    try {
      await launch.resetTest();
      location.replace(launch.candidateUrl('developer', {reset: 'done'}));
    } catch (error) {
      get('dev-status').textContent = error.message;
    }
  };
  if (new URLSearchParams(location.search).get('reset') === 'done') {
    get('dev-status').textContent = 'Test rounds, balances, progress, and settings were reset.';
  }
})();
