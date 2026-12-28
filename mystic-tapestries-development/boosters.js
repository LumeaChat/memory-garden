// Test supplies belong to the phase snapshot. No connection to the wallet.
const magicKinds={
  lift:['↟ Magic Lift','Move a visible lower-row chalice to a free dock.'],
  carpet:['◇ Magic Carpet','Give one front chalice a temporary fifth dock until it empties or is recalled.'],
  recall:['↶ Magic Recall','Return a stalled chalice to the back of a queue with its remaining gems.'],
  blast:['✹ Magic Blast','Work up to three reachable gems using matching front chalices. Each keeps its last gem.']
};
const unlockAt={lift:10,recall:15,carpet:20,blast:30};
const testAll=developerTest&&trialQuery.get('boosters')==='all';
let highestLevel=0;
function magicUnlocked(kind){
  return Object.hasOwn(unlockAt,kind)&&(testAll||highestLevel>=unlockAt[kind]);
}
const spellArt={
  lift:'<path d="M4 12h16c0 5-3 8-8 8s-8-3-8-8Zm8 8v4m-5 0h10M9 8l5-5 5 5m-5-5v12" transform="translate(2 0)"/><path d="M23 5v6m-3-3h6"/>',
  recall:'<path d="M4 12a10 10 0 1 1 2 10M4 4v9h9" stroke-width="3"/><path d="m15 11 3 4-3 4-3-4Z" fill="#ffbc94"/>',
  carpet:'<path d="M3 10q5-6 11-2t11-1l-1 13q-5 5-11 1T2 23Z" fill="#b73a8a"/><path d="m9 14 5-2 4 4-5 2Zm-6 8-1 3m5-4-1 3m14-2-1 3m5-5-1 3"/>',
  blast:'<path d="m13 2 3 9 9 3-9 3-3 9-3-9-9-3 9-3Z" fill="#fff4ac"/><path d="M22 2v6m-3-3h6M4 21v4m-2-2h4"/>'
};
function drawSpells(){
  for(const id of ['spellRow','magicRescue']){
    const row=$(id);
    row.replaceChildren();
    for(const kind of Object.keys(unlockAt).filter(magicUnlocked)){
      const b=document.createElement('button'),count=magicCharges[kind];
      const label=kind[0].toUpperCase()+kind.slice(1);
      b.type='button';b.dataset.spell=kind;
      b.setAttribute('aria-label','Magic '+label+', '+count+' charges');
      b.disabled=!count;
      b.innerHTML='<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+spellArt[kind]+'</svg>'+label+'<b>'+count+'</b>';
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
function magicPage(kind){
  const generation=++magicSession,token=epoch;
  const list=$('magicOptions');
  list.replaceChildren();
  if(!magicUnlocked(kind))return;
  $('magicHeading').textContent=magicKinds[kind][0];
  function option(label,action,h){
    const button=document.createElement('button');
    button.type='button';
    if(h){
      const dot=document.createElement('i');dot.style.background=silkColors[h.c];button.append(dot);
    }
    button.append(label);
    button.onclick=()=>{
      if(magicMenu.open&&generation===magicSession&&token===epoch&&!button.disabled)action();
    };
    list.append(button);
  }
  const reason=magicBlock();
  if(reason){$('magicInfo').textContent=reason;return}
  const helpKey=journeyKey+':spellHelp:'+kind;
  let first=!explained.has(helpKey);
  try{
    first=first&&!localStorage.getItem(helpKey);
    localStorage.setItem(helpKey,'1');
  }catch{}
  explained.add(helpKey);
  const moves=magicMoves(kind);
  const empty={
    lift:'You need a free dock and a reachable colour in row 2 or 3.',
    carpet:!keyReleased?'Unlock the fourth dock first.':active.some(h=>h.slot===4)?'The carpet is in use.':'No front chalice can work now.',
    recall:doors.length&&doors.every(d=>d.type!=='-')?'Recall needs a lane without a door or gate.':'No stalled chalice can safely return to an unrestricted lane.',
    blast:'No reachable gem has spare matching supply in an open front chalice.'
  };
  $('magicInfo').textContent=magicKinds[kind][1]+(first?' Choose a target to spend one test charge. Cancel is free. ':' ')+(moves.length?'':' '+empty[kind]+' ')+
    'Closed lanes, ice and ribbons stay locked. Moves must leave enough open turns.';
  for(const move of moves)option(move.label,()=>useMagic(kind,move),move.h);
}
function openMagic(kind){
  if(!magicUnlocked(kind)||!magicCharges[kind]||magicMenu.open||paused||won)return;
  magicPage(kind);
  magicMenu.showModal();
}
$('magicCancel').onclick=()=>magicMenu.close();

// Recheck object identities immediately before the synchronous save. While
// reservations exist the menu is read-only, so no pending work is discarded.
function useMagic(kind,target){
  if(!magicUnlocked(kind)||!magicMenu.open||magicBlock()||!magicCharges[kind])return;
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
