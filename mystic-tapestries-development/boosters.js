// Test supplies belong to the phase snapshot. No connection to the wallet.
const magicKinds={
  lift:['Magic Lift','Move a visible lower-row chalice to a free dock.'],
  carpet:['Magic Carpet','Give one front chalice a temporary fifth dock until it empties or is recalled.'],
  recall:['Magic Recall','Return a stalled chalice to the back of a queue with its remaining gems.'],
  blast:['Magic Blast','Work up to three reachable gems using matching front chalices. Each keeps its last gem.']
};
const unlockAt={lift:10,recall:15,carpet:20,blast:30};
const testAll=developerTest&&trialQuery.get('boosters')==='all';
let highestLevel=0;
function magicUnlocked(kind){
  return Object.hasOwn(unlockAt,kind)&&(testAll||highestLevel>=unlockAt[kind]);
}
// Each instance has its own paint servers, including when both rows are visible.
function spellArt(kind,prefix){
  const paints={
    gold:['#fffdd1','#ffc545','#a84304','#fff58f'],
    glass:['#fff','#95fff9','#08b5df','#193683'],
    silk:['#ffbbff','#fc4ba7','#7621be','#330a80'],
    orb:['white','#7fffff','#108fea','#9620cc','#ff82cb']
  };
  const paint=name=>'url(#'+prefix+'-'+name+')';
  const gold=paint('gold'),glass=paint('glass'),silk=paint('silk');
  const defs=Object.entries(paints).map(([name,colours])=>{
    const radial=name==='orb',tag=radial?'radialGradient':'linearGradient';
    return '<'+tag+' id="'+prefix+'-'+name+'" '+(radial?'cx=".36" cy=".29" r=".72"':'x2=".85" y2=".45"')+'>'+
      colours.map((c,i)=>'<stop offset="'+i/(colours.length-1)+'" stop-color="'+c+'"/>').join('')+'</'+tag+'>';
  }).join('');
  const stars='<path fill="#fffeca" d="M9 10l2 6 5 2-5 1-2 6-2-6-5-1 5-2zm44 22 2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>';
  const objects={
    lift:`
      <path d="M52 11C82 44-5 27 9 50Q1 23 52 11" fill="#05e7ee"/>
      <g fill="${gold}" stroke="#ffed86" stroke-width="2">
        <path d="M15 13Q17 35 29 38V47L18 52Q32 58 46 52L35 47V38Q47 35 49 13Z"/>
        <ellipse cx="32" cy="13" rx="18" ry="5"/>
      </g>
      <ellipse cx="32" cy="13" rx="14" ry="3" fill="#087fa2" stroke="#52fffe" stroke-width="2"/>
      <path fill="${silk}" stroke="#fff390" d="M32 20l6 7-6 8-6-8Z"/>
      <path fill="#52ffff" d="M6 30C4 57 62 30 55 24C73 44 2 56 6 30"/> ${stars}`,
    recall:`
      <path fill="${glass}" stroke="#fff3cd" stroke-width="2" d="M16 11Q16 24 29 31Q16 38 16 53H48Q48 38 35 31Q48 24 48 11Z"/>
      <path fill="#ffb420" stroke="#fff084" stroke-width="2" d="M22 18H42L32 29ZM21 49L32 40L43 49ZM32 30V38"/>
      <path stroke="${gold}" stroke-width="8" stroke-linecap="round" d="M14 9H50M14 54H50"/>
      <path fill="#ffda46" d="M10 44C-11 20 74 40 51 15C85 38-4 24 10 44"/>
      <g fill="#fff9a7"><circle cx="9" cy="48" r="2"/><circle cx="55" cy="12" r="3"/><circle cx="13" cy="27" r="2"/></g>${stars}`,
    carpet:`
      <path stroke="${gold}" stroke-width="3" stroke-linecap="round" d="M7 25l-4 6m5 1-4 7m7 0-5 8m8-1-4 8m40-20 1 7m4-10 2 6"/>
      <path fill="${silk}" stroke="#ffda57" stroke-width="3" d="M6 24C27-2 35 27 59 9L54 34C39 52 29 25 14 48Z"/>
      <path fill="none" stroke="#52ffed" stroke-width="4" d="M12 25C27 7 39 31 53 18L50 32C39 42 28 20 16 39Z"/>
      <path fill="${gold}" d="M21 25l12-5 12 9-13 4Z"/>${stars}`,
    blast:`
      <path fill="${gold}" d="M30 3l7 14L54 6l-7 17 17 3-14 9 10 18-21-9-8 17-6-16-21 9 12-19L0 28l20-4L13 5l15 12Z"/>
      <circle cx="32" cy="31" r="19" fill="${paint('orb')}" stroke="#fffade" stroke-width="2"/>
      <path fill="#fc70fb" d="M14 29C-12 64 77 19 48 19C91 13-19 73 14 29"/>
      <path fill="white" d="M26 13l2 8 9 2-9 2-2 10-3-10-9-2 9-2Z"/>${stars}`
  };
  return '<svg viewBox="0 0 64 64" aria-hidden="true"><defs>'+defs+'</defs>'+objects[kind]+'</svg>';
}
function drawSpells(){
  for(const id of ['spellRow','magicRescue']){
    const row=$(id);
    row.replaceChildren();
    for(const kind of Object.keys(unlockAt).filter(magicUnlocked)){
      const b=document.createElement('button'),count=magicCharges[kind];
      const label=kind[0].toUpperCase()+kind.slice(1);
      b.type='button';b.dataset.spell=kind;
      b.setAttribute('aria-label','Magic '+label+', '+count+' charges');
      b.innerHTML=spellArt(kind,id+'-'+kind)+'<b>'+count+'</b>';
      b.onclick=()=>openMagic(kind);
      row.append(b);
    }
  }
}
let magicCharges;
function resetCharges(snapshot){
  let prior=snapshot;
  if(!prior)try{prior=readJourney()}catch{}
  highestLevel=Math.max(level.id||0,prior?.highestLevel||0,prior?.id||0);
  const same=prior?.id===level.id&&prior.catalogId===level.catalogId&&prior.mode===mode&&!prior.beginRestore;
  magicCharges=Object.fromEntries(Object.keys(magicKinds).map(k=>[k,same?(prior.charges?.[k]??2):2]));
  drawSpells();
}
function magicBlock(){
  if(paused||won||!remaining)return 'Start a phase to use magic.';
  if(keyFlight||landingEpoch===epoch||reserved.size||active.some(h=>h.working||h.flying))
    return 'Let moving chalices and gems settle, then try again.';
  if([...active,...queue.flat()].some(h=>h.picks))return 'Finish the rainbow chalice first.';
  if(doors.some(d=>d.type==='s')&&(queue[0].length||queue[1].length))
    return 'Magic waits until the colour-changing chalice and its linked reserve have both been chosen.';
  return '';
}
// Selection alternates every fixture. The remaining open and closed
// lanes must each fit their available turns, including the final turn.
function barrierTurnsFit(lanes,barriers){
  let even=0,odd=0,total=0;
  lanes.forEach((lane,i)=>{
    total+=lane.length;
    if(!barriers[i]||barriers[i].type==='-')return;
    if(barriers[i].closed)odd+=lane.length;
    else even+=lane.length;
  });
  return even<=Math.ceil(total/2)&&odd<=Math.floor(total/2);
}
function magicMoves(kind){
  if(!magicUnlocked(kind))return [];
  const moves=[],st=mode==='weave',board=st?done:cells,schedule=st?scheduleStitch:scheduleUnravel;
  const open=i=>!doors[i]?.closed;
  const free=Array.from({length:limit()},(_,i)=>i).find(i=>!active.some(h=>h.slot===i));
  const label=h=>spoolLabel(h)+' · '+h.n+' gems';
  if(kind==='recall'){
    // Return only to unrestricted lanes. A new gated item could change the
    // alternating parity of the remaining queue and leave a lone closed gate.
    const available=queue.map((_,i)=>i).filter(i=>!doors[i]||doors[i].type==='-').sort((a,b)=>queue[a].length-queue[b].length);
    for(const h of active){
      if(h.working||h.flying||h.picks||schedule(board,[h],[]).length)continue;
      const lane=available.find(i=>!queue[i].length||!blockedSpool(queue[i][0]));
      if(lane===undefined)continue;
      // A carpet recall alone cannot free an ordinary dock.
      if(h.slot===4&&free===undefined)continue;
      moves.push({label:'Dock '+(h.slot+1)+' → lane '+(lane+1)+' · '+label(h),h,lane});
    }
  }else if(kind==='blast'){
    const copy=board.slice(),hits=[];
    const donors=queue.flatMap((q,i)=>open(i)&&q[0]&&!blockedSpool(q[0])?[q[0]]:[]);
    for(let k=0;k<3;k++){
      const usable=donors.filter(h=>h.n>1+hits.filter(hit=>hit.h===h).length);
      const move=schedule(copy,usable,[])[0];
      if(!move)break;
      const [h,i]=move;
      copy[i]=st?true:null;
      hits.push({h,i});
    }
    if(hits.length)moves.push({label:'Blast '+hits.length+' · '+hits.map(x=>spoolLabel(x.h)).join(', '),hits});
  }else{
    const lift=kind==='lift';
    if(lift&&free===undefined||!lift&&(!keyReleased||active.some(h=>h.slot===4)))return [];
    queue.forEach((lane,i)=>{
      if(!open(i))return;
      lane.slice(0,3).forEach((h,row)=>{
        if(lift!==(row>0)||blockedSpool(h)||!schedule(board,[h],[]).length)return;
        if(lift&&!safeLastSpool(h))return;
        // Don't toggle a barrier onto the last remaining lane.
        const q=queue.map(l=>l.map(v=>({...v}))),d=doors.map(v=>({...v}));
        q[i].splice(row,1);
        advanceObstacles(d,q);
        if(!barrierTurnsFit(q,d))return;
        if(q.flat().length&&!q.some((l,j)=>l.length&&!d[j]?.closed&&!l[0].ice))return;
        moves.push({label:'Lane '+(i+1)+' · row '+(row+1)+' · '+label(h),h,lane:i,row,slot:lift?free:4});
      });
    });
  }
  return moves;
}

