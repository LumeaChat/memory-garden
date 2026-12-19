/* Account saves are activated only by the staging library link. */
(() => {
  const params = new URLSearchParams(location.search);
  const game = params.get('game');
  const world = params.get('world') || 'life';
  if (params.get('guest') === '1' || params.get('account') !== '1' || params.get('dev') === '1' ||
      location.hostname.endsWith('.github.io') || location.hostname === 'github.io') return;
  const endpoint = '/games-api/economy/' + game + (world === 'life' ? '' : '?world=' + encodeURIComponent(world));
  const library = '../../platform-preview/my-games.html';
  const signalKey = 'mystic-staging-sign-in-change';
  const maxBytes = 512 * 1024;
  let player, key, journal, data, ledger, limits, collections, cardOrders, crystalCollections, timedAvailable, failure, confirmedCommand, timer, expiry, pending, stop, status, closed = false, blocked = false;

  function message(text) {
    if (!status) {
      status = document.createElement('p');
      status.setAttribute('role', 'status');
      status.style.cssText = 'position:fixed;top:.25rem;right:.5rem;z-index:90;margin:0;padding:.3rem .6rem;border-radius:.5rem;background:#173531;color:#f2e7ca;font:12px system-ui;pointer-events:none';
      document.body.append(status);
    }
    status.textContent = text;
    status.hidden = !text;
  }

  function protect(text, conflict = false) {
    if (blocked || closed) return;
    blocked = true;
    dispatchEvent(new Event('mystic-save-blocked'));
    clearTimeout(timer);
    const style = document.createElement('style');
    style.textContent = '#account-save-protection::backdrop{background:#102624}';
    document.head.append(style);
    const dialog = document.createElement('dialog');
    dialog.id = 'account-save-protection';
    dialog.style.cssText = 'max-width:min(23rem,85vw);padding:1.25rem;border-radius:1rem;background:#173531;color:#f2e7ca;border:1px solid currentColor';
    const note = document.createElement('p');
    note.textContent = text;
    const link = document.createElement('a');
    link.href = library;
    link.textContent = 'Back to My Games';
    link.style.color = 'inherit';
    dialog.append(note, link);
    if (conflict) {
      const useCloud = document.createElement('button');
      useCloud.type = 'button';
      useCloud.textContent = 'Load cloud save';
      useCloud.addEventListener('click', () => {
        if (!confirm('Use the cloud save on this device? Your unsynced save will be kept as a local backup.')) return;
        try {
          localStorage.setItem(key + ':backup:' + crypto.randomUUID(), JSON.stringify(journal));
          localStorage.removeItem(key);
          location.reload();
        } catch {
          note.textContent = 'The backup could not be saved. Your unsynced round is still on this device.';
        }
      });
      dialog.append(' ', useCloud);
    }
    dialog.addEventListener('cancel', event => event.preventDefault());
    for (const element of document.body.children) element.inert = true;
    document.body.append(dialog);
    dialog.showModal();
  }

  async function request(body) {
    const response = await fetch(endpoint, {
      credentials: 'same-origin', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.timeout(6000),
      ...(body === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body})
    });
    if (!response.ok) {
      const problem = await response.json().catch(() => ({}));
      throw Object.assign(Error(problem.detail || 'Cloud save unavailable.'), {status: response.status});
    }
    return response.json();
  }

  function persist(next) {
    localStorage.setItem(key, JSON.stringify(next));
    journal = next;
  }

  function savePayload(revision, mutation, snapshot, command) {
    const rounds = snapshot.rounds.map(({id, actions, sound, selected}) => ({id, actions, sound, selected}));
    return JSON.stringify({player, revision, mutation, data: {...snapshot, rounds}, command});
  }

  function watchExpiry(sessionExpires) {
    clearTimeout(expiry);
    const remaining = Date.parse(sessionExpires) - Date.now();
    if (Number.isFinite(remaining)) expiry = setTimeout(() => {
      protect('Your sign-in has expired. Reopen My Games.');
    }, Math.max(0, remaining));
  }

  function schedule(delay = 10000) {
    if (timer || closed || blocked) return;
    timer = setTimeout(() => { timer = undefined; void flush(); }, delay);
  }

  async function send() {
    try {
      if (!journal.inFlight) {
        persist({...journal, inFlight: {mutation: crypto.randomUUID(), data: journal.draft, command:journal.command}});
      }
      const {inFlight, revision} = journal;
      const saved = await request(savePayload(revision, inFlight.mutation, inFlight.data, inFlight.command));
      if (closed || blocked) return;
      if (saved.player !== player || saved.world !== world) throw Object.assign(Error(), {status:403});
      ({limits, collections, cardOrders, crystalCollections, timedAvailable} = saved);
      watchExpiry(saved.sessionExpires);
      ledger = saved.ledger;
      if (journal.draft === inFlight.data) {
        localStorage.removeItem(key);
        journal = {revision: saved.revision};
        data = saved.data;
        if (inFlight.command) confirmedCommand = inFlight.command;
        if (inFlight.command?.type === 'timer') {
          dispatchEvent(new CustomEvent('mystic-timer-synced', {detail:inFlight.command}));
        }
        message('Saved across devices');
        setTimeout(() => { if (!journal.draft && !blocked) message(''); }, 2500);
      } else {
        persist({revision: saved.revision, draft: journal.draft});
        schedule();
      }
      return true;
    } catch (error) {
      if (closed || blocked) return;
      if (error.status === 401 || error.status === 403) {
        protect('Your sign-in has changed or expired. Sign in again to continue syncing.');
      } else if (error.status === 409) {
        protect('Another device saved newer progress. Your unsynced round is still on this device.', true);
      } else if (error.status === 413 || error.status === 422) {
        failure = error.message;
        if (journal.inFlight?.command) {
          localStorage.removeItem(key);
          journal = {revision:journal.revision};
        }
        message('Saved on this device. This operation was declined.');
      } else {
        message('Saved on this device. Waiting to sync.');
        schedule(error.status === 429 ? 60000 : 15000);
      }
    }
  }

  async function flush() {
    clearTimeout(timer);
    timer = undefined;
    if (closed || blocked || !journal?.draft) return;
    if (!pending) pending = send().finally(() => { pending = undefined; });
    return pending;
  }

  async function checkpoint() {
    if (await flush() && journal?.draft) await flush();
  }

  function update(snapshot, command) {
    if (closed || blocked || !journal) throw Error('Reopen the account game to save.');
    const body = savePayload(journal.revision, '00000000-0000-0000-0000-000000000000', snapshot, command);
    if (snapshot.rounds.some(round => round.actions.length > 1200)) throw Error('This round reached the verified action limit.');
    if (new TextEncoder().encode(body).length > maxBytes) throw Error('The saved rounds exceed the cloud save limit.');
    if (!command && JSON.stringify(data) === JSON.stringify(snapshot)) return;
    persist({...journal, draft: snapshot, ...(command ? {command} : {})});
    data = snapshot;
    message('Saved on this device. Sync pending.');
    schedule();
  }

  function lock(gameKey) {
    return new Promise((resolve, reject) => {
      navigator.locks.request(gameKey, {ifAvailable:true}, granted => {
        if (!granted) return reject(Error('This game is open in another tab. Close that tab and reopen it here.'));
        return new Promise(release => { stop = release; resolve(); });
      }).catch(reject);
    });
  }

  const ready = (async () => {
    try {
      if (!['memory','treasures'].includes(game) || !navigator.locks) {
        throw Error('This browser cannot open an account save here.');
      }
      const remote = await request();
      if (!/^[a-f0-9]{48}$/.test(remote.player)) throw Error('Cannot identify this account.');
      player = remote.player;
      const gameKey = 'mystic-verified-save:' + player + ':' + game;
      key = gameKey + (world === 'life' ? '' : ':' + world);
      await lock(gameKey);
      // Fetch again after acquiring the local writer lock.
      const current = await request();
      if (closed || blocked || current.player !== player || current.world !== world) throw Error('Your sign-in changed. Reopen My Games.');
      watchExpiry(current.sessionExpires);
      const cached = JSON.parse(localStorage.getItem(key));
      journal = cached ? {...cached, draft: cached.draft && cached.inFlight &&
        JSON.stringify(cached.draft) === JSON.stringify(cached.inFlight.data) ? cached.inFlight.data : cached.draft}
        : {revision: current.revision};
      data = journal.draft || current.data;
      ({ledger, limits, collections, cardOrders, crystalCollections, timedAvailable} = current);
      if (journal.draft) await flush();
      return !closed && !blocked;
    } catch (error) {
      protect(error.status === 401 ? 'Sign in through My Games to open your account save.' :
        error.status === 403 ? 'Open a sanctuary you own from My Games.' :
        error.status ? 'Cloud saves are temporarily unavailable. Reopen this game from My Games.' :
        error instanceof TypeError ? 'Connect to the internet to open your account save.' : error.message);
      return false;
    }
  })();

  addEventListener('online', flush);
  addEventListener('storage', event => {
    if (event.key === signalKey) protect('Your sign-in has changed. Reopen your account game from My Games.');
  });
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !player || blocked || closed) return;
    try {
      if ((await request()).player !== player) protect('Your sign-in has changed. Reopen My Games.');
      else await flush();
    } catch (error) {
      if (error.status === 401 || error.status === 403) protect('Your sign-in has expired. Reopen My Games.');
    }
  });
  addEventListener('pagehide', () => { closed = true; clearTimeout(timer); clearTimeout(expiry); stop?.(); });
  addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

  window.MysticCloudSaves = {
    game, world, ready, checkpoint, library, get timedAvailable() { return timedAvailable; }, get syncPending() { return blocked || !!journal?.draft; }, get timerPending() { return journal?.command?.type === 'timer'; }, get ledger() { return ledger; },
    get playerId() { return blocked || closed ? null : player; },
    get limits() { return limits; }, get collections() { return collections; }, get cardOrders() { return cardOrders; }, get crystalCollections() { return crystalCollections; }, get data() { return closed || blocked ? undefined : data; },
    preference(key) { return !blocked && !closed && player ? localStorage.getItem('mystic-staging-pref:' + player + ':' + key) : null; },
    remember(key, value) { if (!blocked && !closed && player) localStorage.setItem('mystic-staging-pref:' + player + ':' + key, value); },
    save(round) {
      if (round.won && game !== 'treasures') return;
      if (journal?.command) throw Error('Wait for the pending operation to sync.');
      if (!data.rounds.some(item => item.id === round.id)) throw Error('Reopen the saved round to continue.');
      update({...data, rounds: [...data.rounds.filter(item => item.level !== round.level), structuredClone(round)]});
    },
    async finish(round) {
      if (ledger.receipt?.id === round.id) return ledger.receipt;
      if (!data.rounds.some(item => item.id === round.id)) throw Error('This round is no longer active.');
      failure = undefined;
      update({...data, rounds: data.rounds.map(item => item.id === round.id ? structuredClone(round) : item)});
      await checkpoint();
      if (ledger.receipt?.id !== round.id) throw Error(failure || 'Reward verification is pending.');
      return ledger.receipt;
    },
    async command(command) {
      if (confirmedCommand && JSON.stringify(confirmedCommand) === JSON.stringify(command)) {
        confirmedCommand = undefined;
        return;
      }
      const queued = journal.command;
      if (queued) {
        if (JSON.stringify(queued) !== JSON.stringify(command)) throw Error('A previous operation is still syncing.');
      } else {
        await checkpoint();
        if (journal.draft) throw Error('Sync the current round before continuing.');
        update(data, command);
      }
      failure = undefined;
      await checkpoint();
      if (failure || journal.draft) throw Error(failure || 'This operation is pending confirmation.');
      confirmedCommand = undefined;
    }
  };
})();
