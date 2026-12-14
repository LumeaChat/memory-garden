(() => {
  const launch = MysticLaunch;
  const get = id => document.getElementById(id);
  const game = get('dev-game'), level = get('dev-level'), mode = get('dev-mode');
  const highlights = {1:'First round',10:'Landscape transition',20:'Landscape transition',
    25:'Card and crystal',50:'Crystal and transition',75:'Card and crystal',100:'Free cap and bonus'};
  const featured = document.createElement('optgroup');
  const all = document.createElement('optgroup');
  featured.label = 'Suggested checks';
  all.label = 'Other levels';
  for (let n = 1; n <= launch.cap; n++) {
    (highlights[n] ? featured : all).append(new Option('Level ' + n + (highlights[n] ? ' · ' + highlights[n] : ''), n));
  }
  level.append(featured, all);
  game.value = launch.storage.getItem('developer:last-game') === 'treasures' ? 'treasures' : 'memory';
  function updateGame() {
    launch.storage.setItem('developer:last-game', game.value);
    mode.replaceChildren(...Object.entries(launch.games[game.value]).map(([id,label]) => new Option(label,id)));
    mode.value = launch.preference(game.value);
    get('dev-map').href = launch.candidateUrl('index', {game: game.value});
  }
  game.onchange = updateGame;
  updateGame();
  get('scenario').onsubmit = async event => {
    event.preventDefault();
    const button = get('dev-play');
    button.disabled = true;
    try {
      const selected = game.value, number = Number(level.value), difficulty = mode.value;
      await launch.prepareTest(selected, number, difficulty, {
        funded: get('dev-funded').checked, record: get('dev-scenario').value === 'record'
      });
      location.assign(launch.roundUrl(selected, number, difficulty, 'play'));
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
