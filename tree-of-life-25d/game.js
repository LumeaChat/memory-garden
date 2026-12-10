const $ = id => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const icons = ['🌳','🪷','🌻','🫒','🌱','💮','🍏','🌿','🌹','🦋'];
let level=1,deck=[],found=[],moves=0,peeks=0,opened=[],busy=false,preview=false,epoch=0,sound=false,ac;
document.body.dataset.sanctuary = 'life';
let playMode="classic",initialPreview=false,clockLeft=0,clockTotal=0,clockExpired=false,clockLast=0;try{let m=localStorage.getItem("tree-of-life-25d-mode");if(["classic","memory","timed"].includes(m))playMode=m}catch(e){}$("play-mode").value=playMode;$("play-mode").onchange=()=>{let next=$("play-mode").value;if(next===playMode)return;if(found.length<deck.length&&moves>0&&!confirm("Restart this level in the new mode?")){$("play-mode").value=playMode;return}playMode=next;try{localStorage.setItem("tree-of-life-25d-mode",playMode)}catch(e){}start(found.length===deck.length?level+1:level)};
function save(){try{localStorage.setItem('tree-of-life-25d-v1',JSON.stringify({level,deck,found,moves,peeks,sound,clockLeft,clockTotal,clockExpired}))}catch(e){}}
function restore(){try{let s=JSON.parse(localStorage.getItem('tree-of-life-25d-v1'));if(!s||!Number.isInteger(s.level)||s.level<1||!Array.isArray(s.deck)||!Array.isArray(s.found)||s.deck.length!==2*Math.min(10,6+Math.floor((s.level-1)/2)))return false;({level,deck,found,moves,peeks,sound}=s);clockTotal=Number.isFinite(s.clockTotal)&&s.clockTotal>0?s.clockTotal:deck.length/2*10000;clockLeft=Number.isFinite(s.clockLeft)&&s.clockTotal>0?Math.max(0,Math.min(clockTotal,s.clockLeft)):clockTotal;clockExpired=playMode==="timed"&&found.length<deck.length&&(s.clockExpired===true||clockLeft===0);return true}catch(e){return false}}
function start(l){initialPreview=false;closeCompletedGarden();epoch++;level=l;let n=Math.min(10,6+Math.floor((l-1)/2));deck=Array.from({length:2*n},(_,i)=>i%n);for(let i=deck.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]]}found=[];moves=0;peeks=0;opened=[];busy=false;preview=false;clockTotal=n*10000;clockLeft=clockTotal;clockExpired=false;clockLast=performance.now();$('msg').textContent='Find two matching treasures.';build();save();if(playMode==='memory'&&!document.body.classList.contains('menu-open'))memorise()}
function memorise(){if(initialPreview||moves!==0||found.length)return;initialPreview=true;preview=true;busy=true;let e=epoch,seconds=Math.ceil(deck.length/2)+1;render();function tick(){if(e!==epoch)return;if(document.hidden||document.body.classList.contains('menu-open')){setTimeout(tick,250);return}if(seconds<=0){initialPreview=false;preview=false;busy=false;render();$('msg').textContent='Now find the matching pairs!';return}$('msg').textContent='Memorise the tiles · '+seconds+' seconds';seconds--;setTimeout(tick,1000)}tick()}
const tileNames = ['Tree','Lotus','Sunflower','Olive branch','Seedling','Water lily','Golden apple','Fern','Rose','Dragonfly'];
const tileArt = new Image();
tileArt.onload = () => document.body.classList.add('tile-art-ready');
tileArt.src = 'https://gcdn.picsart.com/pipeline-output/e0438b55-7a4a-44fc-8c98-e48972127730.png';
function build(){$('board').replaceChildren();deck.forEach((v,i)=>{let b=document.createElement('button');b.className='tile';b.innerHTML='<span class="inner"><span class="face back" aria-hidden="true">✿</span><span class="face front" aria-hidden="true"><span class="tile-icon" style="--sx:'+(v%5*25)+'%;--sy:'+(Math.floor(v/5)*100)+'%">'+icons[v]+'</span></span></span>';b.onclick=()=>choose(i);$('board').append(b)});render()}
function drawClock(){$("clock-panel").hidden=playMode!=="timed";$("retry-clock").hidden=playMode!=="timed"||!clockExpired;let sec=Math.ceil(clockLeft/1000);$("clock-value").textContent=Math.floor(sec/60)+":"+String(sec%60).padStart(2,"0");$("clock-fill").style.width=(clockTotal?100*clockLeft/clockTotal:100)+"%";$("clock-panel").classList.toggle("urgent",sec<=10)}
function clockTick(){let now=performance.now(),dt=clockLast?now-clockLast:0;clockLast=now;if(playMode!=="timed"||clockExpired||found.length===deck.length||document.hidden||document.body.classList.contains("menu-open"))return;let before=Math.ceil(clockLeft/1000);clockLeft=Math.max(0,clockLeft-dt);drawClock();if(clockLeft<=0){clockExpired=true;epoch++;opened=[];busy=false;preview=false;$("msg").textContent="Time is up! Your garden is waiting for another try.";render();save()}else if(Math.ceil(clockLeft/1000)!==before)save()}

