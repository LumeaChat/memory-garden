window.bindPlayerAvatar = (button, game) => {
  if (!location.hostname.endsWith('.github.io') || new URLSearchParams(location.search).get('avatar-review') !== '1') return;
  const icon = button.querySelector('svg');
  const image = document.createElement('img');
  image.className = 'avatar-portrait';
  image.alt = '';
  let id = 'avatar-03';
  try { const saved = sessionStorage.getItem('mystic-fictional-avatar'); if (saved !== null) id = saved; } catch {}
  button.onclick = () => {
    const current = game || new URLSearchParams(location.search).get('game');
    location.assign('../player-profile-review/?from=' + (current === 'treasures' ? 'treasures' : 'memory'));
  };
  if (!/^avatar-(0[1-9]|1[0-6])$/.test(id)) return;
  image.src = '../player-profile-review/avatars/' + id + '.jpg';
  image.addEventListener('load', () => {
    icon.style.display = 'none';
    button.classList.add('has-player-avatar');
    button.append(image);
  }, {once:true});
};
