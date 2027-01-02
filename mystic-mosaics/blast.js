// Plan against a settled board. Never consume a rainbow's promised tiles,
// or remove a queued turn required by barriers, ice or the shifting pair.
function blastBusy(){
  return reserved.size||keyFlight||landingEpoch===epoch||finishTicket===epoch||
    active.some(h=>h.working||h.flying||h.picks);
}
function untreated(i){return mode==='weave'?!done[i]:cells[i]!==null}
function blastShade(i){return gemShades?.[i]||importedShades?.[i]||silkColors[design[i]]}
// A queued rainbow owns specific tiles rather than a single colour balance.
function blastSupplyOK(){
  const balance=new Map(),claimed=new Set();
  let total=0;
  for(const i of positions)if(untreated(i)){
    total++;
    balance.set(design[i],(balance.get(design[i])||0)+1);
  }
  for(const h of active.concat(queue.flat())){
    if(!Number.isInteger(h.n)||h.n<=0||h.n>h.cap)return false;
    if(!h.picks){
      balance.set(h.c,(balance.get(h.c)||0)-h.n);
      continue;
    }
    if(h.n!==h.picks.length)return false;
    for(const i of h.picks){
      if(claimed.has(i)||!untreated(i))return false;
      claimed.add(i);
      balance.set(design[i],(balance.get(design[i])||0)-1);
    }
  }
  return total===remaining&&[...balance.values()].every(n=>n===0);
}
function blastPlan(type,center){
  if(!['area','colour'].includes(type)||!positions.includes(center)||!untreated(center)||
     blastBusy()||paused||won||!remaining||!blastSupplyOK())return [];
  const lanes=queue.flat(),held=new Set(lanes.flatMap(h=>h.picks||[]));
  const keepTurns=doors.some(d=>d.type!=='-')||lanes.some(h=>h.ice||h.picks||enchantedLock(h));
  const shift=doors.some(d=>d.type==='s');
  const donors=[...active].sort((a,b)=>a.n-b.n);
  for(const [lane,items] of queue.entries()){
    if(shift&&lane<2)continue;
    for(const h of items)if(!h.picks)donors.push(h);
  }
  const left=new Map(donors.map(h=>[h,h.n-(keepTurns&&!active.includes(h)?1:0)]));
  const x=center%columns,y=Math.floor(center/columns);
  const distance=i=>(i%columns-x)**2+(Math.floor(i/columns)-y)**2;
  const pool=positions.filter(i=>untreated(i)&&!held.has(i)&&
    (type==='colour'?blastShade(i)===blastShade(center):distance(i)<=25));
  pool.sort((a,b)=>distance(a)-distance(b)||a-b);
  const hits=[];
  for(const i of pool){
    const h=donors.find(v=>v.c===design[i]&&left.get(v)>0);
    if(!h)continue;
    left.set(h,left.get(h)-1);
    hits.push({i,h,n:h.n});
    if(hits.length===30)break;
  }
  return hits;
}

