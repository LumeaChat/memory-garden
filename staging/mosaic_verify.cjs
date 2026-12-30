// Inputs are data only. Only tracked game code enters the runtime evaluator.
const {simulate,read,patterns}=require('../mystic-tapestries-development/catalogue/runtime.cjs');
const load=(file,name)=>new Function(read(file)+';return '+name)();
const economy=load('economy.js','MosaicEconomy');
const intro=require('./intro.json');
const {level:id,stage,actions}=JSON.parse(require('fs').readFileSync(0,'utf8'));
const st=stage==='restore', m=Number(st);
let board=intro[id-1], features=[];
if(!board){
  const key=load('catalogue/pace.js','pacedRoute')[id-6];
  const original=key==='daisy-5', catalogId=original?'daisy-original':key;
  const p=patterns[key], data=load('catalogue/manifest.js','cataloguePlans')[key];
  const single=load('catalogue/variety-stages.js','varietyStages')[catalogId];
  features=single?[single]:load('catalogue/stages.js','stagePlans')[catalogId][m];
  if(original){
    const opening=load('palettes.js','mosaicPalettes[0]');
    board={id,catalogId,difficulty:'Introductory',columns:opening.map.length/19,height:19,
      seed:142,count:opening.names.length,design:Array.from(opening.map,x=>x==='.'?null:String(parseInt(x,36))),
      phases:load('catalogue/intro-plans.js','openingQueues[0]')};
  }else{
    const design=p.rows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:data.remap[+t[0]]));
    const columns=design.length/p.rows.length;
    board={id,catalogId,difficulty:p.difficulty,columns,height:p.rows.length,design,
      count:data.bases.length,seed:p.seed[1]*columns+p.seed[0],
      phases:data.plans.map((plan,i)=>({plan,lanes:data.lanes?.[i]}))};
  }
}
// Adapted from catalogue/stage-check.cjs. Only manual selections consume input.
function play({plan,lanes,st,features,actions}){
  const board=st?design.map(()=>false):design.slice();
  done=cells=board;active=[];mode=st?'weave':'unravel';remaining=positions.length;reserved=new Set();
  const stock=plan.map(([c,cap])=>({c,n:cap,cap,ice:0}));
  setupDockKey(stock,st,features.includes('key'));
  if(features.includes('key')&&!keyRegion.length)return false;
  const path=stageQueue(stock,st,lanes,features);
  const schedule=st?scheduleStitch:scheduleUnravel;
  let turn=0,auto=false,click=0;
  function take(lane){
    const h=queue[lane][0];
    if(!h||doors[lane].closed||blockedSpool(h)||active.length>=limit()||(!h.picks&&h.cap<10))return false;
    active.push(queue[lane].shift());selectedVessel();turn++;
    return true;
  }
  while(remaining){
    const rainbow=active.find(h=>h.picks);
    if(rainbow){
      const i=rainbow.picks[rainbow.cap-rainbow.n];
      rainbow.c=design[i];
      if(schedule(board,[rainbow],[])[0]?.[1]!==i)return false;
    }
    for(const [h,i] of schedule(board,active,reserved)){
      h.working=true;h.pending=i;reserved.add(i);
    }
    if(!auto&&path.length-turn+active.length===limit()){
      const order=finishBatch();
      if(order.length){
        if(!order.every(take))return false;
        auto=true;continue;
      }
    }
    if(!reserved.size){
      const lane=actions[click++];
      if(!Number.isInteger(lane)||lane<0||lane>3||!queue[lane][0]||
         !safeLastSpool(queue[lane][0])||!take(lane))return false;
      continue;
    }
    const i=reserved.values().next().value,h=active.find(v=>v.pending===i);
    if(design[i]!==h.c||(st?board[i]:board[i]===null))return false;
    reserved.delete(i);h.working=false;delete h.pending;
    board[i]=st?true:null;remaining--;
    if(!--h.n)active.splice(active.indexOf(h),1);
    if(!keyReleased&&keyRegion.every(j=>st?board[j]:board[j]===null))keyReleased=true;
  }
  return click===actions.length&&turn===path.length&&!active.length&&keyReleased&&!reserved.size;
}
const {columns,height,seed,count,design,phases,difficulty,catalogId}=board;
const valid=simulate({id,catalogId,relaxed:true},design,columns,height,seed,count,
  {...phases[m],st,features,actions,evaluate:play.toString()});
if(!valid)console.log('null');
else {
  // Fresh, sequential, unassisted journey only. Never include welcome balances.
  const slot=String(id===1?1:catalogId==='daisy-original'?'daisy-5':catalogId||id);
  const w=economy.welcome(Array.from({length:id-1},(_,i)=>'prior-'+i));
  if(st)w.shattered.push(slot);
  const next=economy.settle(w,{id:slot,number:id,difficulty,inventory:w.inventory,
    shatter:!st,restore:st,found:!st&&economy.hiddenTile(slot,design.map((_,i)=>i))>=0});
  console.log(JSON.stringify({catalogId:catalogId||null,coins:next.coins-w.coins,crystals:next.crystals-w.crystals}));
}
