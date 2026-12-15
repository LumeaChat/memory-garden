/* Launch candidate state. Existing game and preview saves stay in their original keys. */
(() => {
  const games = {
    memory: {classic: 'Classic Pairs', memory: 'Memory Challenge', timed: 'Against the Clock'},
    treasures: {easy: 'Easy', medium: 'Medium', hard: 'Hard'}
  };
  const names = {memory: 'Memory Gardens', treasures: 'Mystic Treasures'};
  const cap = 100;
  const dev = new URLSearchParams(location.search).get('dev') === '1' ||
    location.pathname.endsWith('/launch-candidate/developer.html');
  const prefix = 'mystic-isolated-test-v1:';
  const generationKey = prefix + 'generation';
  if (dev && !localStorage.getItem(generationKey)) {
    localStorage.setItem(generationKey, crypto.randomUUID());
  }
  const generation = dev ? localStorage.getItem(generationKey) : null;
  function activeTest() {
    if (dev && localStorage.getItem(generationKey) !== generation) {
      throw Error('This test session was reset. Reopen the developer test area.');
    }
  }
  const storage = {
    getItem: key => localStorage.getItem(dev ? prefix + key : key),
    setItem: (key, value) => { activeTest(); localStorage.setItem(dev ? prefix + key : key, value); },
    removeItem: key => { activeTest(); localStorage.removeItem(dev ? prefix + key : key); }
  };
  const walletDefaults = () => ({coins: 0, exchanges: 0, purchases: {}});
  const roundKey = (game, level) => 'mystic-launch-round-v1:' + game + ':' + level;
  const rewardKey = game => 'mystic-free-tree-v1:' + game;
  const schema = dev ? 'mystic-isolated-test-v1' : 'mystic-launch-candidate-v1';
  const read = key => {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  };
  const validMode = (game, mode) => Object.hasOwn(games[game] || {}, mode);
  const preference = game => {
    const saved = storage.getItem(schema + ':mode:' + game);
    const legacy = dev ? null : game === 'memory'
      ? storage.getItem('memory-free-preview-mode') || storage.getItem('memory-garden-mode')
      : storage.getItem('mysticDifficulty');
    return [saved, legacy].find(mode => validMode(game, mode)) || Object.keys(games[game])[0];
  };
  const remember = (game, mode) => {
    if (validMode(game, mode)) storage.setItem(schema + ':mode:' + game, mode);
  };
  function withProgress(game, state) {
    return MysticFreeTree.create(game, {
      getItem: () => state.rewards ? JSON.stringify(state.rewards) : dev ? null : storage.getItem(rewardKey(game)),
      setItem: (_, value) => { state.rewards = JSON.parse(value); }
    });
  }
  let connection;
  function database() {
    return connection ??= new Promise((resolve, reject) => {
      const request = indexedDB.open(schema, 1);
      request.onupgradeneeded = () => request.result.createObjectStore('games');
      request.onerror = () => reject(Error('Game storage is unavailable.'));
      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => { db.close(); connection = undefined; };
        resolve(db);
      };
    });
  }
  async function transaction(game, mutate) {
    activeTest();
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
          result = {...extra, rewards: progress.snapshot(), wallet: state.wallet, next: progress.nextLevel()};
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
    storage.setItem(roundKey(game, round.level), JSON.stringify(round));
  }
  function legacyMemory(level, state) {
    if (dev) return null;
    const round = read('memory-free-preview-v1');
    const size = 2 * Math.min(10, 6 + Math.floor((level - 1) / 2));
    if (!canPlay(state, level) || round?.level !== level || !Array.isArray(round.deck) ||
        round.deck.length !== size || !Array.isArray(round.found) || round.found.length >= size) return null;
    if (storage.getItem(schema + ':free-round-adopted')) return null;
    const legacyMode = storage.getItem('memory-free-preview-mode');
    return {...round, mode: validMode('memory', legacyMode) ? legacyMode : 'classic', peekUses: round.peeks || 0,
      assisted: round.peeks > 0, opened: [], id: 'legacy-free:' + level + ':' + round.deck.join(',')};
  }
  function startRound(game, round) {
    saveRound(game, round);
    if (round.id.startsWith('legacy-free:')) storage.setItem(schema + ':free-round-adopted', 'yes');
  }
  function clearRound(game, round) {
    if (loadRound(game, round.level)?.id === round.id) storage.removeItem(roundKey(game, round.level));
  }
  const award = (game, mode) => game === 'memory' ? 1 : {easy: 1, medium: 2, hard: 3}[mode];
  function isTreasureWin(round) {
    return round?.won === true &&
      Number.isInteger(round.total) && round.total > 0 && round.matched === round.total &&
      Number.isInteger(round.moves) && round.moves > 0 &&
      Number.isInteger(round.moveLimit) && round.moves <= round.moveLimit &&
      Array.isArray(round.shelves) && round.shelves.length === 4 &&
      round.shelves.every(shelf =>
        Array.isArray(shelf?.front) && shelf.front.length === 3 && shelf.front.every(tile => tile === null) &&
        Array.isArray(shelf.back) && shelf.back.length === 3 &&
        shelf.back.every(stack => Array.isArray(stack) && stack.length === 0));
  }
  function treasureCompletion(round) {
    const saved = loadRound('treasures', round.level);
    if (!isTreasureWin(saved) || !round.id || saved.id !== round.id || saved.mode !== round.mode ||
        saved.moves !== round.moves || saved.total !== round.total || saved.moveLimit !== round.moveLimit ||
        !Array.isArray(saved.initial) || saved.initial.length !== 4) {
      throw Error('A valid won Treasures round must be saved before rewards can be awarded.');
    }
    return {puzzleId: JSON.stringify(saved.initial), moves: saved.moves, assisted: saved.assisted};
  }

  async function complete(game, round, details) {
    const result = await transaction(game, (state, progress) => {
      if (!validMode(game, round.mode) || !canPlay({next: progress.nextLevel(), rewards: state.rewards}, round.level)) {
        throw Error('This level is locked.');
      }
      if (game === 'treasures' && !isTreasureWin(round)) {
        throw Error('Treasures rewards require a valid won round.');
      }
      const receipts = state.receipts ??= {};
      const receipt = receipts[round.level];
      if (receipt?.id === round.id) return receipt.result;
      const previous = progress.snapshot().completed.includes(round.level);
      const resultDetails = game === 'treasures' ? treasureCompletion(round) : details;
      const entry = progress.complete({...resultDetails, level: round.level, mode: round.mode});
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
  function candidateUrl(file, values = {}) {
    return 'launch-candidate/' + file + '.html?' + new URLSearchParams({
      v: 'developer-area-1', ...values, ...(dev ? {dev: '1'} : {})
    });
  }
  function roundUrl(game, level, mode, action) {
    return candidateUrl(game, {level, mode, action});
  }
  function returnToMap(game, from) {
    location.assign(candidateUrl('index', {game, ...(from ? {from} : {})}));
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

  // Developer fixtures use only the test ledger and test round keys.
  async function prepareTest(game, level, mode, {funded, record}) {
    if (!dev || !validMode(game, mode) || !Number.isInteger(level) || level < 1 || level > cap) {
      throw Error('Choose a valid test level and mode.');
    }
    await transaction(game, state => {
      const completed = Array.from({length: level - (record ? 0 : 1)}, (_, i) => i + 1);
      const count = completed.length;
      state.rewards = {
        version: 1, completed, crystals: Math.floor(count / 25) + Number(count === cap),
        cards: [25,75].filter(milestone => milestone <= count), records: {},
        recordAwards: [], bonus100: count === cap
      };
      state.wallet = {...walletDefaults(), coins: funded ? 205 : 0};
      state.receipts = {};
    });
    // The setup starts a fresh scenario for this game only.
    for (let n = 1; n <= cap; n++) storage.removeItem(roundKey(game, n));
    storage.setItem('scenario:' + game, record ? 'record' : 'completion');
    storage.setItem('scenario-level:' + game, String(level));
    remember(game, mode);
  }
  function recordFixture(game, level, mode, puzzleId, moves) {
    if (!dev || storage.getItem('scenario:' + game) !== 'record' ||
        storage.getItem('scenario-level:' + game) !== String(level)) return;
    return transaction(game, state => {
      const key = JSON.stringify([level, mode, puzzleId]);
      if (!(key in state.rewards.records)) state.rewards.records[key] = moves + 1;
    });
  }
  async function resetTest() {
    if (!dev) throw Error('Reset is available only in the developer test area.');
    if (connection) (await connection).close();
    connection = undefined;
    await new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(schema);
      req.onsuccess = resolve;
      req.onerror = () => reject(Error('Could not reset test storage.'));
      req.onblocked = () => reject(Error('Close other developer test tabs, then try again.'));
    });
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const key = localStorage.key(i);
      if (key?.startsWith(prefix)) localStorage.removeItem(key);
    }
  }

  window.MysticLaunch = {
    dev, storage, candidateUrl, games, names, cap, preference, remember, canPlay, roundUrl, returnToMap, openRound, newId,
    snapshot: game => transaction(game), loadRound, saveRound, startRound, clearRound,
    legacyMemory: legacyMemoryForGame, complete, buyPeek, buyCrystal, crystals,
    ...(dev ? {prepareTest, recordFixture, resetTest} : {})
  };
})();
