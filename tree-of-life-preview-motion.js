/* Tree of Life preview overlays. The original painting stays fixed. */
(() => {
  const TAU = Math.PI * 2;
  const random = (from, to) => from + Math.random() * (to - from);
  const clamp = value => Math.max(0, Math.min(1, value));

  function buildWater(canvas, art, mask, zones) {
    const {width, height} = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw Error('Water canvas unavailable');
    const output = context.createImageData(width, height);
    const rgba = output.data;
    // Use this matte only to classify paint color at the same coordinate.
    const seen = new Uint8Array(width * height);
    const groups = [];
    let left = width, top = height, right = 0, bottom = 0;
    for (const [kind, polygon, angle = 0, ...holes] of zones) {
      mask.clearRect(0, 0, width, height);
      mask.beginPath();
      for (const ring of [polygon, ...holes]) {
        ring.split(' ').forEach((point, index) => {
          const [x, y] = point.split(',').map(Number);
          mask[index ? 'lineTo' : 'moveTo'](x * width / 100, y * height / 100);
        });
        mask.closePath();
      }
      mask.fill('evenodd');
      const coverage = mask.getImageData(0, 0, width, height).data;
      const fall = kind === 'fall', sea = kind === 'sea', pool = kind === 'pool';
      const direction = angle * Math.PI / 180;
      const dx = Math.cos(direction), dy = Math.sin(direction);
      const points = [];
      const frequency = fall ? .29 : sea ? .095 : .19;
      const acrossFrequency = fall ? .30 : sea ? .19 : .23;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const pixel = y * width + x;
          const i = pixel * 4;
          if (seen[pixel] || coverage[i + 3] !== 255) continue;
          const edge = Math.min(coverage[i - 1], coverage[i + 7],
            coverage[i + 3 - width * 4], coverage[i + 3 + width * 4]);
          const r = art[i], g = art[i + 1], b = art[i + 2];
          const cool = clamp((Math.min(b - r, g - r + 5) - 6) / 18) * clamp((b - 65) / 52);
          const foam = fall && Math.min(r, g, b) > 151 && b >= r - 5 && b >= g - 4 ? .88 : 0;
          const tint = Math.max(cool, foam);
          if (!tint || edge < 96) continue;
          const along = x * dx + y * dy, across = y * dx - x * dy;
          const phase = pool || sea
            ? along * frequency * .38 + across * (sea ? .36 : .52) + Math.sin(along * .06) * 1.7
            : along * frequency + Math.sin(across * acrossFrequency) * 2;
          const fleck = Math.sin((fall ? across : along) * .68 + Math.sin(along * .064) * 2.4);
          const strength = (fall ? 148 : sea ? 105 : 134) * tint * edge / 255;
          points.push(i, phase, along * .12 - across * .22, strength * (.37 + .63 * fleck * fleck));
          rgba[i] = sea ? 227 : 216;
          rgba[i + 1] = 249;
          rgba[i + 2] = 255;
          seen[pixel] = 1;
          left = Math.min(left, x);
          right = Math.max(right, x);
          top = Math.min(top, y);
          bottom = Math.max(bottom, y);
        }
      }
      if (points.length) groups.push({points: Float32Array.from(points),
        speed: fall ? random(4.8, 6) : sea ? random(.95, 1.38) : random(2.2, 2.9)});
    }

    return time => {
      for (const {points, speed} of groups) {
        const primary = time * speed;
        for (let p = 0; p < points.length; p += 4) {
          const pulse = Math.max(0, Math.sin(points[p + 1] - primary));
          const broken = .55 + .45 * Math.sin(points[p + 2] + time * .64);
          rgba[points[p] + 3] = points[p + 3] * pulse * pulse * broken;
        }
      }
      if (groups.length) context.putImageData(output, 0, 0, left, top, right - left + 1, bottom - top + 1);
    };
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

  window.startTreeWater = function(scene, zones, corridors) {
    const image = scene.querySelector(':scope > img');
    const water = scene.querySelector('.journey-water');
    const wildlife = scene.querySelector('.journey-wildlife');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let stopped = false, visible = true, frame, last = -Infinity, time = 0;
    let drawWater, drawWildlife, initialized = false;
    const allowed = () => !stopped && visible && !document.hidden &&
      !reduced.matches && !document.body.classList.contains('no-motion');
    function release(canvas) {
      // Safari may retain backing storage of detached canvases until explicitly resized.
      canvas.width = canvas.height = 1;
    }
    function refresh() {
      cancelAnimationFrame(frame);
      frame = undefined;
      water.hidden = wildlife.hidden = true;
      last = -Infinity;
      if ((drawWater || drawWildlife) && allowed()) frame = requestAnimationFrame(tick);
    }
    function tick(now) {
      if (!allowed()) return;
      if (now - last >= 1000 / 24) {
        if (Number.isFinite(last)) time += Math.min(100, now - last) / 1000;
        if (drawWater) {
          try {
            drawWater(time);
            water.dataset.water = 'ready';
            water.hidden = false;
          } catch (error) {
            drawWater = undefined;
            water.hidden = true;
            water.dataset.water = 'draw-error';
            release(water);
            console.warn('Tree of Life water draw failed', scene.dataset.scene, error);
          }
        }
        if (drawWildlife) {
          try {
            drawWildlife(time);
            wildlife.hidden = false;
          } catch (error) {
            drawWildlife = undefined;
            wildlife.hidden = true;
            release(wildlife);
            console.warn('Tree of Life wildlife draw failed', scene.dataset.scene, error);
          }
        }
        last = now;
      }
      if (drawWater || drawWildlife) frame = requestAnimationFrame(tick);
    }
    function setup() {
      if (stopped || initialized || !allowed() || !image.naturalWidth) return;
      initialized = true;
      const height = Math.min(760, image.naturalHeight);
      const width = Math.round(image.naturalWidth * height / image.naturalHeight);
      const scratch = document.createElement('canvas');
      try {
        water.width = scratch.width = width;
        water.height = scratch.height = height;
        const mask = scratch.getContext('2d', {willReadFrequently: true});
        if (!mask) throw Error('Water mask canvas unavailable');
        mask.drawImage(image, 0, 0, width, height);
        drawWater = buildWater(water, mask.getImageData(0, 0, width, height).data, mask, zones);
      } catch (error) {
        water.dataset.water = 'setup-error';
        release(water);
        console.warn('Tree of Life water setup failed', scene.dataset.scene, error);
      } finally {
        release(scratch);
      }
      try {
        wildlife.width = width;
        wildlife.height = height;
        drawWildlife = buildWildlife(wildlife, corridors);
      } catch (error) {
        release(wildlife);
        console.warn('Tree of Life wildlife setup failed', scene.dataset.scene, error);
      }
    }
    function update() {
      if (stopped) return;
      setup();
      refresh();
    }
    const motion = new MutationObserver(update);
    const viewport = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return;
      visible = entry.isIntersecting;
      update();
    }) : null;
    function waterLost() {
      drawWater = undefined;
      water.hidden = true;
      water.dataset.water = 'context-lost';
      refresh();
    }
    function wildlifeLost() {
      drawWildlife = undefined;
      wildlife.hidden = true;
      refresh();
    }
    function stop() {
      if (stopped) return;
      stopped = true;
      refresh();
      drawWater = drawWildlife = undefined;
      delete water.dataset.water;
      viewport?.disconnect();
      motion.disconnect();
      reduced.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      image.removeEventListener('load', update);
      water.removeEventListener('contextlost', waterLost);
      wildlife.removeEventListener('contextlost', wildlifeLost);
      release(water);
      release(wildlife);
    }
    motion.observe(document.body, {attributes: true, attributeFilter: ['class']});
    viewport?.observe(scene);
    reduced.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    water.addEventListener('contextlost', waterLost, {once: true});
    wildlife.addEventListener('contextlost', wildlifeLost, {once: true});
    // Register before checking complete, to avoid missing a cached image load.
    image.addEventListener('load', update, {once: true});
    if (image.complete) update();
    return stop;
  };
})();