const magicMenu=$('magicMenu');
let magicSession=0;
// Keep the board's glass, dye and fill. The picker always shows remaining
// supply, even when the Shatter dock normally displays progress instead.
function targetChalice(host,h,column,row){
  host.style.gridColumn=column+1;
  host.style.gridRow=row;
  const prefix='picker-'+column+'-'+row+'-';
  host.innerHTML=vessel(h,false).replace(/(plain|gem)-bowl-/g,prefix+'$&');
  host.querySelector('.spool > text').textContent=h.n;
}
function magicPage(kind){
  const generation=++magicSession,token=epoch;
  const list=$('magicOptions');
  list.replaceChildren();
  if(!magicUnlocked(kind))return;
  const [name,description]=magicKinds[kind],count=magicCharges[kind];
  $('magicHeading').innerHTML=spellArt(kind,'dialog-'+kind)+name;
  $('magicInfo').textContent=description;
  const use=$('magicUse'),hint=$('magicHint');
  use.disabled=true;
  use.onclick=null;
  use.textContent=count?'Use booster':'Coin exchange coming soon';
  if(!count){
    hint.textContent='No charges left.';
    return;
  }
  const reason=magicBlock();
  if(reason){hint.textContent=reason;return}
  const moves=magicMoves(kind);
  const empty={
    lift:'You need a free dock and a reachable colour in row 2 or 3.',
    carpet:!keyReleased?'Unlock the fourth dock first.':active.some(h=>h.slot===4)?'The carpet is in use.':'No front chalice can work now.',
    recall:doors.length&&doors.every(d=>d.type!=='-')?'Recall needs a lane without a door or gate.':'No stalled chalice can safely return to an unrestricted lane.',
    blast:'No reachable gem has spare matching supply in an open front chalice.'
  };
  if(!moves.length){hint.textContent=empty[kind];return}
  const current=()=>magicMenu.open&&generation===magicSession&&token===epoch;
  const cost='Uses 1 charge · '+count+' left';
  const recall=kind==='recall';
  list.style.gridTemplateColumns='repeat('+(recall?5:queue.length)+',minmax(0,1fr))';
  list.style.gridTemplateRows=kind==='lift'?'repeat(2,var(--cup))':'auto';
  let selected=null;
  if(kind==='blast'){
    selected=moves[0];
    hint.textContent=cost;
    queue.forEach(([h],lane)=>{
      const hits=selected.hits.filter(hit=>hit.h===h);
      if(!hits.length)return;
      const donor=document.createElement('div'),gems=document.createElement('span');
      donor.setAttribute('role','img');
      donor.setAttribute('aria-label','Lane '+(lane+1)+' · '+spoolLabel(h)+' · '+h.n+' gems · '+hits.length+' planned '+(hits.length===1?'hit':'hits'));
      targetChalice(donor,h,lane,1);
      gems.className='blast-gems';
      gems.innerHTML=hits.map(({i})=>stitch(design[i],i,shapes[i],silkColors)).join('');
      donor.append(gems);
      list.append(donor);
    });
    use.disabled=false;
  }else{
    hint.textContent='Choose a target. '+cost;
    // Match keyboard order to the visual rows, including gaps.
    moves.sort((a,b)=>recall?a.h.slot-b.h.slot:a.row-b.row||a.lane-b.lane);
    for(const move of moves){
      const button=document.createElement('button');
      button.type='button';
      button.setAttribute('aria-pressed','false');
      button.setAttribute('aria-label',move.label);
      targetChalice(button,move.h,recall?move.h.slot:move.lane,kind==='lift'?move.row:1);
      button.onclick=()=>{
        if(!current())return;
        selected=move;
        for(const item of list.children)item.setAttribute('aria-pressed',String(item===button));
        use.disabled=false;
      };
      list.append(button);
    }
  }
  use.onclick=()=>{
    if(!current()||!selected||use.disabled)return;
    use.disabled=true;
    useMagic(kind,selected);
  };
}
function openMagic(kind){
  if(!magicUnlocked(kind)||magicMenu.open||paused||won)return;
  magicPage(kind);
  magicMenu.showModal();
  $('magicMenu').scrollTop=0;
}
$('magicCancel').onclick=()=>magicMenu.close();

