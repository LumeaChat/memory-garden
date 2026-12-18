window.MysticProfile = (() => {
  function showIdentity(displayName, avatarId) {
    document.querySelector('#display-title').textContent = displayName || 'Player profile';
    document.querySelector('#selected-medallion').replaceChildren(MysticAvatars.portrait(avatarId, true));
  }

  return {showIdentity};
})();
