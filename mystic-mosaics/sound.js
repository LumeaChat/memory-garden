// Adapted from preview-500/launch-candidate/audio-v1.js. Use the Tropical
// soundscape, with the same envelopes and launch preference keys.
const mosaicSound=(()=>{
  let context,bed,effects,playing=false,inactive=false,waves;
  let interval,nextTone,lastRoot;
  let nextGem=0,nextClink=0,accentUntil=0;
  const keys={ambient:'mystic-launch-ambient:mosaics',gameplay:'mystic-launch-sound:mosaics'};
  const controls={},local=new Map();
  function read(key){
    if(local.has(key))return local.get(key);
    try{return localStorage.getItem(key)}catch{return null}
  }
  function write(key,value){
    try{localStorage.setItem(key,value);local.delete(key)}catch{local.set(key,value)}
  }
  const quick=k=>'mystic-quick-sound:mosaics:'+k;
  const master=k=>read(keys[k])??(k==='ambient'?read(keys.gameplay):null);
  const enabled=k=>master(k)!=='off'&&read(quick(k))!=='off';
  const visible=()=>!document.hidden&&!inactive;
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

  const tropical={roots:[349.23,392,440,523.25,587.33], ratios:[1,1.5,2,3], vol:.04};
  function schedule() {
    if (!bed || context.state !== 'running') return;
    const now = context.currentTime, horizon = now+.65;
    const {roots, ratios, vol} = tropical;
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
  }

  function startTropical(){
    if(!waves){
      waves=context.createBuffer(1,context.sampleRate*8,context.sampleRate);
      const samples=waves.getChannelData(0);
      let smooth=0;
      for(let i=0;i<samples.length;i++){
        smooth=.96*smooth+.04*(Math.random()*2-1);
        samples[i]=3*smooth;
      }
      for(let i=0;i<256;i++){
        samples[i]*=i/256;
        samples[samples.length-1-i]*=i/256;
      }
    }
    const source=context.createBufferSource(),low=context.createBiquadFilter(),gain=context.createGain();
    source.buffer=waves;
    source.loop=true;
    const high=context.createBiquadFilter();
    high.type='highpass';
    high.frequency.value=180;
    low.type='lowpass';
    low.frequency.value=650;
    low.Q.value=.4;
    gain.gain.value=.011;
    source.connect(high).connect(low).connect(gain).connect(bed.output);
    const swell=context.createOscillator(),depth=context.createGain();
    swell.frequency.value=.10;
    depth.gain.value=gain.gain.value*.45;
    swell.connect(depth).connect(gain.gain);
    own(bed,source,[low,gain,high]);
    own(bed,swell,[depth]);
    const now=context.currentTime;
    bed.output.gain.setValueAtTime(.0001,now);
    bed.output.gain.linearRampToValueAtTime(.55,now+.5);
    source.start();
    swell.start();
    nextTone=now;
    lastRoot=-1;
    schedule();
    interval=setInterval(schedule,200);
  }
  function renderControls(){
    for(const k of Object.keys(controls))controls[k].checked=enabled(k);
  }
  function sync(){
    if(!visible()||!enabled('gameplay')){
      release(effects);
      effects=null;
      nextGem=nextClink=accentUntil=0;
    }
    if(!playing||!visible()||!enabled('ambient')){
      clearInterval(interval);
      release(bed);
      bed=null;
    }else if(!bed&&context?.state==='running'){
      bed=bus(.0001);
      startTropical();
    }
  }
  function wake(event){
    if(!visible()||!event.isTrusted||(!enabled('ambient')&&!enabled('gameplay')))return;
    try{
      if(!context){
        context=new (window.AudioContext||window.webkitAudioContext)();
        context.onstatechange=sync;
      }
      if(context.state!=='running')context.resume().then(sync,()=>{});
      else sync();
    }catch{ /* Audio is optional. */ }
  }
  for(const [k,title] of [['gameplay','Effects'],['ambient','Background']]){
    const label=document.createElement('label'),input=controls[k]=document.createElement('input');
    input.type='checkbox';
    input.id='sound-'+k;
    label.append(input,' '+title);
    document.querySelector('#settingsDialog .settings-actions').prepend(label);
    input.onchange=e=>{
      if(k==='gameplay'&&read(keys.ambient)===null)write(keys.ambient,master('ambient')??'on');
      const value=input.checked?'on':'off';
      write(keys[k],value);
      write(quick(k),value);
      if(input.checked)wake(e);
      sync();
    };
  }
  for(const type of ['pointerup','touchend','click','keydown'])addEventListener(type,wake,{capture:true,passive:true});
  function foreground(){
    sync();
    if(visible()&&playing&&context&&context.state!=='running')context.resume().then(sync,()=>{});
  }
  document.addEventListener('visibilitychange',foreground);
  addEventListener('pagehide',()=>{inactive=true;sync()});
  addEventListener('pageshow',()=>{inactive=false;foreground()});
  addEventListener('storage',()=>{renderControls();sync()});
  renderControls();
  sync();

  function effect(id){
    if(!playing||!visible()||!enabled('gameplay')||context?.state!=='running')return;
    const now=context.currentTime;
    const gem=id==='crack'||id==='twinkle';
    // Drop excess events rather than queuing an audible backlog.
    if(gem&&(now<nextGem||effects?.sources.size>=8))return;
    if(id==='coin'&&now<nextClink)return;
    effects??=bus(.65);
    // When reduced motion skips the key flight, space the two chimes.
    const start=gem||id==='coin'?now:Math.max(now,accentUntil);
    const play=(f,t,d,v,type,pitch)=>note(effects,f,start+t,d,v,type,pitch);
    const chimes=(freqs,spacing,vol,duration)=>freqs.forEach((f,i)=>{
      play(f,i*spacing,duration,vol);
      play(f*2.01,i*spacing,duration*.6,vol*.18);
    });
    if(gem)nextGem=now+.095;
    switch(id){
      case 'crack':
        play(1860,0,.032,.018,'triangle',1050);
        play(2770,.009,.054,.010,'sine',2350);
        break;
      case 'twinkle':
        play(1174.66,0,.078,.018);
        play(1760,.018,.083,.012);
        break;
      case 'coin':nextClink=now+.10;play(1250,0,.19,.095,'triangle',1100);play(2230,.015,.15,.035);play(1550,.09,.22,.07);break;
      case 'shimmer':accentUntil=start+.30;chimes([1046.5,1568,2093,2637],.075,.07,.8);break;
      case 'key':accentUntil=start+.53;chimes([523.25,783.99,1046.5,1318.5,1568,2093],.09,.075,.8);break;
      case 'dock':accentUntil=start+.28;chimes([880,1174.66,1318.51,1760],.07,.08,.42);break;
      case 'complete':chimes([523.25,659.25,783.99,1046.5,1318.5],.15,.095,.85);break;
    }
  }
  return {
    enter(){playing=true;sync()},
    leave(finished=false){
      playing=false;
      if(!finished){release(effects);effects=null;nextGem=nextClink=accentUntil=0}
      sync();
    },
    effect(id){try{effect(id)}catch{ /* Keep the board playable without audio. */ }}
  };
})();
