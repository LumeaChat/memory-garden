/* Move soft, directional highlights inside stationary water outlines.
   The original painting stays fixed. */
window.MysticWater = (() => {
  const namespace = 'http://www.w3.org/2000/svg';
  let serial = 0;
  let observer;
  const syncVisibility = () => document.body.classList.toggle('water-tab-hidden', document.hidden);
  document.addEventListener('visibilitychange', syncVisibility);

  function observe(surface) {
    if (!('IntersectionObserver' in window)) return;
    observer ??= new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) target.classList.toggle('water-on-screen', isIntersecting);
    });
    surface.classList.add('water-observed');
    observer.observe(surface);
  }

  // Follow the same moving dashed tracks as the landscape overlays. Stagger
  // individual channels so the highlights travel without synchronized bands.
  function flowTracks(kind, outline, tilt, index) {
    const pool = kind === 'pool';
    const angle = tilt * Math.PI / 180;
    const dx = -Math.sin(angle), dy = Math.cos(angle);
    const points = outline.split(' ').map(pair => pair.split(',').map(Number));
    const along = points.map(([x,y]) => x * dx + y * dy);
    const across = points.map(([x,y]) => -x * dy + y * dx);
    const start = Math.min(...along) - 2, end = Math.max(...along) + 2;
    const left = Math.min(...across), width = Math.max(...across) - left;
    const lanes = Math.max(2, Math.ceil(width / (pool ? 2.4 : 1.45)));
    const tracks = ['', '', ''];
    const point = (u,v) => (u * dx - v * dy).toFixed(2) + ',' + (u * dy + v * dx).toFixed(2);

    for (let lane = 0; lane < lanes; lane++) {
      const offset = left + width * (lane + .5) / lanes;
      const phase = index * 1.79 + lane * 2.67;
      let path = 'M' + point(start - lane % 5 * .97, offset);
      for (let u = start; u <= end + 1; u += 1.25) {
        const v = offset + Math.sin(u * .31 + phase) * (pool ? .27 : .17);
        path += 'L' + point(u,v);
      }
      tracks[lane % tracks.length] += path;
    }
    return tracks.map((track, variant) => {
      if (!track) return '';
      const glint = (pool ? 3.2 : 3.9) + variant * .7;
      const gap = (pool ? 9.2 : 6.4) + variant * 1.3;
      const period = glint + gap;
      const duration = (pool ? 6.4 : 4.1) + variant * .55;
      const phase = -(index * .91 + variant * 1.37);
      return `<path class="illustrated-water-flow" d="${track}" fill="none" stroke="#dcfaff"
        stroke-width="${pool ? .38 : .46}" stroke-opacity="${pool ? .43 : .55}"
        stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${glint} ${gap}"
        style="--water-cycle:${-period};--water-time:${duration}s;--water-phase:${phase}s"/>`;
    }).join('');
  }

  function mount(container, regions, {stage, trackVisibility = false, aspect = 1, matte} = {}) {
    if (!regions?.length) return;
    const id = 'illustrated-water-' + ++serial;
    const surface = document.createElementNS(namespace, 'svg');
    surface.classList.add('illustrated-water');
    surface.setAttribute('viewBox', '0 0 ' + (100 * aspect) + ' 100');
    surface.setAttribute('preserveAspectRatio', aspect === 1 ? 'none' : 'xMidYMid meet');
    surface.setAttribute('aria-hidden', 'true');
    surface.setAttribute('focusable', 'false');
    if (stage !== undefined) surface.dataset.waterStage = stage;

    const definitions = [];
    if (matte) definitions.push(
      `<mask id="${id}-matte" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style="mask-type:alpha">
        <image href="${new URL(matte, document.baseURI).href}" width="100" height="100" preserveAspectRatio="none"/>
      </mask>`
    );
    const paints = regions.map(([kind, outline, tilt = kind === 'pool' ? -78 : 0], index) => {
      const key = id + '-' + index;
      definitions.push(`<clipPath id="${key}-clip"><polygon points="${outline}"/></clipPath>`);
      return `<g clip-path="url(#${key}-clip)">${flowTracks(kind, outline, tilt, index)}</g>`;
    });
    surface.innerHTML = '<defs>' + definitions.join('') + '</defs>' +
      `<g transform="scale(${aspect} 1)"><g${matte ? ` mask="url(#${id}-matte)"` : ''}>${paints.join('')}</g></g>`;
    container.append(surface);
    if (trackVisibility) observe(surface);
    return surface;
  }

  function excludeControls(surface, container, selectors) {
    const mask = document.createElementNS(namespace, 'mask');
    mask.id = 'illustrated-water-controls-' + ++serial;
    mask.setAttribute('maskUnits', 'userSpaceOnUse');
    mask.style.maskType = 'luminance';
    const artwork = surface.querySelector(':scope > g');
    artwork.setAttribute('mask', `url(#${mask.id})`);
    surface.querySelector('defs').append(mask);
    const align = () => {
      const area = container.getBoundingClientRect();
      if (!area.width || !area.height) return;
      const fields = [...container.querySelectorAll(selectors)].map(el => el.getBoundingClientRect());
      mask.innerHTML = '<rect width="100" height="100" fill="white"/>' + fields
        .filter(box => box.width && box.height)
        .map(box => {
          const x = (box.left - area.left) * 100 / area.width;
          const y = (box.top - area.top) * 100 / area.height;
          const w = box.width * 100 / area.width;
          const h = box.height * 100 / area.height;
          return `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="black"/>`;
        }).join('');
    };
    if ('ResizeObserver' in window) new ResizeObserver(align).observe(container);
    align();
    return align;
  }

  function mountCard(container, card) {
    container.querySelector(':scope > .illustrated-water:not(.shore-surf)')?.remove();
    MysticSurf.mountCard(container, card.src);
    const [world, game, slug] = card.src.replace('./assets/cards/', '').replace(/\.png$/, '').split('/');
    const key = world + '/' + game + '/' + slug;
    const surface = mount(container, MysticCardWater[world + '/' + game]?.[slug]);
    if (surface) surface.dataset.waterCard = key;
  }

  function unmount(surface) {
    if (!surface) return;
    observer?.unobserve(surface);
    surface.remove();
  }
  return {mount, unmount, mountCard, excludeControls};
})();
