(() => {
  const from = new URLSearchParams(location.search).get('from');
  const game = from === 'treasures' ? 'treasures' : 'memory';
  document.getElementById('review-return-game').href = '../preview-500/launch-candidate/index.html?game=' + game + '&avatar-review=1';
  for(const link of document.querySelectorAll('.game-bottom-nav a')) link.href='../preview-500/launch-candidate/index.html?game='+game+'&avatar-review=1&view='+link.dataset.gameView;
  const save = id => { try { sessionStorage.setItem('mystic-fictional-avatar', id || ''); } catch {} };
  try {
    const id = sessionStorage.getItem('mystic-fictional-avatar');
    if (id !== null) {
      const avatar = MysticAvatars.ids.includes(id) ? id : null;
      MysticAvatars.picker(MysticAvatars.ids, avatar, document.getElementById('avatar-grid'));
      MysticProfile.showIdentity('Willow', avatar);
    }
  } catch {}
  for (const id of ['identity','registration-demo']) document.getElementById(id).addEventListener('submit', event => save(new FormData(event.currentTarget).get('avatar')));
  for (const id of ['sample-sign-out','sample-delete']) document.getElementById(id).addEventListener('click', () => save(''));
})();