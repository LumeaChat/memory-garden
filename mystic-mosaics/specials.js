const specialLevels = {16:'Rainbow',26:'Frozen',36:'Enchanted'};
const explained = new Set();

function explainSpool(kind,description){
  // The required enchantment colour differs between the two modes.
  if(explained.has(description)) return;
  explained.add(description);
  $('specialTitle').textContent=kind+' vessel';
  $('specialHelp').textContent=description;
  $('specialNotice').showModal();
}

// Reserve the opening three moves as one exclusive hand. Plan from the
// resulting board, so no regular spool contains any of those threads.
function rainbowPlan(stitching,random=Math.random,plan=null){
  const board=stitching?design.map(()=>false):design.slice();
  const picks=[];
  while(picks.length<3){
    const exposure=stitching?null:exteriorExposure(board);
    const eligible=stitching?[...stitchFrontier(board)]:positions.filter(i=>canPull(board,i,exposure));
    if(!eligible.length) throw Error('No eligible rainbow stitch');
    const index=eligible[Math.floor(random()*eligible.length)];
    picks.push(index);
    board[index]=stitching?true:null;
  }
  // Debit each actual pick from the largest vessel of that colour.
  if(plan)for(const i of picks){
    const m=plan.filter(m=>m.c===design[i]).sort((a,b)=>b.cap-a.cap)[0];
    m.n--;m.cap--;
  }
  const rest=plan||makePlan(stitching,board);
  return [{kind:'Rainbow',picks,c:design[picks[0]],n:3,cap:3},...rest];
}

function freeze(m,selections){
  Object.assign(m,{kind:'Frozen',sealId:'ice-'+selections,ice:selections});
}
function specialPlan(plan,stitching){
  const kind=specialLevels[level.id];
  if(kind==='Rainbow'){
    explainSpool(kind,'Choose the rainbow first. It works three random reachable cubes of any colour, then the other vessels unlock.');
    return rainbowPlan(stitching);
  }
  if(kind==='Frozen'){
    Object.assign(plan[2],{kind,ice:2});
    explainSpool(kind,'Place two other vessels in the docks to melt the ice. The snowflake counts down as you play.');
  }
  if(kind==='Enchanted'){
    // Choose a colour whose entire supply precedes the ribbon in planner order.
    const key=stitching?'7':'3';
    const last=plan.findLastIndex(m=>m.c===key);
    Object.assign(plan[last+1],{kind,key});
    explainSpool(kind,'The gold ribbon unlocks when you finish every '+names[key]+' cube. Its gem shows the required colour.');
  }
  return plan;
}

function enchantedLock(m){
  return m.key!==undefined && pigment[m.key].some(i=>mode==='weave'?!done[i]:cells[i]!==null);
}
function blockedSpool(m){
  if(m.ice || enchantedLock(m)) return true;
  return !m.picks && Boolean(queue[0][0]?.picks || active.some(h=>h.picks));
}
function spoolLabel(m){
  if(m.picks) return 'Rainbow';
  return names[m.c];
}
function queueLabel(m){
  if(m.ice) return 'Frozen vessel. Place '+m.ice+' more '+(m.ice===1?'vessel':'vessels')+' to thaw.';
  if(enchantedLock(m)) return 'Enchanted vessel. Finish '+names[m.key]+' gems to unlock.';
  return spoolLabel(m)+' vessel, capacity '+m.cap;
}

// SVG paint servers need a document URL because the game uses a shared <base>.
function paint(id){return 'url('+location.href.split('#')[0]+'#'+id+')'}
function spoolDecoration(m){
  if(m.picks) return `
    <rect x="17" y="9" width="42" height="41" rx="6" fill="${paint('spectrum')}"/>
    <rect x="17" y="9" width="42" height="41" rx="6" fill="${paint('silk')}"/>
    <path d="M19 16h38m-38 5h38m-38 5h38m-38 6h38m-38 5h38m-38 5h38" stroke="#fff" opacity=".23"/>
    <path d="M12 8H64 M12 51H64" stroke="${paint('metal')}" stroke-width="9" stroke-linecap="round"/>
    <path fill="#fffada" d="M12 12l2 7 6 2-6 2-2 7-2-7-6-2 6-2z M64 29l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>`;
  if(m.ice) return `<g class="seal frost">
    <rect x="10" y="6" width="56" height="46" rx="8" fill="#70bfea" stroke="#dcfbff" stroke-width="2"/>
    <path fill="#addefb" d="M11 12L27 25 11 45ZM26 51L40 25 56 50ZM48 10L64 17 61 42Z"/>
    <path fill="#508cc7" d="M11 44L28 25 25 51ZM63 16L64 44 53 34Z"/>
    <path fill="${paint('glacier')}" stroke="#efffff" d="M6 10L12 5 19 6 26 2 37 6 44 3 55 6 64 4 70 11 63 17 60 34 56 15 50 21 47 13 40 17 32 14 29 22 24 16 19 36 15 15 11 24Z"/>
    <path fill="${paint('glacier')}" stroke="white" d="M9 49L16 43 23 46 27 42 36 47 44 45 52 46 59 39 68 48 65 52 56 51 53 57 51 51 33 53 28 51 24 57 22 52 12 53Z"/>
    <g fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round">
      <path d="M36 17V41M32 20L36 24 40 20M32 38L36 34 40 38"/>
      <path d="M26 23L46 35M27 28L32 27 31 22M45 30L40 31 41 36M26 35L46 23M27 30L32 31 31 36M45 28L40 27 41 22"/>
    </g>
    <circle cx="62" cy="14" r="12" fill="#123d69" stroke="white" stroke-width="2"/>
    <text x="62" y="21" text-anchor="middle" fill="white" font-weight="bold" font-size="20">${m.ice}</text></g>`;
  if(enchantedLock(m)) return `<g class="seal ribbon">
    <rect x="10" y="6" width="56" height="46" rx="7" fill="#81400a"/>
    <path d="M13 8Q28 0 64 9L65 26Q36 17 11 24Z" fill="${paint('metal')}" stroke="#fff4b4"/>
    <path d="M10 19Q28 11 66 22L65 40Q26 26 10 36Z" fill="${paint('metal')}" stroke="#9e5109" stroke-width="2"/>
    <path d="M10 34Q31 22 66 36L64 51Q36 39 11 50Z" fill="${paint('metal')}" stroke="#864206" stroke-width="2"/>
    <path d="M11 48Q26 39 64 49L63 54H14Z" fill="${paint('metal')}" stroke="#ffe185"/>
    <path d="M12 20Q30 13 62 23M12 35Q30 25 61 36M13 48Q31 41 54 48" stroke="#fff7c0" stroke-width="2" fill="none"/>
    <path d="M63 12l13 17-13 17-13-17z" fill="#542148"/>
    <path d="M63 16l10 13-10 13-10-13z" fill="${silkColors[m.key]}" stroke="#fff3aa" stroke-width="2"/>
    <path d="M62 20l-5 8 6-3Z" fill="#fff9"/></g>`;
  return '';
}

