// An in-flight gem still belongs to both the board and the hand's count.
// Replay each reservation once, in the same order used by saved games.
function finishBatch(){
  const queued=queue.flat();
  if(!queued.length||queued.length+ordinaryCount()!==limit()||
     [...queued,...active].some(h=>h.picks))return [];
  const restoring=mode==='weave',source=restoring?done:cells;
  const open=(b,i)=>restoring?!b[i]:b[i]!==null;
  if(positions.filter(i=>open(source,i)).length!==remaining)return [];
  if([...queued,...active].reduce((n,h)=>n+h.n,0)!==remaining)return [];
  const owners=[...reserved].map(i=>active.findIndex(h=>h.working&&h.pending===i));
  if(owners.includes(-1)||owners.length!==active.filter(h=>h.working).length)return [];
  const copy=h=>({...h});
  const hand=h=>({c:h.c,n:h.n,working:h.working,pending:h.pending});
  // At most 4! leaves. Also bound scheduling work for malformed saves.
  let budget=64*(remaining+1);
  function search(hands,lanes,barriers,order){
    if(order.length===queued.length){
      const b=source.slice(),next=hands;
      // A full replay proves the last dock can be freed as well.
      const pending=owners.map(index=>[next[index],next[index].pending]);
      for(;;){
        if(--budget<0)return [];
        const moves=(restoring?scheduleStitch:scheduleUnravel)(b,next,pending.map(x=>x[1]));
        for(const [h,j] of moves){
          h.working=true;
          pending.push([h,j]);
        }
        if(!pending.length)break;
        const [h,j]=pending.shift();
        if(!open(b,j)||design[j]!==h.c)return [];
        b[j]=restoring?true:null;
        h.working=false;
        if(!--h.n)next.splice(next.indexOf(h),1);
      }
      return !next.length&&positions.every(i=>!open(b,i))?order:[];
    }
    for(let i=0;i<lanes.length;i++){
      const v=lanes[i][0];
      if(!v||barriers[i]?.closed||v.ice||
         (v.key!==undefined&&pigment[v.key].some(j=>open(source,j))))continue;
      const q=lanes.map(l=>l.map(copy)),d=barriers.map(copy);
      q[i].shift();
      if(d.some(x=>x.type==='s'&&x.closed)&&q[0].length&&!q[1].length)continue;
      advanceObstacles(d,q);
      const result=search(hands.map(hand).concat(hand(v)),q,d,order.concat(i));
      if(result.length)return result;
    }
    return [];
  }
  return search(active.map(hand),queue,doors,[]);
}

let finishTicket,landingEpoch;
const landingHands=new WeakSet();
function requestFinish(){
  if(finishTicket===epoch||landingEpoch===epoch||paused||won)return;
  if(ordinaryCount()+queue.reduce((n,l)=>n+l.length,0)!==limit())return;
  const token=finishTicket=epoch;
  queueMicrotask(()=>{
    if(token!==finishTicket)return;
    finishTicket=undefined;
    if(token!==epoch||paused||won||keyFlight)return;
    const order=finishBatch();
    if(!order.length)return;
    const free=Array.from({length:limit()},(_,i)=>i).filter(i=>!active.some(h=>h.slot===i));
    const rows=queue.map(()=>0);
    const flights=[];
    if(!motionPreference.matches){
      for(const lane of order){
        const row=rows[lane]++,nodes=$('queue').children[lane].querySelectorAll('.spool');
        const origin=nodes[row]||nodes[nodes.length-1];
        if(!origin)return;
        // A fourth vessel beyond the visible stack emerges at the rear.
        let clone=origin.cloneNode(true);
        if(!nodes[row]){
          const template=document.createElement('template'),v=queue[lane][row];
          template.innerHTML=spool(v,v.cap);
          clone=template.content.querySelector('.spool');
        }
        flights.push([origin.getBoundingClientRect(),clone]);
      }
    }
    landingEpoch=token;
    const batch=order.map((lane,i)=>{
      const h=queue[lane].shift();
      selectedVessel();
      h.slot=free[i];
      landingHands.add(h);
      active.push(h);
      return h;
    });
    render();
    checkpoint();
    if(token!==epoch||paused)return;
    Promise.all(flights.map((args,i)=>flyHand(batch[i],...args))).then(()=>{
      if(token!==epoch)return;
      for(const h of batch)landingHands.delete(h);
      landingEpoch=undefined;
      pump();
    });
  });
}