// Recheck object identities immediately before the synchronous save. While
// reservations exist the menu is read-only, so no pending work is discarded.
function useMagic(kind,target){
  if(!magicUnlocked(kind)||!magicMenu.open)return;
  if(magicBlock()||!(magicCharges[kind]>0))return magicPage(kind);
  const move=magicMoves(kind).find(m=>m.h===target.h&&m.lane===target.lane&&m.row===target.row&&m.slot===target.slot&&
    (!m.hits||m.hits.length===target.hits.length&&m.hits.every(({h,i},k)=>h===target.hits[k].h&&i===target.hits[k].i)));
  if(!move)return magicPage(kind);
  ++magicSession;
  const old={queue,doors,active,cells,done,remaining,savedRound};
  queue=queue.map(l=>l.map(h=>({...h})));
  doors=doors.map(d=>({...d}));
  active=active.slice();
  const {lane,row,h,slot,hits}=move;
  const st=mode==='weave';
  let hand,source;
  if(hits){
    if(st)done=done.slice();else cells=cells.slice();
    for(const hit of hits){
      const donor=queue[old.queue.findIndex(l=>l[0]===hit.h)][0];
      donor.n--;donor.cap--;
      if(st)done[hit.i]=true;else cells[hit.i]=null;
      remaining--;
    }
  }else if(kind==='recall'){
    active.splice(active.indexOf(h),1);
    queue[lane].push({c:h.c,n:h.n,cap:h.n,ice:0});
  }else{
    source=$('queue').children[lane].querySelectorAll('.spool')[row];
    hand=queue[lane].splice(row,1)[0];
    selectedVessel();
    hand.slot=slot;
    active.push(hand);
  }
  magicCharges[kind]--;
  if(!checkpoint()){
    ({queue,doors,active,cells,done,remaining,savedRound}=old);
    magicCharges[kind]++;
    if(!paused)$('magicInfo').textContent='Cannot save. No charge spent. Close and try again.';
    return;
  }
  magicMenu.close();
  drawSpells();
  panel.close();
  $('status').textContent='';
  if(hits){
    for(const {i} of hits){
      const tile=$('picture').children[i];
      if(st)tile.innerHTML=stitch(design[i],i,shapes[i],silkColors);
      else tile.classList.add('gone');
      stitchEffect(i,false,silkColors[design[i]]);
    }
    updateDockKey();
    updateRemaining();
  }
  const rect=source?.getBoundingClientRect();
  render();
  if(hand&&rect&&!motionPreference.matches)flyHand(hand,rect,source.cloneNode(true));
  pump();
  checkpoint();
}
