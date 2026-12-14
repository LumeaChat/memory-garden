/* Launch candidate state. Existing game and preview saves stay in their original keys. */
(() => {
  const games = {
    memory: {classic: 'Classic Pairs', memory: 'Memory Challenge', timed: 'Against the Clock'},
    treasures: {easy: 'Easy', medium: 'Medium', hard: 'Hard'}
  };
  const names = {memory: 'Memory Gardens', treasures: 'Mystic Treasures'};
  const cap = 100;
  const walletDefaults = () => ({coins: 0, exchanges: 0, purchases: {}});
  const roundKey = (game, level) => 'mystic-launch-round-v1:' + game + ':' + level;
  const rewardKey = game => 'mystic-free-tree-v1:' + game;
  const schema = 'mystic-launch-candidate-v1';
  const read = key => {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  };
  const validMode = (game, mode) => Object.hasOwn(games[game] || {}, mode);
  const preference = game => {
    const saved = localStorage.getItem(schema + ':mode:' + game);
    const legacy = game === 'memory'
      ? localStorage.getItem('memory-free-preview-mode') || localStorage.getItem('memory-garden-mode')
      : localStorage.getItem('mysticDifficulty');
    return [saved, legacy].find(mode => validMode(game, mode)) || Object.keys(games[game])[0];
  };
  const remember = (game, mode) => {
    if (validMode(game, mode)) localStorage.setItem(schema + ':mode:' + game, mode);
  };
  function withProgress(game, state) {
    return MysticFreeTree.create(game, {
      getItem: () => state.rewards ? JSON.stringify(state.rewards) : localStorage.getItem(rewardKey(game)),
      setItem: (_, value) => { state.rewards = JSON.parse(value); }
    });
  }
  let connection;
  function database() {
    return connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(schema, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('games');
      request.onerror = () => reject(Error('Game storage is unavailable.'));
      request.onsuccess = () => resolve(request.result);
    });
  }
  async function transaction(game, mutate) {
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('games', mutate ? 'readwrite' : 'readonly');
      const store = tx.objectStore('games');
      const request = store.get(game);
      let result, failure;
      request.onsuccess = () => {
        try {
          const state = request.result || {wallet: walletDefaults(), rewards: null};
          const progress = withProgress(game, state);
          if (!state.rewards) state.rewards = progress.snapshot();
          const extra = mutate?.(state, progress);
          const rewards = progress.snapshot();
          result = {...extra, rewards, wallet: state.wallet, next: progress.nextLevel()};
          if (mutate) store.put(state, game);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () => reject(failure || Error('Game storage could not be updated.'));
    });
  }
  const canPlay = (state, level) => Number.isInteger(level) && level >= 1 && level <= cap &&
    (level === state.next || state.rewards.completed.includes(level));
  function loadRound(game, level) {
    const round = read(roundKey(game, level));
    return round?.level === level && typeof round.id === 'string' && validMode(game, round.mode) ? round : null;
  }
  function saveRound(game, round) {
    localStorage.setItem(roundKey(game, round.level), JSON.stringify(round));
  }
  function legacyMemory(level, state) {
    const round = read('memory-free-preview-v1');
    const size = 2 * Math.min(10, 6 + Math.floor((level - 1) / 2));
    if (!canPlay(state, level) || round?.level !== level || !Array.isArray(round.deck) ||
        round.deck.length !== size || !Array.isArray(round.found) || round.found.length >= size) return null;
    if (localStorage.getItem(schema + ':free-round-adopted')) return null;
    const legacyMode = localStorage.getItem('memory-free-preview-mode');
    return {...round, mode: validMode('memory', legacyMode) ? legacyMode : 'classic', peekUses: round.peeks || 0,
      assisted: round.peeks > 0, opened: [], id: 'legacy-free:' + level + ':' + round.deck.join(',')};
  }
  function startRound(game, round) {
    saveRound(game, round);
    if (round.id.startsWith('legacy-free:')) localStorage.setItem(schema + ':free-round-adopted', 'yes');
  }
  function clearRound(game, round) {
    if (loadRound(game, round.level)?.id === round.id) localStorage.removeItem(roundKey(game, round.level));
  }
  const award = (game, mode) => game === 'memory' ? 1 : {easy: 1, medium: 2, hard: 3}[mode];
  async function complete(game, round, details) {
    const result = await transaction(game, (state, progress) => {
      if (!validMode(game, round.mode) || !canPlay({next: progress.nextLevel(), rewards: state.rewards}, round.level)) {
        throw Error('This level is locked.');
      }
      const receipts = state.receipts ??= {};
      const receipt = receipts[round.level];
      if (receipt?.id === round.id) return receipt.result;
      const previous = progress.snapshot().completed.includes(round.level);
      const entry = progress.complete({...details, level: round.level, mode: round.mode});
      const coins = previous ? 0 : award(game, round.mode);
      state.wallet.coins += coins;
      delete state.wallet.purchases[round.id];
      const result = {first: !previous, earned: entry.earned, coins};
      if (!previous) receipts[round.level] = {id: round.id, result};
      return result;
    });
    return result;
  }
  async function buyPeek(game, round) {
    return transaction(game, state => {
      if (loadRound(game, round.level)?.id !== round.id || loadRound(game, round.level)?.won) {
        throw Error('This round is no longer active.');
      }
      if (state.wallet.coins < 5) throw Error('You need 5 Mystic Coins for an extra peek.');
      state.wallet.coins -= 5;
      state.wallet.purchases[round.id] = (state.wallet.purchases[round.id] || 0) + 1;
    });
  }
  const buyCrystal = game => transaction(game, state => {
    if (state.wallet.coins < 200) throw Error('You need 200 Mystic Coins for a rare crystal.');
    state.wallet.coins -= 200;
    state.wallet.exchanges++;
  });
  const crystals = state => state.rewards.crystals + state.wallet.exchanges;
  const url = 'launch-candidate/index.html';
  function roundUrl(game, level, mode, action) {
    return 'launch-candidate/' + game + '.html?v=1&level=' + level + '&mode=' + mode + '&action=' + action;
  }
  function returnToMap(game, from) {
    const query = '?' + new URLSearchParams({v:'1', game, ...(from ? {from} : {})});
    location.assign(url + query);
  }
  async function openRound(game) {
    const args = new URLSearchParams(location.search);
    const level = Number(args.get('level'));
    const mode = args.get('mode');
    const state = await transaction(game);
    if (!canPlay(state, level) || !validMode(game, mode)) throw Error('Choose an unlocked level from the map.');
    const saved = loadRound(game, level);
    const resume = saved || legacyMemoryForGame(game, level, state);
    if (args.get('action') === 'resume') {
      if (!resume) throw Error('There is no saved round for this level.');
      startRound(game, resume);
      return {level, mode: resume.mode, round: resume, state};
    }
    if (saved?.won) throw Error('Resume this level to finish saving its result.');
    return {level, mode, round: null, state};
  }
  function legacyMemoryForGame(game, level, state) {
    return game === 'memory' ? legacyMemory(level, state) : null;
  }
  const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(36)).join('-');

  window.MysticLaunch = {
    games, names, cap, preference, remember, canPlay, roundUrl, returnToMap, openRound, newId,
    snapshot: game => transaction(game), loadRound, saveRound, startRound, clearRound,
    legacyMemory: legacyMemoryForGame, complete, buyPeek, buyCrystal, crystals
  };
})();
