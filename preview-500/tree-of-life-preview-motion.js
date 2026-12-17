/* Tree of Life preview overlays. The original painting stays fixed. */
(() => {
  const TAU = Math.PI * 2;
  const random = (from, to) => from + Math.random() * (to - from);
  const clamp = value => Math.max(0, Math.min(1, value));

  let waterSerial = 0;
  const svgNS = 'http://www.w3.org/2000/svg';
  function svgElement(tag, attributes = {}) {
    const element = document.createElementNS(svgNS, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    return element;
  }

  function ringContains(ring, x, y) {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i], [bx, by] = ring[j];
      if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) inside = !inside;
    }
    return inside;
  }

  function buildWater(svg, zones, height) {
    const coordinate = number => Math.round(number * 100) / 100;
    const prefix = 'journey-water-' + ++waterSerial + '-';
    const defs = svgElement('defs');
    const fragment = document.createDocumentFragment();
    fragment.append(defs);
    let activeRegions = 0;
    for (const [index, [kind, boundary, angle = 0, ...cutouts]] of zones.entries()) {
      const rings = [boundary, ...cutouts].map(ring => ring.split(' ').map(pair => {
        const [x, y] = pair.split(',').map(Number);
        return [x, coordinate(y * height / 100)];
      }));
      const [outer, ...holes] = rings;
      const shape = rings.map(ring => 'M' + ring.map(point => point.join(',')).join('L') + 'Z').join('');
      const fall = kind === 'fall', sea = kind === 'sea', stream = kind === 'stream';
      const radians = (fall || stream ? angle : 0) * Math.PI / 180;
      const dx = Math.cos(radians), dy = Math.sin(radians);
      const along = outer.map(([x, y]) => x * dx + y * dy);
      const cross = outer.map(([x, y]) => -x * dy + y * dx);
      const from = Math.min(...along), end = Math.max(...along);
      const width = Math.max(...cross) - Math.min(...cross);
      const lanes = Math.max(2, Math.ceil(width / (fall ? 1.05 : sea ? 1.82 : 1.28)));
      const tracks = ['', '', ''];
      // Keep highlight centers inside the traced water and away from cutout edges.
      const inset = fall ? .36 : .46;
      const inWater = (x, y) => ringContains(outer, x, y) && !holes.some(ring => ringContains(ring, x, y));
      for (let lane = 0; lane < lanes; lane++) {
        const offset = Math.min(...cross) + width * (lane + .5) / lanes;
        const phase = index * 1.79 + lane * 2.67;
        const variant = lane % tracks.length;
        let running = false, points = 0, track = '';
        for (let u = from; u <= end + .16; u += .52) {
          const v = offset + Math.sin(u * (fall ? .25 : .42) + phase) * (fall ? .18 : .31);
          const x = u * dx - v * dy, y = u * dy + v * dx;
          const safe = inWater(x, y) && inWater(x - inset, y) && inWater(x + inset, y) &&
            inWater(x, y - inset) && inWater(x, y + inset);
          if (!safe) {
            if (points > 1) tracks[variant] += track;
            running = false;
            points = 0;
            track = '';
            continue;
          }
          track += (running ? 'L' : 'M') + coordinate(x) + ',' + coordinate(y);
          points++;
          running = true;
        }
        if (points > 1) tracks[variant] += track;
      }
      if (!tracks.some(Boolean)) continue;
      const id = prefix + index;
      const clip = svgElement('clipPath', {id});
      clip.append(svgElement('path', {d: shape, 'clip-rule': 'evenodd'}));
      defs.append(clip);
      const group = svgElement('g', {'clip-path': 'url(#' + id + ')', fill: 'none',
        'stroke-linecap': 'round', 'stroke-linejoin': 'round'});
      tracks.forEach((track, variation) => {
        if (!track) return;
        const glint = (fall ? 2.4 : sea ? 2.7 : 1.65) + variation * .48;
        const gap = (fall ? 4.7 : sea ? 8.7 : 4.9) + variation * 1.24;
        const cycle = glint + gap;
        const duration = (fall ? 1.4 : sea ? 4.6 : stream ? 2.25 : 3.4) + variation * .37;
        const start = -(index * .89 + variation * .61) % cycle;
        const path = svgElement('path', {
          d: track, stroke: sea ? '#e5faff' : '#dcfaff',
          'stroke-width': fall ? .32 : sea ? .27 : .31,
          'stroke-opacity': fall ? .47 : sea ? .36 : .49,
          'stroke-dasharray': glint + ' ' + gap, 'stroke-dashoffset': start
        });
        path.append(svgElement('animate', {
          attributeName: 'stroke-dashoffset', from: start, to: start - cycle,
          dur: duration + 's', repeatCount: 'indefinite'
        }));
        group.append(path);
      });
      fragment.append(group);
      activeRegions++;
    }
    svg.setAttribute('viewBox', '0 0 100 ' + height);
    svg.replaceChildren(fragment);
    return activeRegions;
  }

  function buildWildlife(canvas, corridors) {
    const context = canvas.getContext('2d');
    if (!context) throw Error('Wildlife canvas unavailable');
    const {width, height} = canvas;
    const butterfly = new Path2D('M0 1C-3-7-10-10-10-5S-9 3-4 3C-9 7-5 10 0 4Z');
    const bird = new Path2D('M-8 0Q-4-4 0 1Q4-4 8 0Q3-1 0 3Q-3-1-8 0Z');
    const wingMark = new Path2D('M-2 0Q-7-6-8-4Q-9-1-2 1ZM-2 3Q-7 5-5 6Q-3 6-2 3Z');
    const actors = corridors.flatMap(corridor => corridor[0] === 'firefly'
      ? [corridor, corridor, corridor] : [corridor]).map(route => ({route, next: null}));
    const glow = context.createRadialGradient(0, 0, .35, 0, 0, 6);
    glow.addColorStop(0, '#fffbd0');
    glow.addColorStop(.24, '#ffe792');
    glow.addColorStop(1, '#ffe79200');
    return time => {
      context.clearRect(0, 0, width, height);
      for (const actor of actors) {
        const [type, x1, y1, x2, y2] = actor.route;
        const isBird = type === 'bird', firefly = type === 'firefly';
        if (actor.next === null) actor.next = time + random(0, isBird ? 3.8 : 1.4);
        if (time < actor.next) continue;
        if (!actor.duration) {
          actor.duration = isBird ? random(4.3, 7.3) : random(5.5, 10.5);
          actor.direction = Math.random() < .5 ? -1 : 1;
          actor.size = isBird ? random(.58, .92) : firefly ? random(.48, .82) : random(.68, 1.03);
          actor.phase = random(0, TAU);
          actor.beat = random(2.1, 3.9);
          actor.anchor = random(.26, .74);
          actor.color = Math.random() < .5 ? '#e6ab68' : '#cbb1f4';
        }
        const p = (time - actor.next) / actor.duration;
        if (p >= 1) {
          actor.duration = 0;
          actor.next = time + (isBird ? random(4, 10) : random(.8, 3.7));
          continue;
        }
        const phase = actor.phase, travel = actor.direction === 1 ? p : 1 - p;
        const u = firefly ? actor.anchor + Math.sin(p * 5 + phase) * .23
          : isBird ? travel : travel * .82 + .09 + Math.sin(p * 12 + phase) * .065;
        const v = firefly ? .5 + .31 * Math.sin(p * 5 + phase * .8)
          : isBird ? .5 + .29 * Math.sin(p * 3.4 + phase)
          : .5 + .34 * Math.sin(p * 11 + phase) + .13 * Math.sin(p * 30 + phase);
        const x = (x1 + (x2 - x1) * u) * width / 100;
        const y = (y1 + (y2 - y1) * v) * height / 100;
        const fade = Math.min(1, p * 9, (1 - p) * 8);
        context.save();
        context.translate(x, y);
        const spriteScale = actor.size * height / 760;
        context.scale(spriteScale, spriteScale);
        context.globalAlpha = fade;
        if (firefly) {
          context.globalAlpha *= .36 + .64 * Math.pow((1 + Math.sin(time * actor.beat + phase)) / 2, 2);
          context.fillStyle = glow;
          context.fillRect(-6, -6, 12, 12);
          context.fillStyle = '#fff9c9';
          context.fillRect(-.9, -.9, 1.8, 1.8);
        } else if (isBird) {
          const flap = Math.sin(time * actor.beat * TAU + phase);
          context.rotate(-.07 * actor.direction);
          context.scale(actor.direction, .68 + .57 * flap);
          context.fillStyle = '#464257';
          context.fill(bird);
        } else {
          const wing = .28 + .72 * Math.abs(Math.sin(time * actor.beat * TAU + phase));
          context.rotate(actor.direction * .33 + Math.sin(p * 20 + phase) * .33);
          context.lineWidth = .85;
          context.strokeStyle = '#52405b';
          for (const side of [-1, 1]) {
            context.save();
            context.scale(side * wing, 1);
            context.fillStyle = actor.color;
            context.fill(butterfly);
            context.stroke(butterfly);
            context.fillStyle = '#fff0d6';
            context.fill(wingMark);
            context.restore();
          }
          context.fillStyle = '#514052';
          context.fillRect(-.65, -2, 1.3, 7);
        }
        context.restore();
      }
    };
  }

  window.startTreeWater = function(scene, zones, corridors, diagnostic) {
    const image = scene.querySelector(':scope > img');
    const water = scene.querySelector('.journey-water-layer');
    const wildlife = scene.querySelector('.journey-wildlife');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const details = diagnostic?.closest('details');
    let ready = false, stopped = false, visible = true, error = '';
    let regions = 0, wildlifeFrame, last = -Infinity, time = 0, drawWildlife, wildlifeAttempted = false;
    let diagnosticTimer;
    const allowed = () => !stopped && visible && !document.hidden &&
      !reduced.matches && !document.body.classList.contains('no-motion');

    function report() {
      if (!diagnostic) return;
      const clock = ready ? Math.floor(water.getCurrentTime() * 60) : 0;
      const state = error ? 'Fallback · ' + error : !ready ? 'Initializing' : allowed() ? 'Active' : 'Paused';
      diagnostic.textContent = image.alt + ' · SVG water · ' + state +
        ' · clock ' + clock + ' · regions ' + regions + '/' + zones.length;
    }

    function updateDiagnostic() {
      clearInterval(diagnosticTimer);
      if (details?.open && !document.hidden) {
        report();
        diagnosticTimer = setInterval(report, 500);
      }
    }

    function releaseWildlife() {
      drawWildlife = undefined;
      wildlife.hidden = true;
      wildlife.width = wildlife.height = 1;
    }

    function tick(now) {
      if (!allowed() || !visible || !drawWildlife) return;
      if (now - last >= 1000 / 24) {
        try {
          if (Number.isFinite(last)) time += Math.min(100, now - last) / 1000;
          drawWildlife(time);
          wildlife.hidden = false;
          last = now;
        } catch (failure) {
          releaseWildlife();
          console.warn('Tree of Life wildlife draw failed', scene.dataset.scene, failure);
          return;
        }
      }
      wildlifeFrame = requestAnimationFrame(tick);
    }

    function refresh() {
      if (stopped) return;
      if (!ready && !error && allowed() && image.complete) {
        initialize();
        return;
      }
      if (ready) {
        if (allowed()) water.unpauseAnimations();
        else water.pauseAnimations();
      }
      water.classList.toggle('is-visible', ready && allowed());
      cancelAnimationFrame(wildlifeFrame);
      last = -Infinity;
      wildlife.hidden = true;
      if (allowed() && visible && image.naturalWidth && !wildlifeAttempted) {
        wildlifeAttempted = true;
        try {
          wildlife.height = Math.min(760, image.naturalHeight);
          wildlife.width = Math.round(image.naturalWidth * wildlife.height / image.naturalHeight);
          drawWildlife = buildWildlife(wildlife, corridors);
        } catch (failure) {
          releaseWildlife();
          console.warn('Tree of Life wildlife setup failed', scene.dataset.scene, failure);
        }
      }
      if (allowed() && visible && drawWildlife) wildlifeFrame = requestAnimationFrame(tick);
      updateDiagnostic();
    }

    function initialize() {
      if (stopped || ready || error) return;
      if (!image.complete || !allowed()) return;
      try {
        if (!image.naturalWidth) throw Error('painting unavailable');
        if (typeof water.pauseAnimations !== 'function' ||
            typeof water.unpauseAnimations !== 'function' ||
            typeof water.getCurrentTime !== 'function' ||
            typeof svgElement('animate').beginElement !== 'function') throw Error('SVG animation unavailable');
        water.pauseAnimations();
        regions = buildWater(water, zones, 100 * image.naturalHeight / image.naturalWidth);
        if (!regions) throw Error('water geometry unavailable');
        water.setCurrentTime(0);
        ready = true;
      } catch (failure) {
        water.replaceChildren();
        error = failure.message || 'water initialization failed';
      }
      refresh();
    }

    const motion = new MutationObserver(refresh);
    const viewport = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }) : null;
    motion.observe(document.body, {attributes: true, attributeFilter: ['class']});
    viewport?.observe(scene);
    reduced.addEventListener('change', refresh);
    document.addEventListener('visibilitychange', refresh);
    details?.addEventListener('toggle', updateDiagnostic);
    image.addEventListener('load', initialize, {once: true});
    image.addEventListener('error', initialize, {once: true});
    wildlife.addEventListener('contextlost', releaseWildlife, {once: true});
    report();
    initialize();

    return () => {
      if (stopped) return;
      stopped = true;
      if (ready) water.pauseAnimations();
      water.classList.remove('is-visible');
      water.replaceChildren();
      cancelAnimationFrame(wildlifeFrame);
      clearInterval(diagnosticTimer);
      releaseWildlife();
      viewport?.disconnect();
      motion.disconnect();
      reduced.removeEventListener('change', refresh);
      document.removeEventListener('visibilitychange', refresh);
      details?.removeEventListener('toggle', updateDiagnostic);
      image.removeEventListener('load', initialize);
      image.removeEventListener('error', initialize);
      wildlife.removeEventListener('contextlost', releaseWildlife);
    };
  };
})();
