/* Launch candidate state. Existing game and preview saves stay in their original keys. */
(() => {
  const games = {
    memory: {classic: 'Classic Pairs', memory: 'Memory Challenge', timed: 'Against the Clock'},
    treasures: {easy: 'Easy', medium: 'Medium', hard: 'Hard'}
  };
  const names = {memory: 'Memory Gardens', treasures: 'Mystic Treasures'};
  const worlds = ['life','moon','tropical','forest'];
  const args = new URLSearchParams(location.search);
  const world = args.get('world') ?? 'life';
  const guest = args.get('guest') === '1';
  const milestones = [25,75,150,250,375,500];
  const dev = !guest && (args.get('dev') === '1' ||
    location.pathname.endsWith('/launch-candidate/developer.html'));
  const cloud = dev || guest ? null : window.MysticCloudSaves;
  const winning = new Map();
  // Pages previews share the site's origin. Never read or reset candidate data.
  const scope = 'mystic-preview-500:' + (guest ? 'guest' : dev ? 'developer' : 'player');
  const prefix = scope + ':';
  const generationKey = prefix + 'generation';
  const backing = guest ? sessionStorage : localStorage;
  if ((dev || guest) && !backing.getItem(generationKey)) {
    backing.setItem(generationKey, crypto.randomUUID());
  }
  const generation = dev || guest ? backing.getItem(generationKey) : null;
  function activeTest() {
    if (guest && backing.getItem(generationKey) !== generation) throw Error('This guest session has ended.');
    if (dev && backing.getItem(generationKey) !== generation) {
      throw Error('This test session was reset. Reopen the developer test area.');
    }
  }
  const storage = cloud ? {
    getItem: key => cloud.preference(key),
    setItem: (key, value) => cloud.remember(key, value)
  } : {
    getItem: key => guest && backing.getItem(generationKey) !== generation ? null : backing.getItem(prefix + key),
    setItem: (key, value) => { activeTest(); backing.setItem(prefix + key, value); },
    removeItem: key => { activeTest(); backing.removeItem(prefix + key); }
  };
  function endGuest() {
    if (!guest) return;
    activeTest();
    MysticGuestPolicy.clearGuestSession();
  }
  if (guest) addEventListener('pageshow', event => {
    if (event.persisted && backing.getItem(generationKey) !== generation) location.reload();
  });
  const walletDefaults = () => ({coins: 0, exchanges: 0, purchases: {}});
  // Preserve the original Tree of Life keys, including unfinished rounds.
  const scoped = (game, id = world) => id === 'life' ? game : game + ':' + id;
  const roundKey = (game, level, id) => 'mystic-launch-round-v1:' + scoped(game,id) + ':' + level;
  const rewardKey = game => 'mystic-free-tree-v1:' + game;
  const schema = scope;
  const read = key => {
    try { return JSON.parse(storage.getItem(key)); } catch { return null; }
  };
  const validMode = (game, mode) => (!guest || mode !== "timed") && Object.hasOwn(games[game] || {}, mode);
  const preference = game => {
    const saved = storage.getItem(schema + ':mode:' + game);
    const legacy = dev || cloud || guest ? null : game === 'memory'
      ? storage.getItem('memory-free-preview-mode') || storage.getItem('memory-garden-mode')
      : storage.getItem('mysticDifficulty');
    return [saved, legacy].find(mode => validMode(game, mode)) || Object.keys(games[game])[0];
  };
  const remember = (game, mode) => {
    if (validMode(game, mode)) storage.setItem(schema + ':mode:' + game, mode);
  };
  function withProgress(game, state, id, cap) {
    return MysticFreeTree.create(game, {
      getItem: () => state.rewards ? JSON.stringify(state.rewards) : dev || id !== 'life' ? null : storage.getItem(rewardKey(game)),
      setItem: (_, value) => { state.rewards = JSON.parse(value); }
    }, cap);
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
  // Only isolated test ledgers have entitlement fixtures. No client purchase flag.
  function access(root, id) {
    const paid = dev && root.testPaid === true;
    if (!worlds.includes(id)) return 0;
    if (id === 'life') return paid ? 500 : 100;
    return paid && root.unlocked?.includes(id) ? 500 : 0;
  }
  function balance(root) {
    return root.rewards.crystals + Object.values(root.worlds).reduce((sum,w) =>
      sum + (w.rewards?.crystals || 0), 0) + root.wallet.exchanges - (root.spent || 0);
  }
  function applyLocal(game, id, saved, mutate) {
    const root = saved || {wallet: walletDefaults(), rewards: null};
    root.worlds ??= {};
    root.rewards ??= withProgress(game,root,'life',100).snapshot();
    // Preserve legacy collectibles in storage. Existing milestones also
    // qualify for the current set without a second payout.
    if (game === 'treasures' && !root.legacyCards) {
      root.legacyCards = root.rewards.cards.filter(n => n === 25 || n === 75);
    }
    const state = id === 'life' ? root : (root.worlds[id] ??= {});
    const cap = access(root,id);
    const progress = withProgress(game,state,id,cap || 100);
    state.rewards ??= progress.snapshot();
    // Freeze the mapping before a transaction can award another milestone.
    state.cardOrder ??= MysticArt.cardOrder(game,id,state.rewards.cards);
    const extra = mutate?.(state,progress,root,cap);
    const limits = worlds.map(key => access(root,key));
    const collections = worlds.map(key => (key === 'life' ? root : root.worlds[key])?.rewards?.cards || []);
    const collectionOrders = worlds.map((key,i) => (key === 'life' ? root : root.worlds[key])?.cardOrder ??
      MysticArt.cardOrder(game,key,collections[i]));
    return {...extra, rewards:state.rewards, wallet:root.wallet, cap, limits, collections,
      cardOrder:state.cardOrder, collectionOrders,
      crystalCollections:worlds.map(key => (key === 'life' ? root : root.worlds[key])?.rewards?.crystals || 0),
      legacyCards:root.legacyCards || [], crystals:balance(root), next:cap ? progress.nextLevel() : null};
  }
  async function transaction(game, mutate, id = world) {
    if (!Object.hasOwn(games,game) || !worlds.includes(id)) throw Error('Unknown journey.');
    if (cloud) {
      if (game !== cloud.game || !await cloud.ready || id !== cloud.world || mutate) {
        throw Error('Open the registered free game from My Games.');
      }
      const completed = Array.from({length:cloud.data.completedThrough}, (_, i) => i + 1);
      const {cards, coins, crystals, purchases} = cloud.ledger;
      const index = worlds.indexOf(id);
      const cap = cloud.limits[index];
      return {wallet:{...walletDefaults(), coins, purchases}, crystals, cap, limits:cloud.limits,
        rewards:{completed, cards, crystals}, collections:cloud.collections, cardOrder:cloud.cardOrders[index],
        collectionOrders:cloud.cardOrders, crystalCollections:cloud.crystalCollections,
        legacyCards:[], next:completed.length < cap ? completed.length + 1 : null};
    }
    activeTest();
    if (guest) {
      const key = 'ledger:' + game;
      const root = read(key) || {wallet: walletDefaults(), rewards: null};
      const result = applyLocal(game, id, root, mutate);
      if (mutate) storage.setItem(key, JSON.stringify(root));
      return result;
    }
    const db = await database();
    return new Promise((resolve, reject) => {
      const tx = db.transaction('games', mutate ? 'readwrite' : 'readonly');
      const store = tx.objectStore('games');
      const request = store.get(game);
      let result, failure;
      request.onsuccess = () => {
        try {
          const root = request.result || {wallet: walletDefaults(), rewards: null};
          result = applyLocal(game, id, root, mutate);
          if (mutate) store.put(root, game);
        } catch (error) {
          failure = error;
          tx.abort();
        }
      };
      tx.oncomplete = () => resolve(result);
      tx.onabort = tx.onerror = () => reject(failure || Error('Game storage could not be updated.'));
    });
  }
  const canPlay = (state, level) => Number.isInteger(level) && level >= 1 && level <= state.cap &&
    (level === state.next || state.rewards.completed.includes(level));
  function loadRound(game, level) {
    if (cloud) return game === cloud.game
      ? winning.get(level) || cloud.data?.rounds.find(round => round.level === level) || null
      : null;
    const round = read(roundKey(game, level));
    return round?.level === level && typeof round.id === 'string' && validMode(game, round.mode) ? round : null;
  }
  function saveRound(game, round) {
    if (cloud) {
      if (game !== cloud.game) throw Error('This game is unavailable.');
      if (round.won) {
        if (game === 'treasures' && cloud.ledger.receipt?.id !== round.id) cloud.save(round);
        winning.set(round.level, structuredClone(round));
      }
      else {
        winning.delete(round.level);
        cloud.save(round);
      }
      return;
    }
    storage.setItem(roundKey(game, round.level), JSON.stringify(round));
  }
  function legacyMemory(level, state) {
    if (dev || cloud || guest || world !== 'life') return null;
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
    if (cloud) {
      winning.delete(round.level);
      return;
    }
    if (loadRound(game, round.level)?.id === round.id) storage.removeItem(roundKey(game, round.level));
  }
  const award = (game, mode) => game === 'memory' ? 1 : {easy: 1, medium: 2, hard: 3}[mode];
  function treasureShelfCount(round) {
    if ((round.puzzleVersion ?? 1) === 1) return 4;
    if (round.puzzleVersion === 2) return {medium: 5, hard: 6}[round.mode];
  }
  function treasurePuzzleId(round) {
    const board = JSON.stringify(round.initial);
    return round.puzzleVersion === 2 ? 'v2:' + board : board;
  }
  function isTreasureWin(round) {
    return round?.won === true &&
      Number.isInteger(round.total) && round.total > 0 && round.matched === round.total &&
      Number.isInteger(round.moves) && round.moves > 0 &&
      Number.isInteger(round.moveLimit) && round.moves <= round.moveLimit &&
      Array.isArray(round.shelves) && round.shelves.length === treasureShelfCount(round) &&
      round.shelves.every(shelf =>
        Array.isArray(shelf?.front) && shelf.front.length === 3 && shelf.front.every(tile => tile === null) &&
        Array.isArray(shelf.back) && shelf.back.length === 3 &&
        shelf.back.every(stack => Array.isArray(stack) && stack.length === 0));
  }
  function treasureCompletion(round) {
    const saved = loadRound('treasures', round.level);
    if (!isTreasureWin(saved) || !round.id || saved.id !== round.id || saved.mode !== round.mode ||
        saved.moves !== round.moves || saved.total !== round.total || saved.moveLimit !== round.moveLimit ||
        !Array.isArray(saved.initial) || saved.initial.length !== treasureShelfCount(saved) ||
        (saved.puzzleVersion ?? 1) !== (round.puzzleVersion ?? 1)) {
      throw Error('A valid won Treasures round must be saved before rewards can be awarded.');
    }
    return {puzzleId: treasurePuzzleId(saved), moves: saved.moves, assisted: saved.assisted};
  }

  function memoryCompletion(round) {
    const saved = loadRound('memory',round.level);
    const size = 2 * Math.min(10,6 + Math.floor((round.level-1)/2));
    if (!saved?.won || !round.won || !round.id || saved.id !== round.id || saved.mode !== round.mode ||
        saved.clockExpired || saved.moves !== round.moves || !Number.isInteger(saved.moves) || saved.moves < size/2 ||
        !Array.isArray(saved.deck) || saved.deck.length !== size || JSON.stringify(saved.deck)!==JSON.stringify(round.deck) ||
        !Array.isArray(saved.found) || saved.found.length !== size || !saved.deck.every((v,i) =>
          saved.found.includes(i) && saved.deck.filter(x=>x===v).length===2)) {
      throw Error('Save a completed Memory round before collecting rewards.');
    }
    return {puzzleId:saved.deck.join(','),moves:saved.moves,assisted:saved.assisted || saved.peekUses > 0};
  }

  async function complete(game, round) {
    if (cloud) {
      const receipt = await cloud.finish(round);
      return {...await transaction(game), ...receipt};
    }
    const result = await transaction(game, (state, progress, root, cap) => {
      if (!validMode(game, round.mode) || !canPlay({cap, next: progress.nextLevel(), rewards: state.rewards}, round.level)) {
        throw Error('This level is locked.');
      }
      if (game === 'treasures' && !isTreasureWin(round)) {
        throw Error('Treasures rewards require a valid won round.');
      }
      const receipts = state.receipts ??= {};
      const receipt = receipts[round.level];
      if (receipt?.id === round.id) return receipt.result;
      const previous = progress.snapshot().completed.includes(round.level);
      const resultDetails = game === 'treasures' ? treasureCompletion(round) : memoryCompletion(round);
      const entry = progress.complete({...resultDetails, level: round.level, mode: round.mode});
      const coins = previous ? 0 : award(game, round.mode);
      root.wallet.coins += coins;
      delete root.wallet.purchases[round.id];
      const result = {first: !previous, earned: entry.earned, coins};
      receipts[round.level] = {id: round.id, result};
      return result;
    });
    return result;
  }
  async function buyPeek(game, round) {
    if (cloud) {
      saveRound(game, round);
      await cloud.command({type:'peek', round:round.id});
      return transaction(game);
    }
    return transaction(game, (_, progress, state, cap) => {
      if (!canPlay({cap,next:progress.nextLevel(),rewards:progress.snapshot()},round.level) || loadRound(game, round.level)?.id !== round.id || loadRound(game, round.level)?.won) {
        throw Error('This round is no longer active.');
      }
      if (state.wallet.coins < 5) throw Error('You need 5 Mystic Coins for an extra peek.');
      state.wallet.coins -= 5;
      state.wallet.purchases[round.id] = (state.wallet.purchases[round.id] || 0) + 1;
    });
  }
  async function buyCrystal(game) {
    if (cloud) {
      await cloud.command({type:'exchange'});
      return transaction(game);
    }
    return transaction(game, (_, progress, state) => {
      if (state.wallet.coins < 200) throw Error('You need 200 Mystic Coins for a rare crystal.');
      state.wallet.coins -= 200;
      state.wallet.exchanges++;
    });
  }
  const crystals = state => state.crystals;
  function unlock(game, target, cost) {
    return transaction(game, (_,progress,root) => {
      if (!worlds.includes(target) || access(root,'life') !== 500 || access(root,target) ||
          cost !== (root.unlocked?.length ? 10 : 0) || balance(root) < cost) {
        throw Error('This sanctuary cannot be unlocked right now.');
      }
      (root.unlocked ??= []).push(target);
      root.spent = (root.spent || 0) + cost;
    });
  }
  function candidateUrl(file, values = {}) {
    return 'launch-candidate/' + file + '.html?' + new URLSearchParams({
      v: 'compact-1', world, ...values, ...(cloud ? {account:'1', game:cloud.game} : {}), ...(guest ? {guest:'1'} : dev ? {dev: '1'} : {})
    });
  }
  function roundUrl(game, level, mode, action, worldId = world) {
    return candidateUrl(game, {level, mode, action, world:worldId, ...(game === 'treasures' ? {v:'treasure-footer-2'} : {})});
  }
  async function returnToMap(game, from) {
    if (cloud) await cloud.checkpoint();
    location.assign(candidateUrl('index', {game, ...(from ? {from} : {})}));
  }
  async function issueRound(game, level, mode, replaces) {
    await cloud.command({type:'start', level, mode, replaces});
    return cloud.data.rounds.find(round => round.level === level);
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
      const finished = cloud?.ledger.receipt?.round;
      if (!resume && finished?.level === level && finished.mode === mode) return {level, mode, round:finished, state};
      if (!resume) throw Error('There is no saved round for this level.');
      if (cloud && resume.mode === 'timed' && !cloud.timedAvailable) throw Error('Verified timed play is unavailable.');
      startRound(game, resume);
      return {level, mode: resume.mode, round: resume, state};
    }
    if (saved?.won) throw Error('Resume this level to finish saving its result.');
    if (cloud) {
      const round = await issueRound(game, level, mode, saved?.id || null);
      return {level, mode, round, fresh:true, state:await transaction(game)};
    }
    return {level, mode, round: null, state};
  }
  function legacyMemoryForGame(game, level, state) {
    return game === 'memory' ? legacyMemory(level, state) : null;
  }
  const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), x => x.toString(36)).join('-');

  // Developer fixtures use only the test ledger and test round keys.
  async function prepareTest(game, level, mode, {funded, record, paid=false, id='life'}) {
    const cap = paid ? 500 : 100;
    if (!dev || !worlds.includes(id) || (!paid && id !== 'life') || !validMode(game,mode) ||
        !Number.isInteger(level) || level < 1 || level > cap) throw Error('Choose an accessible test level.');
    await transaction(game, (state,progress,root) => {
      root.testPaid = paid;
      if (id !== 'life' && !root.unlocked?.includes(id)) (root.unlocked ??= []).push(id);
      const completed = Array.from({length:level-(record ? 0 : 1)},(_,i)=>i+1);
      const count = completed.length;
      state.rewards = {
        version:1, completed, crystals:Math.floor(count/25)+Number(count>=100)+2*Number(count===500),
        cards:milestones.filter(n=>n<=count),records:{},recordAwards:[],
        bonus100:count>=100,bonus500:count===500
      };
      root.wallet = {...walletDefaults(),coins:funded ? 205 : 0};
      root.spent = 0;
      state.receipts = {};
      state.cardOrder = MysticArt.cardOrder(game,id);
      if (id === 'life') root.legacyCards = [];
    },id);
    for (let n=1;n<=500;n++) storage.removeItem(roundKey(game,n,id));
    storage.setItem('scenario:' + scoped(game,id),record ? 'record' : 'completion');
    storage.setItem('scenario-level:' + scoped(game,id),String(level));
    remember(game,mode);
  }
  function recordFixture(game, level, mode, puzzleId, moves) {
    if (!dev || storage.getItem('scenario:' + scoped(game)) !== 'record' ||
        storage.getItem('scenario-level:' + scoped(game)) !== String(level)) return;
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
    dev, cloud, guest, endGuest, storage, candidateUrl, games, names, world, worlds, milestones, unlock, preference, remember, canPlay, roundUrl, returnToMap, openRound, newId,
    snapshot: (game,id) => transaction(game,null,id), loadRound, saveRound, startRound, clearRound,
    legacyMemory: legacyMemoryForGame, issueRound, complete, buyPeek, buyCrystal, crystals,
    ...(dev ? {prepareTest, recordFixture, treasurePuzzleId, resetTest} : {})
  };
})();
