// Platform pages only. A profile opened from gameplay retains its game controls.
window.MysticNav = (() => {
  const params = new URLSearchParams(location.search);
  const known = id => ['memory','treasures'].includes(id);
  const profile = !!document.querySelector('.profile-bar');
  if (profile && known(params.get('from'))) return;
  const header = document.querySelector('header');
  const account = document.querySelector('.account-wrap');
  const library = document.querySelector('.library-grid');
  const shop = library && (params.get('view') === 'shop' ||
    (known(params.get('game')) && params.get('intent') === 'upgrade'));
  const explore = !!document.querySelector('#games');
  if (profile) {
    const controls = header.querySelector('.profile-nav');
    controls.querySelector('[href="my-games.html"]').remove();
    document.querySelector('main').prepend(controls);
    document.querySelector('.game-bottom-nav').remove();
  }
  const label = header.querySelector('small');
  header.classList.add('platform-bar');
  header.innerHTML = '<a class="brand" href="./">Mystic Games</a>';
  if (label) header.append(label);
  const player = document.createElement('a');
  player.className = 'platform-player';
  header.append(player);
  function identity(user) {
    player.hidden = !user && !!account;
    player.href = user ? 'profile.html' : 'account.html#signin';
    if (user) {
      player.setAttribute('aria-label','Player profile');
      player.replaceChildren(MysticAvatars.portrait(user.avatarId,true));
      if (profile) player.setAttribute('aria-current','page');
    } else {
      player.removeAttribute('aria-label');
      player.removeAttribute('aria-current');
      player.textContent = 'Sign in';
    }
  }
  player.hidden = true;
  const nav = document.createElement('nav');
  nav.className = 'platform-nav';
  nav.setAttribute('aria-label','Mystic Games');
  const items = [
    ['Explore Games','./#games',explore,'<path d="M3 11 12 3l9 8M5 10 12 4l7 6v11h-5v-6h-4v6H5z"/>'],
    ['My Games','my-games.html',library && !shop,'<rect x="3" y="5" width="15" height="16" rx="2" transform="rotate(-12 10 13)"/><rect x="8" y="3" width="14" height="16" rx="2" fill="#326657"/><circle cx="17.5" cy="7" r="1.5" fill="currentColor"/><path d="m9 17 5-6 3 3 2-2 2 5z"/>'],
    ['Shop','my-games.html?view=shop#staging-commerce',shop,'<path d="M5 8h14l2 13H3zM8 8V6a4 4 0 0 1 8 0v2"/>']
  ];
  for (const [name,href,current,icon] of items) {
    const link = document.createElement('a');
    link.href = href;
    link.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' + icon + '</svg>';
    link.append(name);
    if (current) link.setAttribute('aria-current','page');
    nav.append(link);
  }
  document.body.append(nav);
  document.body.classList.add('platform-page');
  if (!profile && !account) {
    addEventListener('pageshow', event => { if (event.persisted) location.reload(); });
    addEventListener('storage', event => {
      if (event.key === 'mystic-staging-sign-in-change') location.reload();
    });
  }
  if (explore) {
    if (location.hostname.endsWith('.github.io')) identity(null);
    else fetch('/games-api/profile', {cache:'no-store',redirect:'error'})
      .then(response => response.ok ? response.json() : null).then(identity).catch(() => identity(null));
  }
  return {identity,shop};
})();
