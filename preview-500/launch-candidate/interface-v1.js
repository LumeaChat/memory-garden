/* Shared settings presentation for the approved menu and real rounds. */
window.MysticInterface = (() => {
  const motionKey = 'mystic-launch-motion-v1';
  const soundKey = game => 'mystic-launch-sound:' + game;
  const motion = () => MysticLaunch.storage.getItem(motionKey) !== 'off';
  const sound = (game, fallback = true) => {
    const saved = MysticLaunch.storage.getItem(soundKey(game));
    return saved === null ? fallback : saved !== 'off';
  };
  function applyMotion() {
    document.body.classList.toggle('no-motion', !motion());
    document.body.classList.toggle('launch-motion-off', !motion());
  }
  function bindSettings(panel, games, currentSound = game => sound(game), onSound = () => {}) {
    panel.innerHTML = '<h2>Settings</h2><label>Background motion <input type="checkbox" data-motion></label>' +
      games.map(game => '<label>Sound · ' + MysticLaunch.names[game] + ' <input type="checkbox" data-sound="' + game + '"></label>').join('');
    const checkbox = panel.querySelector('[data-motion]');
    checkbox.checked = motion();
    checkbox.onchange = () => {
      MysticLaunch.storage.setItem(motionKey, checkbox.checked ? 'on' : 'off');
      applyMotion();
    };
    for (const input of panel.querySelectorAll('[data-sound]')) {
      const game = input.dataset.sound;
      input.checked = currentSound(game);
      input.onchange = () => {
        MysticLaunch.storage.setItem(soundKey(game), input.checked ? 'on' : 'off');
        onSound(game, input.checked);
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
  async function waitForRoundArt(images) {
    let deadline;
    try {
      await Promise.race([
        Promise.allSettled(images.map(image => image.decode())),
        new Promise(resolve => { deadline = setTimeout(resolve, 3500); })
      ]);
    } finally { clearTimeout(deadline); }
  }
  return {motion, sound, applyMotion, bindSettings, roundSettings, bindPeek, waitForRoundArt};
})();
