/* Each crest follows a painted strand, with a wet-sand envelope and a
   shoreward vector in image coordinates. */
window.MysticSurf = (() => {
  const cards = {
    'a-moment-in-paradise': [
      ['M37 67 Q42 69 49 69 T62 72 T76 75', '34,65 44,66 52,67 67,69 80,72 79,76 73,77 64,74 52,72 42,71 35,69', -1.6, 2.5]
    ],
    'paradise-lagoon': [
      ['M41 70 Q47 67 52 65 Q60 62 68 58 Q73 57 77 55', '34,69 43,65 54,61 62,57 74,53 78,54 78,57 70,60 64,63 54,67 47,71 37,73', 2.6, 1.6]
    ],
    'tropical-sunset': [
      ['M38 61 Q48 63 58 65 T73 67', '35,58 48,60 58,61 72,63 77,66 74,69 65,69 54,67 44,65 36,64', -1, 2.8]
    ],
    'golden-pineapple': [
      ['M90 47 Q94 47 97 48', '88,45 97,44 97,49 92,50 89,49', .35, 1.4]
    ],
    'oceans-of-possibility': [
      ['M37 81 Q45 83 54 83 Q67 84 78 82', '34,78 44,79 58,80 68,78 79,79 81,82 76,87 63,88 49,87 39,85', -.7, 3.2],
      ['M32 72 Q42 74 52 74 T70 73', '30,69 43,71 57,70 73,70 75,74 66,76 48,77 35,75', .3, 2.1]
    ],
    'the-lost-island': [
      ['M12 52 Q18 53 24 52 T33 51', '10,50 18,49 24,50 34,49 36,52 26,54 17,55 10,54', -1.4, -.8],
      ['M40 67 Q49 68 55 69 T69 69', '37,65 46,65 52,67 65,66 71,67 72,70 63,71 50,71 42,70', -.2, 1.6]
    ],
    'pearl-of-the-ocean': [
      ['M46 81 Q52 82 59 83 Q66 85 72 82', '44,79 52,80 62,81 72,79 75,81 71,85 62,87 54,85 46,84', .6, 1.4]
    ],
    'the-golden-conch': [
      ['M13 29 Q20 25 25 25 Q31 24 37 26', '10,30 18,23 25,21 33,22 40,24 37,28 30,30 22,30 14,33', 1.6, 1.2]
    ]
  };
  const maps = {
    7: [['M1 63 Q12 60 17 58 Q23 56 31 54 Q39 51 46 49 Q52 47 56 46',
      '0,60 15,55 24,53 34,51 44,47 51,44 58,43 60,46 55,49 47,51 37,55 24,58 12,63 0,66', 3.1, 1.8]],
    8: [['M0 43 Q9 42 17 40 Q23 38 29 38 Q34 37 38 36',
      '0,40 11,39 23,35 35,34 39,35 40,37 33,40 24,41 17,43 8,45 0,46', 2.1, 1.6]]
  };

  let serial = 0;
  function mount(container, regions) {
    if (!regions) return null;
    const surface = document.createElementNS('http://www.w3.org/2000/svg','svg');
    surface.classList.add('illustrated-water','shore-surf');
    surface.dataset.shoreline = '';
    surface.setAttribute('viewBox','0 0 100 100');
    surface.setAttribute('preserveAspectRatio','none');
    surface.setAttribute('aria-hidden','true');
    surface.setAttribute('focusable','false');
    surface.innerHTML = regions.map(([path,wet,x,y],i) => {
      const id = 'surf-envelope-' + ++serial;
      return `<defs><clipPath id="${id}"><polygon points="${wet}"/></clipPath></defs>
        <g clip-path="url(#${id})">${[0,1].map(n => `
          <g class="surf-run" style="--surf-x:${x}px;--surf-y:${y}px;--surf-time:${7.8+i*1.1}s;--surf-phase:-${n*3.9+i*1.47}s">
            <path d="${path}" fill="none" stroke="#e1fff5" stroke-width="1.18" stroke-opacity=".23" stroke-linecap="round"/>
            <path d="${path}" fill="none" stroke="#f4fff8" stroke-width=".34" stroke-opacity=".8" stroke-linecap="round" stroke-dasharray="3.3 .8 1.9 1.2"/>
          </g>`).join('')}</g>`;
    }).join('');
    container.append(surface);
    return surface;
  }

  function mountCard(container, path) {
    container.querySelector(':scope > .shore-surf')?.remove();
    if (!path.includes('/tropical-paradise/')) return;
    mount(container, cards[path.split('/').pop().replace(/\.png$/, '')]);
  }

  function mountMap(scene, artworkIndex) {
    const surface = mount(scene, maps[artworkIndex]);
    if (!surface) return () => {};
    surface.setAttribute('hidden','');
    scene.querySelector('img').decode().then(() => surface.removeAttribute('hidden'), () => {});
    const observer = new IntersectionObserver(([entry]) => {
      surface.classList.toggle('water-on-screen',entry.isIntersecting);
    });
    surface.classList.add('water-observed');
    observer.observe(surface);
    return () => { observer.disconnect(); surface.remove(); };
  }
  return {mountCard, mountMap};
})();