function clearBlast(){
  magicMenu.classList.remove('aiming');
  magicMenu.onclick=null;
  for(const tile of $('picture').querySelectorAll('.blast-hit,.blast-guide')){
    tile.classList.remove('blast-hit','blast-guide');
    tile.style.removeProperty('--dye');
  }
}
function blastPicker(current){
  const list=$('magicOptions'),hint=$('magicHint'),use=$('magicUse');
  const tiles=$('picture').children;
  let type,center,hits=[];
  list.style.gridTemplateColumns='1fr 1fr';
  list.style.gridTemplateRows='auto';
  for(const key of ['area','colour']){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=key==='area'?'Area Blast':'Colour Blast';
    b.setAttribute('aria-pressed','false');
    b.onclick=()=>{
      if(!current())return;
      type=key;
      for(const item of list.children)item.setAttribute('aria-pressed',String(item===b));
      $('magicInfo').textContent=key==='area'?'Tap a gem to burst up to 30 nearby gems.':'Tap a gem to hit up to 30 of its colour anywhere.';
      preview();
    };
    list.append(b);
  }
  function preview(i){
    for(const hit of hits)tiles[hit.i].classList.remove('blast-hit');
    center=i;
    hits=blastPlan(type,i);
    for(const hit of hits)tiles[hit.i].classList.add('blast-hit');
    use.disabled=!hits.length;
    hint.textContent=hits.length?hits.length+' highlighted · 1 charge · Tap again to change':
      i===undefined?'Choose a gem on the mosaic.':'No safe hits here. Try another gem.';
  }
  function ready(){
    if(!current())return;
    if(blastBusy()){
      hint.textContent='Waiting for moving gems to settle…';
      setTimeout(ready,120);
      return;
    }
    magicMenu.classList.add('aiming');
    if(mode==='weave')for(const i of positions)if(untreated(i)){
      tiles[i].classList.add('blast-guide');
      tiles[i].style.setProperty('--dye',blastShade(i));
    }
    hint.textContent='Choose Area or Colour.';
    if(type)preview();
  }
  // The transparent modal freezes rotation and shields the controls beneath.
  // Read actual tile centres so manual rotation and responsive sizing both work.
  magicMenu.onclick=e=>{
    if(!current()||e.target!==magicMenu||!type||blastBusy())return;
    let nearest,best=Infinity;
    for(const i of positions){
      if(!untreated(i))continue;
      const {x,y}=stitchPoint(i);
      const d=Math.hypot(x-e.clientX,y-e.clientY);
      if(d<best){best=d;nearest=i}
    }
    const radius=Math.max(7,tiles[nearest??positions[0]].getBoundingClientRect().width*.8);
    preview(best<=radius?nearest:undefined);
  };
  use.onclick=()=>{
    if(!current()||use.disabled||!magicUnlocked('blast'))return;
    use.disabled=true;
    if(!(magicCharges.blast>0))return magicPage('blast');
    const fresh=blastPlan(type,center);
    if(!fresh.length||fresh.length!==hits.length||fresh.some(({i,h,n},k)=>
      hits[k].i!==i||hits[k].h!==h||hits[k].n!==n)){
      preview();
      hint.textContent='The board changed. Select again.';
      return;
    }
    commitBlast(type,center,fresh);
  };
  queueMicrotask(ready);
}
function commitBlast(type,center,hits){
  ++magicSession;
  const old={queue,active,cells,done,remaining,savedRound};
  const spent=new Map();
  for(const {h} of hits)spent.set(h,(spent.get(h)||0)+1);
  function debit(items,docked){
    return items.map(h=>{
      const take=spent.get(h)||0;
      return take?{...h,n:h.n-take,cap:docked?h.cap:h.cap-take}:h;
    }).filter(h=>h.n>0);
  }
  queue=queue.map(lane=>debit(lane,false));
  active=debit(active,true);
  const st=mode==='weave';
  if(st)done=done.slice();else cells=cells.slice();
  for(const {i} of hits){
    if(st)done[i]=true;else cells[i]=null;
  }
  remaining-=hits.length;
  magicCharges.blast--;
  if(!blastSupplyOK()||!checkpoint()){
    ({queue,active,cells,done,remaining,savedRound}=old);
    magicCharges.blast++;
    if(!paused){
      clearBlast();
      $('magicOptions').replaceChildren();
      $('magicInfo').textContent='Save failed. No charge spent.';
      $('magicHint').textContent='Cancel and try again.';
    }
    return;
  }
  clearBlast();
  mosaicSound.effect('shimmer');
  magicMenu.close();
  panel.close();
  drawSpells();
  $('status').textContent='';
  const tiles=$('picture').children;
  for(const {i} of hits){
    if(st)tiles[i].innerHTML=stitch(design[i],i,shapes[i],silkColors);
    else tiles[i].classList.add('gone');
    stitchEffect(i,true,silkColors[design[i]]);
  }
  if(!motionPreference.matches){
    const origin=tiles[center].getBoundingClientRect();
    const x=origin.left+origin.width/2,y=origin.top+origin.height/2;
    const points=type==='area'?[center]:hits.map(hit=>hit.i);
    for(const i of points){
      const r=tiles[i].getBoundingClientRect(),dx=r.left+r.width/2-x,dy=r.top+r.height/2-y;
      const spark=document.createElement('div');
      spark.className='blast-spark';
      Object.assign(spark.style,{left:x+'px',top:y+'px',color:silkColors[design[i]]});
      document.body.append(spark);
      const end=type==='area'?'scale('+Math.max(5,origin.width)+')':'translate('+dx+'px,'+dy+'px)';
      spark.animate([{transform:'scale(.3)',opacity:1},{transform:end,opacity:0}],{duration:500,easing:'ease-out'}).finished.then(()=>spark.remove());
    }
  }
  updateRemaining();
  updateDockKey();
  if(!remaining){cancelKeyFlight();finishRound(st);return}
  render();
  pump();
  checkpoint();
}
