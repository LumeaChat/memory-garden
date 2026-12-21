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
    explainSpool(kind,'The purple ribbon unlocks when you finish every '+names[key]+' stitch. Its gem shows the required colour.');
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

function spoolDecoration(m){
  if(m.picks){
    const stripes=['#ec3678','#ff9533','#ffdb44','#35c680','#2988ef','#994dd7'];
    return stripes.map((c,i)=>'<rect x="18" y="'+(12+6*i)+'" width="40" height="6" fill="'+c+'"/>').join('')+
      '<path fill="#fffad1" d="M12 12l2 7 6 2-6 2-2 7-2-7-6-2 6-2z M64 29l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>';
  }
  if(m.ice) return '<rect x="14" y="6" width="48" height="46" rx="8" fill="#9aeaff" fill-opacity=".72" stroke="#e9ffff" stroke-width="3"/>'+
    '<path d="M16 14v24 M6 20l20 12 M6 32l20-12 M54 10l6 9 6-9 M50 48l6-9 5 9" stroke="#fff" stroke-width="3" fill="none"/>'+
    '<circle cx="63" cy="17" r="12" fill="#145583"/><text x="63" y="23" text-anchor="middle" fill="white" font-size="17">'+m.ice+'</text>';
  if(enchantedLock(m)) return '<path d="M16 11L60 47M60 11L16 47" stroke="#e1a3ff" stroke-width="12" style="filter:drop-shadow(0 0 3px #be40ff)"/>'+
    '<path d="M16 11L60 47M60 11L16 47" stroke="#8220d5" stroke-width="8"/>'+
    '<path d="M62 15l10 13-10 13-10-13z" fill="'+colors[m.key]+'" stroke="#fff3aa" stroke-width="2"/>';
  return '';
}