const islandArtImage = $('island-image');
const islandLayers = Array.from($('island-picture').querySelectorAll('.island-layer'));
function readyIslandArt() {
  $('world').classList.toggle('art-ready', islandArtImage.naturalWidth > 0);
  $('scene-note').hidden = !islandArtImage.complete || islandArtImage.naturalWidth > 0;
}
islandArtImage.addEventListener('load', readyIslandArt);
islandArtImage.addEventListener('error', readyIslandArt);
readyIslandArt();
function syncIslandArt() {
  const progress = deck.length ? found.length / deck.length : 0;
  const count = Math.floor(progress * islandLayers.length + 1e-8);
  islandLayers.forEach((layer, i) => layer.classList.toggle('revealed', i < count));
  $('world').classList.toggle('art-finished', progress === 1);
  $('world').querySelector('.sanctuary-label').textContent = progress === 1
    ? 'Your sanctuary shines' : progress === 0 ? 'Your sanctuary awaits' : 'The mist lifts · ' + found.length / 2 + ' of ' + deck.length / 2 + ' pairs';
}

function render(){syncIslandArt();drawClock();Array.from($('board').children).filter(x=>x.classList.contains('tile')).forEach((b,i)=>{let f=found.includes(i),v=preview||opened.includes(i)||f;b.classList.toggle('open',v);b.classList.toggle('found',f);b.disabled=busy||clockExpired||f||opened.includes(i);b.setAttribute('aria-label',v?tileNames[deck[i]]:'Hidden card '+(i+1))});$('level').textContent=level;$('pairs').textContent=found.length/2+'/'+deck.length/2;$('moves').textContent=moves;$('peek').hidden=playMode!=='classic';$('peek').disabled=busy||opened.length>0||peeks>=2||found.length===deck.length;$('peek').textContent='Peek ('+(2-peeks)+')';$('next').hidden=$('explore').hidden=found.length!==deck.length;$('sound').textContent=sound?'Sound on':'Sound off'}
function gardenNote(freq,offset,duration,volume,type="sine",endFreq=freq){let t=ac.currentTime+offset,o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(endFreq,t+duration);g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(volume,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+duration);o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+duration+.02)}
function tone(kind="match"){if(!sound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{});if(kind==="flip"){gardenNote(410,0,.075,.035,"triangle",160);gardenNote(950,.005,.035,.012,"sine",460);return}let notes=kind==="complete"?[523.25,659.25,783.99,1046.5,1318.5]:[880,1174.66,1318.51,1760];notes.forEach((f,i)=>{let delay=i*(kind==="complete"?.065:.18);gardenNote(f,delay,kind==="complete"?.45+i*.06:.68+i*.06,.035);gardenNote(f*2,delay,kind==="complete"?.22:.32,.009)})}catch(e){}}

