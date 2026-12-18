/* Shared settings presentation for the approved menu and real rounds. */
window.MysticInterface = (() => {
  const motionKey = 'mystic-launch-motion-v1';
  const soundKey = game => 'mystic-launch-sound:' + game;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const preferred = () => MysticLaunch.storage.getItem(motionKey) !== 'off';
  const motion = () => preferred() && !reduced.matches;
  const sound = (game, fallback = true) => {
    const saved = MysticLaunch.storage.getItem(soundKey(game));
    return saved === null ? fallback : saved !== 'off';
  };
  function applyMotion() {
    const off = !motion();
    document.body.classList.toggle('no-motion', off);
    document.body.classList.toggle('launch-motion-off', off);
    for (const input of document.querySelectorAll('[data-motion]')) input.checked = preferred();
  }
  reduced.addEventListener('change', applyMotion);
  addEventListener('storage', applyMotion);
  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('launch-tab-hidden', document.hidden);
  });
  document.body.classList.toggle('launch-tab-hidden', document.hidden);

  function bindSettings(panel, games, currentSound = game => sound(game), onSound = () => {}) {
    panel.innerHTML = '<h2>Settings</h2><label>Animations <input type="checkbox" data-motion></label>' +
      games.map(game => {
        const name = games.length > 1 ? ' · ' + MysticLaunch.names[game] : '';
        return '<label>Ambient sounds' + name + ' <input type="checkbox" data-ambient="' + game + '"></label>' +
          '<label>Gameplay sounds' + name + ' <input type="checkbox" data-sound="' + game + '"></label>';
      }).join('');
    for (const input of panel.querySelectorAll('[data-ambient]')) {
      const game = input.dataset.ambient;
      input.checked = MysticAudio.ambient(game);
      input.onchange = () => MysticAudio.setAmbient(game, input.checked);
    }
    if (games.includes('memory') || games.includes('treasures')) {
      const label = document.createElement('label');
      label.textContent = 'Show sanctuary after each level ';
      const input = document.createElement('input');
      input.type = 'checkbox';
      const key = 'mystic-memory-show-sanctuary-v1';
      input.checked = MysticLaunch.storage.getItem(key) !== 'off';
      input.onchange = () => {
        MysticLaunch.storage.setItem(key, input.checked ? 'on' : 'off');
        if (document.body.classList.contains('complete') && document.body.dataset.gameTheme === 'memory') {
          document.body.classList.remove('memory-full-sanctuary');
          document.body.classList.add('memory-hide-sanctuary');
          const view = document.getElementById('celebrate-view');
          if (view) view.textContent = 'View full sanctuary';
        }
      };
      label.append(input);
      panel.append(label);
    }
    const checkbox = panel.querySelector('[data-motion]');
    checkbox.checked = preferred();
    checkbox.onchange = () => {
      MysticLaunch.storage.setItem(motionKey, checkbox.checked ? 'on' : 'off');
      applyMotion();
    };
    for (const input of panel.querySelectorAll('[data-sound]')) {
      const game = input.dataset.sound;
      input.checked = currentSound(game);
      input.onchange = () => {
        MysticAudio.preserveAmbient(game);
        MysticLaunch.storage.setItem(soundKey(game), input.checked ? 'on' : 'off');
        onSound(game, input.checked);
        MysticAudio.sync();
      };
    }
  }
  function roundSettings(game, getSound, setSound, beforeOpen) {
    applyMotion();
    const settings = document.getElementById('round-settings');
    document.getElementById('round-settings-button').onclick = async () => {
      if (beforeOpen && !await beforeOpen()) return;
      bindSettings(settings.querySelector('[data-settings-panel]'), [game], getSound, (_, enabled) => setSound(enabled));
      settings.showModal();
    };
  }
  function bindPeek(balance, purchase) {
    const dialog = document.getElementById('buy-peek-dialog');
    const confirm = document.getElementById('confirm-peek');
    document.getElementById('buy-peek').onclick = () => {
      const coins = balance();
      document.getElementById('peek-price').textContent = 'Current round only · ' + coins + ' Mystic Coins available.';
      confirm.disabled = coins < 5;
      dialog.returnValue = '';
      dialog.showModal();
    };
    dialog.addEventListener('close', () => {
      if (dialog.returnValue === 'buy') purchase();
    });
  }
  async function commerce(path = '', data) {
    const response = await fetch('/games-api/commerce' + path, {
      cache:'no-store', credentials:'same-origin', redirect:'error',
      ...(data === undefined ? {} : {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)})
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.detail || 'Test checkout is temporarily unavailable.');
    return result;
  }

  const unownedGames = (ids, ownership) => ids.filter(id =>
    !ownership.some(item => item.game === id && item.world === 'life'));

  async function checkout(selection) {
    const state = await commerce();
    if (!state.checkout) throw Error('Checkout is temporarily unavailable.');
    const consent = await MysticCheckoutConsent(state.checkoutTerms, '/platform-preview/terms.html');
    if (!consent) return;
    const result = await commerce('/checkout', {selection, consent});
    if (result.url) {
      const url = new URL(result.url);
      if (url.origin !== 'https://checkout.stripe.com' || !url.pathname.startsWith('/c/pay/')) {
        throw Error('Checkout could not be verified.');
      }
      location.assign(url.href);
      return;
    }
    location.assign('../platform-preview/my-games.html?checkout=returned');
  }

  async function waitForRoundArt(images) {
    let deadline;
    try {
      await Promise.race([
        Promise.allSettled(images.map(image => image.decode())),
        new Promise(resolve => { deadline = setTimeout(resolve, 3500); })
      ]);
    } finally { clearTimeout(deadline); }
  }
  // Called only after the win is committed. Keep the existing live scene mounted.
  function holdSanctuary(resumed) {
    if (resumed || MysticLaunch.storage.getItem('mystic-memory-show-sanctuary-v1') === 'off') return;
    document.body.classList.add('sanctuary-reveal');
    return new Promise(resolve => {
      function finish() {
        clearTimeout(timer);
        removeEventListener('pagehide', finish);
        document.body.classList.remove('sanctuary-reveal');
        resolve();
      }
      const timer = setTimeout(finish, 2500);
      addEventListener('pagehide', finish);
    });
  }
  return {holdSanctuary, motion, sound, applyMotion, bindSettings, roundSettings, bindPeek, commerce, unownedGames, checkout, waitForRoundArt};
})();
