// Explicit loopback rehearsal only. No automatic import, cookies or persistence.
export function stage({enabled, game, token}) {
  if (enabled !== true || location.origin !== 'http://127.0.0.1:8765' ||
      location.pathname !== '/stage2/' || location.search || location.hash ||
      !['memory', 'treasures', 'mosaics'].includes(game) || !token) {
    throw Error('Disabled outside isolated rehearsal');
  }

  return adapters(game, call);

  async function call(path, method = 'GET', body, proof = token) {
    const response = await fetch('/stage2-api/' + path, {
      method, credentials: 'omit', redirect: 'error', mode: 'same-origin', cache: 'no-store',
      headers: {'Content-Type': 'application/json', ...(proof ? {Authorization: 'Bearer ' + proof} : {})},
      body: JSON.stringify(body)
    });
    if (!response.ok) throw Object.assign(Error('Compare saves or check access'), {status: response.status});
    return response.json();
  }

}

export function cookieStage({enabled, game}) {
  if (enabled !== true || location.origin !== 'https://games.lumealuminaries.com' ||
      location.pathname !== '/platform-preview/stage2/' || location.search || location.hash ||
      !['memory', 'treasures', 'mosaics'].includes(game)) throw Error('Disabled');
  return adapters(game, async (path, method = 'GET', body, proof) => {
    const response = await fetch('/games-api/stage2/' + path, {
      method, credentials: 'same-origin', redirect: 'error', mode: 'same-origin', cache: 'no-store',
      headers: {'Content-Type': 'application/json', 'X-Mystic-Stage': '2',
                ...(proof ? {'X-Mystic-Guest': proof} : {})}, body: JSON.stringify(body)
    });
    if (!response.ok) throw Object.assign(Error('Compare saves or check access'), {status: response.status});
    return response.json();
  });
}

function adapters(game, call) {
  async function snapshots() {
    const copies = [];
    function local(source) {
      const raw = localStorage.getItem(source);
      if (raw !== null) copies.push({source, snapshot: {raw}});
    }
    if (game === 'mosaics') {
      local('mtDevelopmentJourney1Player');
      return copies;
    }
    if (game === 'memory') {
      local('memory-garden-v1');
      local('memory-free-preview-v1');
    }
    // The pinned accounts preview keeps guests in this tab only.
    const source = 'mystic-preview-500:guest';
    const guest = {};
    for (const key of Object.keys(sessionStorage)) {
      if (key === source + ':ledger:' + game || key === source + ':mystic-free-tree-v1:' + game ||
          key.startsWith(source + ':mystic-launch-round-v1:' + game + ':')) {
        guest[key] = sessionStorage.getItem(key);
      }
    }
    if (Object.keys(guest).length) copies.push({source, snapshot: guest});
    const names = (await indexedDB.databases()).map(x => x.name);
    for (const source of ['mystic-launch-candidate-v1', 'mystic-preview-500:player']) {
      const prefix = source.endsWith(':player') ? source + ':' : '';
      const snapshot = {};
      for (const key of Object.keys(localStorage)) {
        if (key === prefix + 'mystic-free-tree-v1:' + game ||
            key.startsWith(prefix + 'mystic-launch-round-v1:' + game + ':')) {
          snapshot[key] = localStorage.getItem(key);
        }
      }
      if (names.includes(source)) {
        const db = await read(indexedDB.open(source));
        try {
          const value = await read(db.transaction('games', 'readonly').objectStore('games').get(game));
          if (value !== undefined) snapshot.root = value;
        } finally { db.close(); }
      }
      if (Object.keys(snapshot).length) copies.push({source, snapshot});
    }
    return copies;
  }

  return {
    snapshots,
    async link(confirm) {
      if (confirm !== true) throw Error('Consent required');
      const copies = await snapshots();
      if (!copies.length) throw Error('No guest snapshots');
      const {proof} = await call('guest', 'POST', undefined, null);
      for (const copy of copies) await call('guest/' + game, 'POST', copy, proof);
      return call('link', 'POST', {proof, confirm});
    },
    review: () => call('evidence/' + game),
    adopt: choice => call('adopt/' + game, 'POST', choice),
    load: () => call('saves/' + game),
    save: data => call('saves/' + game, 'PUT', data),
    wallet: () => call('wallet/' + game)
  };
}

function read(request) {
  return new Promise((resolve, reject) => {
    request.onupgradeneeded = () => request.transaction.abort();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
