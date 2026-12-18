/* The first twelve IDs keep their original slots. Artwork follows the approved attachment order. */
window.MysticAvatars = (() => {
  const base = document.currentScript.src;
  const labels = [
    'Butterfly', 'Moon Tiara', 'Golden Veil', 'Golden Circlet',
    'Full Moon', 'Spiral Guardian', 'Fox', 'Blossom Guardian',
    'Amethyst Crystals', 'Star Sage', 'Tree of Life', 'Snowy Owl',
    'Lotus', 'Golden Laurel', 'Forest Guardian', 'Dragon'
  ];
  const ids = labels.map((_, index) => 'avatar-' + String(index + 1).padStart(2, '0'));
  const names = new Map(ids.map((id, index) => [id, labels[index]]));

  function portrait(id, eager = false) {
    if (!names.has(id)) {
      const blank = document.createElement('span');
      blank.className = 'avatar-portrait avatar-neutral';
      blank.textContent = '✧';
      return blank;
    }
    const image = document.createElement('img');
    image.className = 'avatar-portrait';
    image.src = new URL('avatars/' + id + '.jpg', base).href;
    image.alt = '';
    image.width = image.height = 256;
    image.loading = eager ? 'eager' : 'lazy';
    image.decoding = 'async';
    return image;
  }

  function picker(available, selected, root, neutralLabel = 'No avatar') {
    root.classList.add('avatar-grid');
    root.replaceChildren();
    for (const id of [null, ...available.filter(id => names.has(id))]) {
      const label = document.createElement('label');
      label.className = 'avatar-option';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'avatar';
      input.value = id || '';
      input.checked = id === selected;
      const icon = portrait(id);
      icon.setAttribute('aria-hidden', 'true');
      label.append(input, icon);
      if (id) input.setAttribute('aria-label', names.get(id));
      else label.append(neutralLabel);
      root.append(label);
    }
  }

  return {ids, picker, portrait};
})();
