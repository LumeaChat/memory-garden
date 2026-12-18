/* Avatar IDs are stable. Numbered medallions are temporary design placeholders. */
window.MysticProfile = (() => {
  function picker(ids, selected, root) {
    root.replaceChildren();
    for (const [index, id] of [null, ...ids].entries()) {
      const label = document.createElement('label');
      label.className = 'slot';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'avatar';
      input.value = id || '';
      input.checked = id === selected;
      const icon = document.createElement('span');
      icon.className = 'medallion';
      icon.setAttribute('aria-hidden', 'true');
      icon.textContent = id ? String(index).padStart(2, '0') : '✧';
      label.append(input, icon, id ? 'Slot ' + index : 'No avatar');
      root.append(label);
    }
  }

  function showIdentity(displayName, avatarId) {
    document.querySelector('#display-title').textContent = displayName || 'Player profile';
    document.querySelector('#selected-medallion').textContent = avatarId?.slice(-2) || '✧';
  }

  return {picker, showIdentity};
})();
