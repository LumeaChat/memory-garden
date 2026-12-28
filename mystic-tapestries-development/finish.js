// Plan at most four selections on copies. A settled state has no flights
// in progress. Never speculate about booster effects or use their charges.
function finishLane(){
  const queued=queue.flat();
  if(!queued.length||queued.length+active.length>limit()||reserved.size||
     active.some(h=>h.working)||[...queued,...active].some(h=>h.picks))return -1;
  const restoring=mode==='weave',source=restoring?done:cells;
  const open=(b,i)=>restoring?!b[i]:b[i]!==null;
  if(positions.filter(i=>open(source,i)).length!==remaining)return -1;
  if([...queued,...active].reduce((n,h)=>n+h.n,0)!==remaining)return -1;
  const copy=h=>({...h});
  const hand=h=>({c:h.c,n:h.n});
  // At most 4! leaves. Also bound scheduling work for malformed saves.
  let budget=64*(remaining+1);
  function search(board,hands,lanes,barriers,first){
    if(!lanes.some(l=>l.length))
      return !hands.length&&positions.every(i=>!open(board,i))?first:-1;
    for(let i=0;i<lanes.length;i++){
      const v=lanes[i][0];
      if(!v||barriers[i]?.closed||v.ice||
         (v.key!==undefined&&pigment[v.key].some(j=>open(board,j))))continue;
      const next=hands.map(hand).concat(hand(v));
      const locked=!keyReleased&&keyRegion.some(j=>open(board,j));
      const slots=locked?3:4;
      if(next.length>slots)continue;
      if(restoring&&level.id<=5&&next.length===slots&&!freesDock(board,next))continue;
      const b=board.slice(),q=lanes.map(l=>l.map(copy)),d=barriers.map(copy);
      q[i].shift();
      advanceObstacles(d,q);
      const pending=[];
      for(;;){
        if(--budget<0)return -1;
        const moves=(restoring?scheduleStitch:scheduleUnravel)(b,next,pending.map(x=>x[1]));
        for(const [h,j] of moves){
          h.working=true;
          pending.push([h,j]);
        }
        if(!pending.length)break;
        const [h,j]=pending.shift();
        if(!open(b,j)||design[j]!==h.c)return -1;
        b[j]=restoring?true:null;
        h.working=false;
        if(!--h.n)next.splice(next.indexOf(h),1);
      }
      const result=search(b,next,q,d,first<0?i:first);
      if(result>=0)return result;
    }
    return -1;
  }
  return search(source,active.map(hand),queue,doors,-1);
}

// Revalidate after each actual selection and its normal animations. A queued
// callback from a previous round must never touch a restarted or resumed board.
let finishTicket;
function requestFinish(){
  if(finishTicket===epoch||paused||won||reserved.size)return;
  const token=finishTicket=epoch;
  queueMicrotask(()=>{
    if(token!==finishTicket)return;
    finishTicket=undefined;
    if(token!==epoch||paused||won||reserved.size)return;
    const lane=finishLane();
    if(lane>=0)choose(lane);
  });
}
