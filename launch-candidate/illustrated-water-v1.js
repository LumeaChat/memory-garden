/* Move a tiled field of soft highlights over the painting. The stationary
   per-body outlines clip the light; the original pixels are never displaced. */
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

    const definitions = [
      `<radialGradient id="${id}-light">
        <stop stop-color="#ecffff" stop-opacity=".49"/>
        <stop offset=".45" stop-color="#bff9ff" stop-opacity=".25"/>
        <stop offset="1" stop-color="#bff9ff" stop-opacity="0"/>
      </radialGradient>`
    ];
    if (matte) definitions.push(
      `<mask id="${id}-matte" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100" style="mask-type:alpha">
        <image href="${new URL(matte, document.baseURI).href}" width="100" height="100" preserveAspectRatio="none"/>
      </mask>`
    );
    const paints = regions.map(([kind, outline, tilt = kind === 'pool' ? -78 : 0], index) => {
      const key = id + '-' + index;
      const pool = kind === 'pool';
      const repeat = pool ? 7 : 6;
      const angle = tilt * Math.PI / 180;
      const dx = -Math.sin(angle) * repeat;
      const dy = Math.cos(angle) * repeat;
      const duration = (pool ? 11 : 7.5) + (index % 4) * .8;
      definitions.push(`<clipPath id="${key}-clip"><polygon points="${outline}"/></clipPath>
        <pattern id="${key}-light" width="${pool ? 13 : 7}" height="${repeat}" patternUnits="userSpaceOnUse" patternTransform="rotate(${tilt})">
          <g fill="url(#${id}-light)">
            <ellipse cx="1.3" cy="1.5" rx="${pool ? .73 : .55}" ry="${pool ? 1.4 : 1.02}"/>
            <ellipse cx="4.25" cy="3.5" rx="${pool ? .65 : .87}" ry="${pool ? 1.7 : 1.08}" opacity=".72"/>
            <ellipse cx="${pool ? 9.5 : 6.15}" cy="5.05" rx=".66" ry="${pool ? 1.3 : .94}" opacity=".58"/>
          </g>
        </pattern>`);
      return `<g clip-path="url(#${key}-clip)">
        <g class="illustrated-water-flow" style="--water-x:${dx.toFixed(5)}px;--water-y:${dy.toFixed(5)}px;--water-time:${duration}s;--water-phase:-${index * 1.23}s">
          <rect x="-15" y="-15" width="130" height="130" fill="url(#${key}-light)"/>
        </g>
      </g>`;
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
    container.querySelector(':scope > .illustrated-water')?.remove();
    const [world, game, slug] = card.src.replace('./assets/cards/', '').replace(/\.png$/, '').split('/');
    const key = world + '/' + game + '/' + slug;
    const surface = mount(container, MysticCardWater[world + '/' + game]?.[slug]);
    if (surface) surface.dataset.waterCard = key;
  }

  return {mount, mountCard, excludeControls};
})();