// Animate a detached copy so a queue refresh cannot block or restart an unlock.
function releaseSeal(seal,spool){
  if(!seal||!spool||motionPreference.matches) return;
  const box=spool.getBoundingClientRect();
  const overlay=spool.cloneNode(false);
  overlay.classList.add('release-seal');
  overlay.append(seal);
  Object.assign(overlay.style,{position:'fixed',pointerEvents:'none',zIndex:50,
    top:box.top+'px',left:box.left+'px',width:box.width+'px',height:box.height+'px',margin:0});
  document.body.append(overlay);
  const thaw=seal.classList.contains('frost');
  if(thaw){
    // A brief crystalline shatter reveals the thread beneath.
    overlay.style.overflow='visible';
    const ns='http://www.w3.org/2000/svg';
    seal.animate([{opacity:1},{opacity:1,filter:'brightness(1.45)',offset:.18},{opacity:0,offset:.55},{opacity:0}],{duration:760,fill:'forwards'});
    for(let i=0;i<14;i++){
      const a=i*Math.PI*2/14, x=38+Math.cos(a)*19,y=29+Math.sin(a)*16;
      const shard=document.createElementNS(ns,'path');
      const r=3+i%3;
      shard.setAttribute('d',`M${x} ${y-r*1.6}L${x+r} ${y}L${x} ${y+r*1.4}L${x-r*.65} ${y}Z`);
      shard.setAttribute('fill',i%3===0?'#ffffff':i%3===1?'#b9edff':'#76bce8');
      shard.setAttribute('stroke','#efffff');
      shard.setAttribute('stroke-width','.65');
      overlay.append(shard);
      shard.animate([{opacity:0,transform:'translate(0,0)'},{opacity:1,offset:.19},{opacity:.9,transform:`translate(${Math.cos(a)*9}px,${Math.sin(a)*7}px)`,offset:.45},{opacity:0,transform:`translate(${Math.cos(a)*19}px,${Math.sin(a)*13+7}px)`}],{duration:760,easing:'ease-out',fill:'forwards'});
    }
    overlay.animate([{opacity:1},{opacity:1}],{duration:760}).finished.then(()=>overlay.remove(),()=>overlay.remove());
    return;
  }
  // Unwind a continuous golden ribbon, then let its loose tail float away.
  overlay.style.overflow='visible';
  const ns='http://www.w3.org/2000/svg';
  const tail=document.createElementNS(ns,'g');
  const curve='M 38 43 C 68 45 80 20 57 17 S 5 31 16 6 S 72 -13 91 -29';
  for(const [stroke,width] of [[paint('metal'),9],['#fff2b0',1.5]]){
    const p=document.createElementNS(ns,'path');
    p.setAttribute('d',curve);
    p.setAttribute('fill','none');
    p.setAttribute('stroke',stroke);
    p.setAttribute('stroke-width',width);
    p.setAttribute('stroke-linecap','round');
    tail.append(p);
    overlay.append(tail);
    const length=p.getTotalLength();
    p.style.strokeDasharray=String(length);
    p.animate([{strokeDashoffset:length},{strokeDashoffset:0,offset:.55},{strokeDashoffset:0}],{duration:1100,fill:'forwards',easing:'ease-in-out'});
  }
  seal.animate([{opacity:1,clipPath:'inset(0 0 0 0)'},{opacity:1,clipPath:'inset(0 0 75% 0)',offset:.52},{opacity:0,clipPath:'inset(0 0 100% 0)',offset:.68},{opacity:0}],{duration:1100,fill:'forwards'});
  tail.animate([{opacity:1,transform:'translate(0,0)'},{opacity:1,transform:'translate(0,0)',offset:.55},{opacity:0,transform:'translate(25px,-30px) rotate(12deg)'}],{duration:1100,easing:'ease-in-out',fill:'forwards'}).finished.then(()=>overlay.remove(),()=>overlay.remove());
}
