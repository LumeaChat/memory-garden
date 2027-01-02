// Run from the game directory. --build selects only verified feature sets.
const {simulate,read,patterns}=require('./runtime.cjs');
const [legacyRoute,plans]=new Function(read('catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
const opening=new Function(read('palettes.js')+';return mosaicPalettes[0]')();
const intro=new Function(read('catalogue/intro-plans.js')+';return openingQueues[0]')();
const build=process.argv.includes('--build');
const variety=process.argv.includes('--variety');
if(variety&&build)throw Error('The original stage table is frozen');
const [route,changes]=variety?new Function(read('catalogue/variety.js')+read('catalogue/variety-stages.js')+';return [balancedRoute,varietyStages]')():[legacyRoute,{}];
const output=build?{}:new Function(read('catalogue/stages.js')+';return stagePlans')();
function play({plan,lanes,st,features}){
  const board=st?design.map(()=>false):design.slice();
  done=cells=board;active=[];mode=st?'weave':'unravel';remaining=positions.length;reserved=new Set();
  const stock=plan.map(([c,cap])=>({c,n:cap,cap,ice:0}));
  setupDockKey(stock,st,features.includes('key'));
  if(features.includes('key')&&!keyRegion.length)return false;
  const path=stageQueue(stock,st,lanes,features);
  const schedule=st?scheduleStitch:scheduleUnravel;
  let turn=0,auto=false;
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
      if(!take(path[turn]))return false;
      continue;
    }
    const i=reserved.values().next().value,h=active.find(v=>v.pending===i);
    if(design[i]!==h.c||(st?board[i]:board[i]===null))return false;
    reserved.delete(i);h.working=false;delete h.pending;
    board[i]=st?true:null;remaining--;
    if(!--h.n)active.splice(active.indexOf(h),1);
    if(!keyReleased&&keyRegion.every(j=>st?board[j]:board[j]===null))keyReleased=true;
  }
  return turn===path.length&&!active.length&&keyReleased&&!reserved.size;
}
const singles=['ice','doors','gates','key','ribbon','rainbow','shift'];
const pairs=['ice doors','key gates','ice ribbon','doors gates','rainbow ice','key shift'];
const combos=['ice doors gates','key ribbon ice','ice key doors','rainbow ice','key shift','ribbon gates','ice shift'];
const counts={};
for(const [index,key] of route.entries()){
  const id=index+6,daisy=key==='daisy-5',p=patterns[key],data=plans[key];
  const design=daisy?Array.from(opening.map,x=>x==='.'?null:String(parseInt(x,36))):
    p.rows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:data.remap[+t[0]]));
  const height=daisy?19:p.rows.length,w=design.length/height;
  const entry={id,catalogId:daisy?'daisy-original':key,relaxed:true};
  if(variety){
    const feature=changes[entry.catalogId];
    if(!feature)continue;
    output[entry.catalogId]=[[feature],[feature]];
  }
  if(build)output[entry.catalogId]=[];
  for(let m=0;m<2;m++){
    const trial=daisy?intro[m]:{plan:data.plans[m],lanes:data.lanes?.[m]};
    const pool=index<14?singles:index<35?pairs:combos;
    const start=(index+m*(index<14?0:2))%pool.length;
    const choices=build?[...pool.slice(start),...pool.slice(0,start),...singles,''].map(s=>s?s.split(' '):[]):[output[entry.catalogId][m]];
    let found=false;
    for(const features of choices){
      try{
        if(!simulate(entry,design,w,height,daisy?142:p.seed[1]*w+p.seed[0],daisy?opening.names.length:data.bases.length,
          {...trial,features,st:!!m,evaluate:play.toString()}))continue;
      }catch(e){
        if(!build||!/^No (rainbow supply|contrasting pair|ribbon position)$/.test(e.message))throw e;
        continue;
      }
      if(build)output[entry.catalogId].push(features);
      counts[features]=(counts[features]||0)+1;
      if(index<14||!features.length)console.log(id,m,features);
      found=true;break;
    }
    if(!found)throw Error('Failed '+[id,key,m]);
  }
}
if(build)require('fs').writeFileSync('catalogue/stages.js','const stagePlans='+JSON.stringify(output,null,0).replaceAll(']],"',']],\n"')+';\n');
console.log(counts);
