// Stage 1. Only configurations replayed by catalogue/stage-check.cjs are shipped.
// The returned lanes are a witness for validation, never player input.
function stageQueue(plan,st,lanes,features){
  let path=plan.map((_,i)=>lanes?.[i]??i%4);
  let layout='----';
  if(features.includes('ice'))freeze(plan[2],2);
  if(features.includes('ribbon')){
    const colours=[...new Set(plan.map(v=>v.c))];
    const last=c=>plan.findLastIndex(v=>v.c===c);
    const key=colours.sort((a,b)=>last(a)-last(b))[0];
    const at=Math.max(3,last(key)+2);
    if(!plan[at])throw Error('No ribbon position');
    Object.assign(plan[at],{kind:'Enchanted',key});
  }
  if(features.includes('rainbow')){
    // Reserve three legal moves, debiting actual colours without creating tiny vessels.
    const board=st?design.map(()=>false):design.slice(),picks=[];
    const schedule=st?scheduleStitch:scheduleUnravel;
    while(picks.length<3){
      const donors=plan.filter(v=>v.cap>10).sort((a,b)=>b.cap-a.cap);
      const move=schedule(board,donors,[])[0];
      if(!move)throw Error('No rainbow supply');
      const [v,i]=move;
      v.n--;v.cap--;picks.push(i);board[i]=st?true:null;
    }
    plan.unshift({kind:'Rainbow',picks,c:design[picks[0]],cap:3,n:3});
    path.unshift(0);
  }
  if(features.includes('shift')){
    // As in the trial, hold a contrasting reserve until the final selection.
    const n=plan.length-2;
    if(plan[n].c===plan[n+1].c)throw Error('No contrasting pair');
    if(Math.ceil(n/2)%2)[plan[n],plan[n+1]]=[plan[n+1],plan[n]];
    freeze(plan[n+1],n+1);
    path=plan.map((_,i)=>i<n?2+i%2:i-n);
    layout=n%2?'S---':'s---';
  }else if(features.includes('doors')||features.includes('gates')){
    layout=features.includes('doors')?(features.includes('gates')?'dGdG':'dD--'):'--gG';
  }
  plan.forEach((v,i)=>queue[path[i]].push(v));
  doors=Array.from(layout,ch=>({type:ch.toLowerCase(),closed:ch!=='-'&&ch===ch.toUpperCase()}));
  return path;
}

let stageFeatures=[];
function prepareStage(plan,st,snapshot,lanes){
  const single=routeVersion===2&&varietyStages[level.catalogId];
  const configured=single?[single]:stagePlans[level.catalogId]?.[Number(st)];
  stageFeatures=snapshot?snapshot.stage?.features??[]:
    !obstacleTest&&!relaxedEntry&&level.id>5&&journeyLevels[level.id-1]===level
      ?configured??[]:[];
  setupDockKey(plan,st,keyTrial()||stageFeatures.includes('key'));
  if(snapshot?.stage?.region){
    keyRegion=snapshot.stage.region.slice();
    keyAnchor=keyRegion.at(-1);
    keyReleased=snapshot.stage.released;
  }
  if(!snapshot&&stageFeatures.length)stageQueue(plan,st,lanes,stageFeatures);
  else prepareQueue(level.catalogId?plan:specialPlan(plan,st),st,snapshot,lanes);
}

function teachStage(){
  const lessons={
    ice:['Frozen chalices','Choose other chalices to melt the ice. The snowflake counts down with every choice.'],
    doors:['Magic Sliding Doors','Choose a visible chalice. Each choice opens closed doors and closes open ones.'],
    gates:['Magic Gates','A raised gate blocks its chalice. Choose another chalice to switch the gates.'],
    key:['Golden key','Work the gems around the golden key to open your fourth dock.'],
    ribbon:['Ribbon-wrapped chalices','Finish every gem matching the jewel on the ribbon to unwrap the chalice.'],
    rainbow:['Rainbow chalice','Choose the rainbow first. It works three reachable gems before the other chalices unlock.'],
    shift:['Colour-changing chalice','When the marked door opens, its chalice swaps colour and capacity with the frozen reserve. Watch the colour before choosing.']
  };
  const fresh=stageFeatures.filter(f=>{
    const name='mtStage1Help:'+journeyKey+':'+f;
    if(explained.has(name))return false;
    try{
      if(localStorage.getItem(name))return false;
      localStorage.setItem(name,'1');
    }catch{}
    explained.add(name);
    return true;
  });
  if(!fresh.length)return;
  $('specialTitle').textContent=fresh.map(f=>lessons[f][0]).join(' · ');
  $('specialHelp').textContent=fresh.map(f=>lessons[f][1]).join(' ');
  $('specialNotice').showModal();
}
