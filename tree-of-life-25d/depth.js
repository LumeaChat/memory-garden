(() => {
  const world = document.getElementById('world');
  const surface = document.getElementById('depth-drag');
  const picture = document.getElementById('island-picture');
  const portrait = document.querySelector('#portrait-art img');
  const controls = document.getElementById('depth-controls');
  const slider = document.getElementById('depth-position');
  const reset = document.getElementById('depth-reset');
  const motion = document.getElementById('depth-motion');
  const landscape = matchMedia('(orientation: landscape)');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let still = false;
  let x = 0, y = 0;
  let drag;

  const clamp = value => Math.max(-1, Math.min(1, value));

  function setOffset(horizontal, vertical) {
    x = clamp(horizontal);
    y = clamp(vertical);
    // Percentages keep the parallax proportional to the retained image frame.
    picture.style.setProperty('--far-x', `${x * .68}%`);
    picture.style.setProperty('--far-y', `${y * .54}%`);
    picture.style.setProperty('--ridge-x', `${x * .32}%`);
    picture.style.setProperty('--ridge-y', `${y * .29}%`);
    picture.classList.toggle('depth-displaced', x !== 0 || y !== 0);
    slider.value = Math.round(x * 100);
  }

  function sync() {
    const complete = document.body.classList.contains('complete');
    const available = complete && landscape.matches && !reduced.matches && world.classList.contains('art-ready');
    world.classList.toggle('depth-enabled', available && !still);
    document.body.classList.toggle('depth-static', still);
    if (!available || still) {
      drag = undefined;
      setOffset(0, 0);
    }
    controls.hidden = !available;
    slider.disabled = reset.disabled = still;
    motion.setAttribute('aria-pressed', String(still));
  }

  surface.addEventListener('pointerdown', event => {
    if (!world.classList.contains('depth-enabled') || drag || !event.isPrimary || event.button !== 0) return;
    drag = {id:event.pointerId, startX:event.clientX, startY:event.clientY, x, y};
    surface.setPointerCapture(event.pointerId);
  });
  surface.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    setOffset(drag.x+(event.clientX-drag.startX)/115, drag.y+(event.clientY-drag.startY)/95);
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    surface.addEventListener(type, event => {
      if (drag?.id === event.pointerId) drag = undefined;
    });
  }

  slider.addEventListener('input', () => setOffset(Number(slider.value)/100, 0));
  reset.addEventListener('click', () => setOffset(0, 0));
  motion.addEventListener('click', () => {
    still = !still;
    sync();
  });

  // The full-screen view can open while the board is scrolled. Handle a
  // stationary touch on its buttons without relying on a synthesized click.
  const celebration = document.getElementById('celebrate');
  let buttonTap;
  celebration.addEventListener('touchstart', event => {
    const button = event.target.closest('button');
    const touch = event.touches[0];
    buttonTap = button && event.touches.length === 1
      ? {button, id:touch.identifier, x:touch.clientX, y:touch.clientY} : undefined;
  }, {passive:true});
  celebration.addEventListener('touchcancel', () => { buttonTap = undefined; }, {passive:true});
  celebration.addEventListener('touchend', event => {
    const tap = buttonTap;
    buttonTap = undefined;
    if (!tap || tap.button.disabled || event.touches.length) return;
    const touch = Array.from(event.changedTouches).find(point => point.identifier === tap.id);
    if (!touch || Math.hypot(touch.clientX-tap.x,touch.clientY-tap.y)>12 ||
        !tap.button.contains(document.elementFromPoint(touch.clientX,touch.clientY))) return;
    event.preventDefault();
    tap.button.click();
  }, {passive:false});

  function readyPortrait() {
    world.classList.toggle('portrait-ready', portrait.naturalWidth > 0);
  }
  portrait.addEventListener('load', readyPortrait);
  portrait.addEventListener('error', readyPortrait);
  readyPortrait();
  document.getElementById('island-image').addEventListener('load', sync);
  document.getElementById('island-image').addEventListener('error', sync);
  document.addEventListener('tree-completion-change', sync);
  landscape.addEventListener('change', sync);
  reduced.addEventListener('change', sync);
  sync();
})();
