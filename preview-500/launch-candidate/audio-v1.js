/* Sound design from sound-preview.html at 3a47184. */
window.MysticAudio = (() => {
  const landscapes = {
    moon: {roots:[220,261.63,293.66,329.63,440], ratios:[1,1.5,3,4], vol:.043},
    tree: {roots:[261.63,293.66,329.63,349.23,392], ratios:[1,1.5,2,2.5], vol:.055},
    tropical: {roots:[349.23,392,440,523.25,587.33], ratios:[1,1.5,2,3], vol:.04},
    forest: {roots:[146.83,174.61,196,220,261.63], ratios:[1,1.5,3,4], vol:.06}
  };
  const tracks = {life:'tree', moon:'moon', tropical:'tropical', forest:'forest'};
  const ambientKey = game => 'mystic-launch-ambient:' + game;
  const gameplayKey = game => 'mystic-launch-sound:' + game;
  const ambient = game => (MysticLaunch.storage.getItem(ambientKey(game)) ??
    MysticLaunch.storage.getItem(gameplayKey(game))) !== 'off';
  const gameplay = game => MysticLaunch.storage.getItem(gameplayKey(game)) !== 'off';
  let game, track, context, bed, effects, interval, nextTone, nextWater, lastRoot;
  let fxUntil = 0, armed = false, inactive = false, restoring = false;
  const notify = () => document.dispatchEvent(new Event('mystic-audio-state'));
  const allowed = kind => !!game && (kind === 'ambient' ? ambient(game) : gameplay(game));
  const quickKey = (id,kind) => 'mystic-quick-sound:' + id + ':' + kind;
  const preference = kind => MysticLaunch.storage.getItem(quickKey(game,kind));
  const enabled = kind => allowed(kind) && preference(kind) !== 'off';
  const selected = kind => enabled(kind) && (armed || preference(kind) === 'on');
  const playing = kind => !!(armed && context?.state === 'running' && !inactive && !document.hidden && enabled(kind));

  function bus(gain) {
    const output = context.createGain();
    output.gain.value = gain;
    output.connect(context.destination);
    return {output, sources:new Set()};
  }

  function own(bus, source, chain) {
    bus.sources.add(source);
    source.onended = () => {
      source.disconnect();
      for (const node of chain) node.disconnect();
      bus.sources.delete(source);
    };
  }

  function release(bus) {
    if (!bus) return;
    const now = context.currentTime;
    bus.output.gain.cancelScheduledValues(now);
    bus.output.gain.setTargetAtTime(0, now, .015);
    for (const source of bus.sources) {
      try { source.stop(now + .08); } catch { /* Already stopped. */ }
    }
    setTimeout(() => bus.output.disconnect(), 160);
  }

  function note(bus, f, t, d, v, type = 'sine', end = f) {
    const oscillator = context.createOscillator(), envelope = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(f,t);
    oscillator.frequency.exponentialRampToValueAtTime(end,t+d);
    envelope.gain.setValueAtTime(.0001,t);
    envelope.gain.exponentialRampToValueAtTime(v,t+Math.min(.025,d/4));
    envelope.gain.exponentialRampToValueAtTime(.0001,t+d);
    oscillator.connect(envelope).connect(bus.output);
    own(bus, oscillator, [envelope]);
    oscillator.start(t);
    oscillator.stop(t+d+.02);
  }

  function movingNoise(id) {
    const moon = id === 'moon', tropical = id === 'tropical';
    const source = context.createBufferSource();
    const buffer = context.createBuffer(1, context.sampleRate * (moon ? 3 : 8), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let smooth = 0;
    for (let i=0; i<samples.length; i++) {
      const white = Math.random()*2-1;
      smooth = moon ? (smooth+.025*white)/1.025 : .96*smooth+.04*white;
      samples[i] = smooth * (moon ? 5 : 3);
    }
    if (!moon) for (let i=0; i<256; i++) {
      samples[i] *= i/256;
      samples[samples.length-1-i] *= i/256;
    }
    source.buffer = buffer;
    source.loop = true;
    const low = context.createBiquadFilter(), gain = context.createGain();
    low.type = 'lowpass';
    low.frequency.value = moon ? 330 : tropical ? 650 : 950;
    low.Q.value = moon ? .2 : .4;
    gain.gain.value = moon ? .030 : tropical ? .011 : .008;
    const filters = [low,gain];
    if (moon) source.connect(low);
    else {
      const high = context.createBiquadFilter();
      high.type = 'highpass';
      high.frequency.value = 180;
      source.connect(high).connect(low);
      filters.push(high);
    }
    low.connect(gain).connect(bed.output);
    const swell = context.createOscillator(), depth = context.createGain();
    swell.frequency.value = moon || tropical ? .10 : .14;
    depth.gain.value = moon ? .008 : gain.gain.value*.45;
    swell.connect(depth).connect(gain.gain);
    own(bed,source,filters);
    own(bed,swell,[depth]);
    source.start();
    swell.start();
  }

  function schedule() {
    if (!bed || context.state !== 'running') return;
    const now = context.currentTime, horizon = now+.65;
    const {roots, ratios, vol} = landscapes[track];
    nextTone = Math.max(now,nextTone);
    while (nextTone < horizon) {
      const t = nextTone;
      let i = Math.floor(Math.random()*roots.length);
      if (i === lastRoot) i = (i+1)%roots.length;
      lastRoot = i;
      const f = roots[i], d = 4.5+Math.random()*1.5;
      note(bed,f,t,d,vol*(.65+Math.random()*.15));
      note(bed,f*ratios[1],t+.25+Math.random()*.35,d*.8,vol*.4);
      if (Math.random()<.78) note(bed,f*ratios[2],t+.7+Math.random()*.6,1.4+Math.random(),vol*.38);
      if (Math.random()<.43) note(bed,f*ratios[3],t+1.6+Math.random()*.5,1.6,vol*.22);
      nextTone += 1.8+Math.random()*.65;
    }
    if (track !== 'tree' && track !== 'forest') return;
    nextWater = Math.max(now,nextWater);
    while (nextWater < horizon) {
      const f = 380+Math.random()*270;
      note(bed,f,nextWater,.19+Math.random()*.15,.003,'sine',f*.65);
      nextWater += .8+Math.random()*1.8;
    }
  }

  function stopBed() {
    clearInterval(interval);
    release(bed);
    bed = undefined;
  }

  function stopEffects() {
    release(effects);
    effects = undefined;
    fxUntil = 0;
  }

  function sync() {
    notify();
    if (!game || !context || !armed || inactive || document.hidden) return;
    if (!enabled('gameplay')) stopEffects();
    if (!track || !enabled('ambient')) {
      stopBed();
      return;
    }
    if (bed || context.state !== 'running') return;
    bed = bus(.0001);
    const now = context.currentTime;
    bed.output.gain.setValueAtTime(.0001,now);
    bed.output.gain.linearRampToValueAtTime(.55,now+.5);
    nextTone = now;
    nextWater = now+.8;
    lastRoot = -1;
    movingNoise(track);
    schedule();
    interval = setInterval(schedule,200);
  }

  function wake(event, explicit = false) {
    if (!game || !event.isTrusted || document.hidden || (!enabled('ambient') && !enabled('gameplay'))) return;
    if (!explicit && event.target?.closest?.('[data-quick-sound]')) return;
    try {
      context ??= new (window.AudioContext || window.webkitAudioContext)();
      armed = true;
      if (context.state === 'running') sync();
      else context.resume().then(sync, () => {});
    } catch { /* Sound is optional when no audio device is available. */ }
  }

  function select(nextGame, world) {
    const nextTrack = tracks[world];
    if (nextTrack !== track || game !== nextGame) {
      stopBed();
      stopEffects();
      game = nextGame;
      track = nextTrack;
    }
    sync();
  }

  function effect(id) {
    if (!game || !context || !armed || inactive || document.hidden || !enabled('gameplay')) return;
    const now = context.currentTime;
    // Keep an effects lane so the short feedback never masks earned rewards.
    if ((id === 'tap' || id === 'match') && fxUntil > now+.12) return;
    effects ??= bus(.65);
    const start = Math.max(now,fxUntil);
    let end = start;
    const play = (f,t,d,v,type,pitch) => {
      note(effects,f,start+t,d,v,type,pitch);
      end = Math.max(end,start+t+d);
    };
    const chimes = (freqs, spacing, vol, duration) => freqs.forEach((f,i) => {
      play(f,i*spacing,duration,vol);
      play(f*2.01,i*spacing,duration*.6,vol*.18);
    });
    switch (id) {
      case 'tap': play(410,0,.075,.08,'triangle',160); play(950,.005,.035,.025,'sine',460); break;
      case 'match': chimes([880,1174.66,1318.51,1760],.07,.08,.42); break;
      case 'coin': play(1250,0,.19,.095,'triangle',1100); play(2230,.015,.15,.035); play(1550,.09,.22,.07); break;
      case 'crystal': chimes([1046.5,1568,2093,2637],.075,.07,.8); break;
      case 'reward': chimes([523.25,783.99,1046.5,1318.5,1568,2093],.09,.075,.8); break;
      case 'complete': chimes([523.25,659.25,783.99,1046.5,1318.5],.15,.095,.85); break;
      case 'unlock': chimes([392,523.25,659.25,783.99,1046.5,1318.5,1568],.13,.08,1.1); break;
      case 'fail': play(392,0,.35,.055); play(329.63,.19,.5,.045); break;
    }
    fxUntil = end+.02;
  }

  function quiet() {
    stopBed();
    stopEffects();
  }

  function foreground() {
    if (!armed || !context || restoring || inactive || document.hidden) return;
    if (context.state === 'running') sync();
    else {
      restoring = true;
      context.resume().then(sync, () => {}).finally(() => { restoring = false; });
    }
  }

  addEventListener('click',wake,true);
  addEventListener('keydown',wake,true);
  addEventListener('pointerup',wake,true);
  // Touch release is an activation event on iOS Safari, including drag gestures.
  addEventListener('touchend',wake,{capture:true,passive:true});
  addEventListener('pointerdown',event => { if (event.pointerType === 'mouse') wake(event); },true);
  addEventListener('change', event => {
    if (event.target.matches?.('[data-ambient], [data-sound]')) wake(event);
  });
  document.addEventListener('visibilitychange',() => document.hidden ? quiet() : foreground());
  addEventListener('pagehide',() => { inactive = true; quiet(); });
  addEventListener('pageshow',() => { inactive = false; foreground(); });
  addEventListener('storage',sync);

  function bindQuickSound() {
    const group = document.getElementById('quick-sound');
    const buttons = group.querySelectorAll('[data-quick-sound]');
    function render() {
      group.hidden = !game || ![...buttons].some(button => allowed(button.dataset.quickSound));
      if (!game) return;
      for (const button of buttons) {
        const kind = button.dataset.quickSound;
        const on = selected(kind);
        button.hidden = !allowed(kind);
        button.setAttribute('aria-pressed', String(on));
        button.textContent = (kind === 'ambient' ? 'Background' : 'Effects') + (on ? ' on' : ' off');
      }
    }
    for (const button of buttons) {
      button.onclick = event => {
        const kind = button.dataset.quickSound;
        if (!allowed(kind)) return;
        const other = kind === 'ambient' ? 'gameplay' : 'ambient';
        // Unlocking the shared AudioContext must not start the untouched channel.
        if (!armed && preference(other) === null) {
          MysticLaunch.storage.setItem(quickKey(game,other), 'off');
        }
        const on = !selected(kind);
        MysticLaunch.storage.setItem(quickKey(game,kind), on ? 'on' : 'off');
        if (on) wake(event, true);
        sync();
      };
    }
    document.addEventListener('mystic-audio-state',render);
    addEventListener('pageshow',render);
    render();
  }

  return {select, effect, ambient, gameplay, playing, bindQuickSound, masterChanged(id, kind, on) {
    if (on) MysticLaunch.storage.setItem(quickKey(id,kind), 'on');
    sync();
  }, setAmbient(game,enabled) {
    MysticLaunch.storage.setItem(ambientKey(game),enabled?'on':'off');
    this.masterChanged(game, 'ambient', enabled);
  }, preserveAmbient(game) {
    if (MysticLaunch.storage.getItem(ambientKey(game)) === null) {
      MysticLaunch.storage.setItem(ambientKey(game),ambient(game)?'on':'off');
    }
  }, sync};
})();
