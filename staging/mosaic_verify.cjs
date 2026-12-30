// Inputs are data only. Only tracked game code enters the runtime evaluator.
const {simulate,read,patterns}=require('../mystic-tapestries-development/catalogue/runtime.cjs');
const load=(file,name)=>new Function(read(file)+';return '+name)();
const economy=load('economy.js','MosaicEconomy');
const intro=require('./intro.json');
const {level:id,stage,actions,route=3,assisted=false,charge=false}=JSON.parse(require('fs').readFileSync(0,'utf8'));
const st=stage==='restore', m=Number(st);
let shades, board=intro[id-1], features=[];
if(!board){
  const routeData=[null,['manifest','catalogueRoute'],['variety','balancedRoute'],['pace','pacedRoute']][route];
  const key=load('catalogue/'+routeData[0]+'.js',routeData[1])[id-6];
  const original=key==='daisy-5', catalogId=original?'daisy-original':key;
  const p=patterns[key], data=load('catalogue/manifest.js','cataloguePlans')[key];
  const single=route>=2&&load('catalogue/variety-stages.js','varietyStages')[catalogId];
  features=single?[single]:load('catalogue/stages.js','stagePlans')[catalogId][m];
  if(original){
    const opening=load('palettes.js','mosaicPalettes[0]');
    board={id,catalogId,difficulty:'Introductory',columns:opening.map.length/19,height:19,
      seed:142,count:opening.names.length,design:Array.from(opening.map,x=>x==='.'?null:String(parseInt(x,36))),
      phases:load('catalogue/intro-plans.js','openingQueues[0]')};
  }else{
    const design=p.rows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:data.remap[+t[0]]));
    const columns=design.length/p.rows.length;
    const source=p.artworkRows?p.artworkRows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:p.artworkColors[parseInt(t,10)])):
      p.rows.flatMap(row=>row.split(' ').map(t=>p.colors[t[0]]));
    const sample=Function('design',read('mosaic.js').slice(read('mosaic.js').indexOf('function sampleGlass'))+';return sampleGlass')(design);
    shades=sample({names:data.bases},source);
    board={id,catalogId,difficulty:p.difficulty,columns,height:p.rows.length,design,
      count:data.bases.length,seed:p.seed[1]*columns+p.seed[0],
      phases:data.plans.map((plan,i)=>({plan,lanes:data.lanes?.[i]}))};
  }
}
// Adapted from catalogue/stage-check.cjs. Only manual selections consume input.
function play({plan,lanes,st,features,actions,costs,shades,charge,proof}){
  const board=st?design.map(()=>false):design.slice();
  done=cells=board;active=[];mode=st?'weave':'unravel';remaining=positions.length;reserved=new Set();
  let keyFlight=null; const epoch=1, paused=false, won=false, spoolLabel=h=>h.c;
  const gemShades=null,importedShades=null,silkColors=shades||pigment.map((_,i)=>i);
  const magicUnlocked=k=>level.id>=({lift:10,recall:15,carpet:20,blast:30})[k];
  // BOOSTER_RULES
  const stock=plan.map(([c,cap])=>({c,n:cap,cap,ice:0}));
  setupDockKey(stock,st,features.includes('key'));
  if(features.includes('key')&&!keyRegion.length)return false;
  const path=stageQueue(stock,st,lanes,features);
  const schedule=st?scheduleStitch:scheduleUnravel;
  let turn=0,auto=false,click=0;
  function take(lane){
    const h=queue[lane][0];
    if(!h||doors[lane].closed||blockedSpool(h)||ordinaryCount()>=limit())return false;
    h.slot=Array.from({length:limit()},(_,i)=>i).find(i=>!active.some(v=>v.slot===i));
    active.push(queue[lane].shift());selectedVessel();turn++;
    return true;
  }
  // The actual client records selections, reservations and arrivals separately.
  // Concurrent animations can land in a different order from their reservation.
  if(Array.isArray(actions[0])){
    for(const action of actions){
      const [op,n,slot]=action;
      if(!remaining || (op===1||op>=4&&op<=7)!==(action.length===3))return false;
      if(op===0){
        if(!queue[n]?.[0]||!safeLastSpool(queue[n][0])||!take(n))return false;
      }else if(op===1){
        const h=active[slot];
        if(!h||h.working||reserved.has(n))return false;
        if(h.picks){
          if(h.picks[h.cap-h.n]!==n||reserved.size)return false;
          h.c=design[n];
        }
        if(schedule(board,[h],reserved)[0]?.[1]!==n)return false;
        h.pending=n;h.working=true;reserved.add(n);
      }else if(op===2){
        const h=active.find(v=>v.pending===n);
        if(!h||!reserved.has(n)||design[n]!==h.c||(st?board[n]:board[n]===null))return false;
        reserved.delete(n);delete h.pending;h.working=false;
        board[n]=st?true:null;remaining--;
        if(!--h.n)active.splice(active.indexOf(h),1);
        if(!keyReleased&&keyRegion.every(j=>st?board[j]:board[j]===null))keyFlight=true;
      }else if(op===8){
        if(!keyFlight||n!==1)return false;
        keyFlight=null;keyReleased=true;
      }else if(op===3){
        if(keyFlight)return false;
        if(auto||queue.flat().length+ordinaryCount()!==limit())return false;
        const batch=finishBatch();
        if(!batch.length||!batch.every(take))return false;
        auto=true;
      }else if(op>=4&&op<=7){
        const kind=['lift','recall','carpet','blast'][op-4];
        if(!magicUnlocked(kind)||magicBlock())return false;
        if(op===7){
          if(slot!==0&&slot!==1)return false;
          const hits=blastPlan(slot?'colour':'area',n);
          if(!hits.length)return false;
          for(const {h,i} of hits){
            if(!active.includes(h))h.cap--;
            h.n--;board[i]=st?true:null;remaining--;
          }
          queue=queue.map(q=>q.filter(h=>h.n));active=active.filter(h=>h.n);
          if(!blastSupplyOK())return false;
          if(!keyReleased&&keyRegion.every(j=>st?board[j]:board[j]===null))keyFlight=true;
        }else{
          const move=magicMoves(kind).find(t=>t.lane===n&&(op===5?active.indexOf(t.h):t.row)===slot);
          if(!move)return false;
          if(op===5){
            const [h]=active.splice(slot,1);
            queue[n].push({c:h.c,n:h.n,cap:h.n,ice:0});
          }else{
            const [h]=queue[n].splice(slot,1);
            h.slot=move.slot;active.push(h);selectedVessel();
          }
        }
        costs[kind]=(costs[kind]||0)-1;
      }else return false;
    }
    if(charge){
      proof.changed=positions.filter(i=>st?board[i]:board[i]===null);
      proof.remaining=remaining;
      return reserved.size===0 && actions.at(-1)[0]>=4 && actions.at(-1)[0]<=7;
    }
    return !remaining&&!queue.flat().length&&!active.length&&(keyReleased||keyFlight)&&!reserved.size;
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
const proof={},costs={}, boosts=read('boosters.js'),blast=read('blast.js');
const rules=boosts.slice(boosts.indexOf('function magicBlock'),boosts.indexOf('const magicMenu'))+
            blast.slice(0,blast.indexOf('function clearBlast'));
const valid=simulate({id,catalogId,relaxed:true},design,columns,height,seed,count,
  {...phases[m],st,features,actions,costs,shades,charge,proof,evaluate:play.toString().replace('// BOOSTER_RULES',()=>rules)});
if(!valid)console.log('null');
else if(charge)console.log(JSON.stringify({catalogId:catalogId||null,costs,proof}));
else {
  // Fresh, sequential, unassisted journey only. Never include welcome balances.
  const slot=String(id===1?1:catalogId==='daisy-original'?'daisy-5':catalogId||id);
  const w=economy.welcome(Array.from({length:id-1},(_,i)=>'prior-'+i));
  if(st)w.shattered.push(slot);
  if(assisted||Object.keys(costs).length)w.used.push(slot);
  const next=economy.settle(w,{id:slot,number:id,difficulty,inventory:w.inventory,
    shatter:!st,restore:st,found:!st&&economy.hiddenTile(slot,design.map((_,i)=>i))>=0});
  console.log(JSON.stringify({...costs,catalogId:catalogId||null,coins:next.coins-w.coins,crystals:next.crystals-w.crystals}));
}