function burst(i) {
  if (reducedMotion.matches) return;
  const tile = $('board').children[i];
  const colors = ['#ffe7a0','#f5a6b7','#fff5ce'];
  for (let j = 0; j < 10; j++) {
    const spark = document.createElement('i');
    spark.className = j % 2 ? 'spark petal' : 'spark';
    const angle = j * Math.PI / 5;
    const distance = 35 + j % 4 * 10;
    spark.style.cssText = 'left:'+(tile.offsetLeft+tile.offsetWidth/2)+'px;top:'+(tile.offsetTop+tile.offsetHeight/2)+'px;--particle:'+colors[j%3]+';--x:'+Math.cos(angle)*distance+'px;--y:'+Math.sin(angle)*distance+'px';
    $('board').append(spark);
    setTimeout(() => spark.remove(), 800);
  }
}
function choose(i){if(clockExpired||busy||found.includes(i)||opened.includes(i))return;tone("flip");opened.push(i);if(opened.length===1){$('msg').textContent='Can you remember its partner?';render();return}moves++;busy=true;render();let [a,b]=opened,match=deck[a]===deck[b],e=epoch;setTimeout(()=>{if(e!==epoch)return;if(match){found.push(a,b);tone(found.length===deck.length?'complete':'match');$('msg').textContent='A beautiful match! Your garden grows.'}else $('msg').textContent='Try another pair. There is no rush.';opened=[];busy=false;render();save();if(match){burst(a);burst(b)}if(found.length===deck.length){$('msg').textContent='Your garden is blooming! '+moves+' moves.';setTimeout(()=>{if(e===epoch&&found.length===deck.length&&!document.body.classList.contains('menu-open')){showCompletedGarden();}},650)}},match?530:1300)}
$('peek').onclick=()=>{if(playMode!=='classic'||busy||opened.length||peeks>=2)return;peeks++;preview=true;busy=true;let e=epoch;render();save();$('msg').textContent='Look closely…';setTimeout(()=>{if(e!==epoch)return;preview=false;busy=false;render();$('msg').textContent='Ready when you are.'},3500)};$('retry-clock').onclick=()=>start(level);$('restart').onclick=()=>{if(moves===0||confirm('Start this garden again?'))start(level)};$('next').onclick=()=>start(level+1);$('celebrate-next').onclick=()=>start(level+1);$('celebrate-close').onclick=()=>{closeCompletedGarden();$('explore').focus()};$('explore').onclick=showCompletedGarden;$('celebrate-menu').onclick=()=>{openMenu();$('resume-game').focus()};$('sound').onclick=()=>{sound=!sound;save();render();if(sound)tone()};if(restore()){build();$('msg').textContent=clockExpired?'Time is up! Try this garden again.':found.length===deck.length?'Your garden is blooming!':'Welcome back to your garden.';}else start(1);
function menuNote(){$('mode-note').textContent=$('menu-mode').value==='timed'?'Find every pair before time runs out. Ten seconds per pair, no peeks.':$('menu-mode').value==='memory'?'Memorise every tile before they flip. No extra peeks.':'Turn over two tiles at a time and find matching treasures.';}
function openMenu() {
  clockLast = performance.now();
  save();
  closeCompletedGarden();
  document.body.classList.add('menu-open');
  $('welcome').hidden = false;
  $('game-main').inert = true;
  $('menu-mode').value = playMode;
  menuNote();
  $('resume-game').hidden = false;
  $('save-note').hidden = false;
  $('save-note').textContent = 'Saved garden ' + level + ' · ' + found.length / 2 + ' of ' + deck.length / 2 + ' pairs';
  $('resume-game').textContent = found.length === deck.length ? 'Continue to next garden' : 'Continue playing';
}
function closeCompletedGarden() {
  document.body.classList.remove('complete');
  document.dispatchEvent(new Event('tree-completion-change'));
  for (const element of $('game-main').children) {
    if (element.id !== 'world') element.inert = false;
  }
}
function showCompletedGarden() {
  $('celebrate-score').textContent = 'Garden ' + level + ' complete · ' + moves + ' moves' +
    (playMode === 'timed' ? ' · ' + Math.ceil(clockLeft / 1000) + ' seconds remaining' : '');
  for (const element of $('game-main').children) {
    if (element.id !== 'world') element.inert = true;
  }
  document.body.classList.add('complete');
  document.dispatchEvent(new Event('tree-completion-change'));
  $('celebrate-next').focus({preventScroll:true});
}
function enterGame(){clockLast=performance.now();$('welcome').hidden=true;document.body.classList.remove('menu-open');$('game-main').inert=false;}
let sanctuaryPreviewStep=0,sanctuaryPreviewSound=true;
const sanctuaryPreviewNames=["Stone paths","Pools and waterfalls","Meditation pavilion","Tree of Life","Trees and shrubs","Flowers","Rabbits and deer","Birds","Butterflies","Magical lights"];
function drawSanctuaryPreview(){const panel=$("sanctuary-preview"),layers=panel.querySelectorAll(".island-layer");layers.forEach((layer,i)=>layer.classList.toggle("revealed",i<sanctuaryPreviewStep));$("preview-status").textContent=sanctuaryPreviewStep+" / 10 · "+(sanctuaryPreviewStep?sanctuaryPreviewNames[sanctuaryPreviewStep-1]:"Bare island");$("preview-reveal").disabled=sanctuaryPreviewStep>=10;$("preview-audio").textContent=sanctuaryPreviewSound?"Sound on":"Sound off"}
function previewChime(){if(!sanctuaryPreviewSound)return;try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();ac.resume().catch(()=>{});let notes=sanctuaryPreviewStep===10?[523.25,659.25,783.99,1046.5,1318.5]:[880,1174.66,1318.51,1760];notes.forEach((f,i)=>{let d=i*(sanctuaryPreviewStep===10?.065:.18);gardenNote(f,d,.68+i*.06,.035);gardenNote(f*2,d,.32,.009)})}catch(e){}}
$('preview-sanctuary').onclick = () => {
  const clone = $('island-picture').cloneNode(true);
  clone.removeAttribute('id');
  clone.classList.add('preview-island-picture');
  clone.querySelectorAll('[id]').forEach(element => element.removeAttribute('id'));
  $('preview-scene').replaceChildren(clone);
  sanctuaryPreviewStep = 0;
  $('welcome').inert = true;
  $('sanctuary-preview').hidden = false;
  drawSanctuaryPreview();
  $('preview-reveal').focus();
};
$("preview-reveal").onclick=()=>{if(sanctuaryPreviewStep<10){sanctuaryPreviewStep++;drawSanctuaryPreview();previewChime()}};
$("preview-reset").onclick=()=>{sanctuaryPreviewStep=0;$("sanctuary-preview").classList.remove("preview-expanded");drawSanctuaryPreview()};
$("preview-full").onclick=()=>{sanctuaryPreviewStep=10;$("sanctuary-preview").classList.add("preview-expanded");drawSanctuaryPreview();previewChime()};
$("preview-audio").onclick=()=>{sanctuaryPreviewSound=!sanctuaryPreviewSound;drawSanctuaryPreview()};
$("preview-back").onclick=()=>{$("sanctuary-preview").hidden=true;$("sanctuary-preview").classList.remove("preview-expanded");$("preview-scene").replaceChildren();$("welcome").inert=false;$("preview-sanctuary").focus()};

$('menu-mode').onchange = menuNote;
$('home-menu').onclick = () => { openMenu(); $('resume-game').focus(); };
$('resume-game').onclick = () => {
  enterGame();
  if (found.length === deck.length) start(level + 1);
  else if (clockExpired) start(level);
  else if (playMode === 'memory' && moves === 0 && found.length === 0 && !initialPreview) memorise();
  $('home-menu').focus();
};
$('start-game').onclick = () => {
  if (found.length < deck.length && (moves > 0 || found.length > 0) &&
      !confirm('Start this level again? Your current matches will be cleared.')) return;
  playMode = $('menu-mode').value;
  $('play-mode').value = playMode;
  try { localStorage.setItem('tree-of-life-25d-mode', playMode); } catch {}
  enterGame();
  start(found.length === deck.length ? level + 1 : level);
  $('home-menu').focus();
};
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (!$('sanctuary-preview').hidden) $('preview-back').click();
  else if (document.body.classList.contains('complete')) $('celebrate-close').click();
});
openMenu();
setInterval(clockTick,150);
document.addEventListener('visibilitychange',()=>{clockLast=performance.now();save()});
