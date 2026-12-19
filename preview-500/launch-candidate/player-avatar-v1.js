window.bindPlayerAvatar = (button) => {
  const neutral = button.querySelector('svg');
  const cloud = window.MysticCloudSaves;
  if (!cloud || !window.MysticAvatars) return;
  button.onclick = () => {
    const world = cloud.world === 'life' ? '' : '&world=' + encodeURIComponent(cloud.world);
    location.assign('../platform-preview/profile.html?from=' + encodeURIComponent(cloud.game) + world);
  };
  addEventListener('mystic-save-blocked', clear);
  let revision = 0, controller;
  function clear() {
    revision++;
    controller?.abort();
    button.querySelector('img')?.remove();
    neutral.style.display = '';
    button.classList.remove('has-player-avatar');
  }
  async function refresh() {
    clear();
    const ticket = revision;
    try {
      if (!await cloud.ready || ticket !== revision || document.hidden || !cloud.data) return;
      controller = new AbortController();
      const response = await fetch('/games-api/profile', {credentials:'same-origin', cache:'no-store', redirect:'error', signal:controller.signal});
      if (!response.ok) return;
      const {avatarId,playerId} = await response.json();
      if (ticket !== revision || document.hidden || !cloud.data || playerId !== cloud.playerId || !MysticAvatars.ids.includes(avatarId)) return;
      const image = MysticAvatars.portrait(avatarId, true);
      // The general portrait is larger. Fix the header dimensions even while its stylesheet loads.
      image.width = image.height = 40;
      image.style.width = image.style.height = '40px';
      image.style.objectFit = 'cover';
      const show = () => {
        if (ticket !== revision || document.hidden || !cloud.data || playerId !== cloud.playerId) return;
        neutral.style.display = 'none';
        button.classList.add('has-player-avatar');
        button.querySelector('img')?.remove();
        button.append(image);
      };
      if (image.complete && image.naturalWidth) show();
      else image.addEventListener('load', show, {once:true});
    } catch { /* Keep the original icon when profile data is unavailable. */ }
  }
  addEventListener('storage', event => {
    if (event.key === 'mystic-staging-sign-in-change' || event.key === null) clear();
  });
  addEventListener('pagehide', clear);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clear();
    else void refresh();
  });
  void refresh();
};
