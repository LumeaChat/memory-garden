const specialLevels = {16:'Rainbow',26:'Frozen',36:'Enchanted'};
const explained = new Set();

function explainSpool(kind,description){
  // The required enchantment colour differs between the two modes.
  if(explained.has(description)) return;
  explained.add(description);
  $('specialTitle').textContent=kind+' spool';
  $('specialHelp').textContent=description;
  $('specialNotice').showModal();
}

// Reserve the opening three moves as one exclusive hand. Plan from the
// resulting board, so no regular spool contains any of those threads.
function rainbowPlan(stitching,random=Math.random){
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
  const rest=makePlan(stitching,board,picks.length);
  return [{kind:'Rainbow',picks,c:design[picks[0]],n:3,cap:3},...rest];
}

function specialPlan(plan,stitching){
  const kind=specialLevels[level.id];
  if(kind==='Rainbow'){
    explainSpool(kind,'Choose the rainbow first. It works three random reachable stitches of any colour, then the other spools unlock.');
    return rainbowPlan(stitching);
  }
  if(kind==='Frozen'){
    Object.assign(plan[2],{kind,ice:2});
    explainSpool(kind,'Place two other spools in the docks to melt the ice. The snowflake counts down as you play.');
  }
  if(kind==='Enchanted'){
    // Choose a colour whose entire supply precedes the ribbon in planner order.
    const key=stitching?'7':'3';
    const last=plan.findLastIndex(m=>m.c===key);
    Object.assign(plan[last+1],{kind,key});
    explainSpool(kind,'The gold ribbon unlocks when you finish every '+names[key]+' stitch. Its gem shows the required colour.');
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
  const lock=m.ice?'Frozen, '+m.ice+' more spools to thaw, ':
    enchantedLock(m)?'Enchanted, finish '+names[m.key]+' first, ':'';
  return lock+names[m.c];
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
    <rect x="15" y="9" width="46" height="40" rx="6" fill="#84ddff" fill-opacity=".29" stroke="#baf4ff" stroke-width="2"/>
    <path fill="${paint('glacier')}" stroke="#efffff" d="M7 10L12 5 19 6 26 2 37 6 44 3 55 6 64 4 70 11 63 17 60 34 56 15 50 21 47 13 40 17 32 14 29 22 24 16 19 36 15 15 11 24Z"/>
    <path fill="${paint('glacier')}" stroke="white" d="M9 49L16 43 23 46 27 42 36 47 44 45 52 46 59 39 68 48 65 52 56 51 53 57 51 51 33 53 28 51 24 57 22 52 12 53Z"/>
    <path stroke="white" stroke-width="1.7" d="M18 7l1 20M39 7l-6 5M52 6l-4 5M11 49l10-1"/>
    <circle cx="65" cy="14" r="10" fill="#164971" stroke="white"/><text x="65" y="20" text-anchor="middle" fill="white" font-size="16">${m.ice}</text></g>`;
  if(enchantedLock(m)) return `<g class="seal ribbon">
    <path d="M17 14Q6 21 17 25M59 33Q72 37 58 45M58 14Q71 18 58 26M17 35Q6 40 17 45" stroke="#86500b" stroke-width="8" fill="none"/>
    <path d="M14 15C24 7 52 23 63 16L61 25C47 31 26 15 13 23ZM13 34C25 25 48 46 63 34L62 43C45 54 28 33 14 44Z" fill="${paint('metal')}" stroke="#fff2a1" stroke-width="1.2"/>
    <path d="M15 17Q23 13 32 17M45 42Q55 45 61 39" stroke="white" stroke-width="1.6" fill="none"/>
    <path d="M63 16l10 13-10 13-10-13z" fill="${colors[m.key]}" stroke="#fff3aa" stroke-width="2"/>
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
  if(!thaw){
    // Peel the lower and upper turns from opposite edges before the tail lifts.
    seal.animate([
      {clipPath:'polygon(0 0,100% 0,100% 100%,0 100%)'},
      {clipPath:'polygon(0 0,100% 0,100% 28%,0 68%)',offset:.48},
      {clipPath:'polygon(0 0,100% 0,100% 0,0 0)'}
    ],{duration:560,easing:'ease-in',fill:'forwards'});
  }
  const frames=thaw?[
    {opacity:1},{filter:'brightness(1.6)',offset:.28},
    {transform:'translateY(12px) scaleY(.55)',opacity:0}
  ]:[
    {transform:'rotate(0)',opacity:1},{transform:'rotate(-28deg) scale(1.14)',offset:.36},
    {transform:'translate(70%,-34%) rotate(-132deg) scale(.3,1.3)',opacity:0}
  ];
  overlay.animate(frames,{duration:560,easing:'ease-out'}).finished.then(()=>overlay.remove(),()=>overlay.remove());
}
