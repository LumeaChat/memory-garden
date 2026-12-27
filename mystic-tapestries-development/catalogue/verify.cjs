// Run with Node from the game directory. Exercise the browser's real selectors,
// waiting for each hand to settle before selecting the next front vessel.
const fs=require('fs'),read=p=>fs.readFileSync(p,'utf8');
const patterns=JSON.parse(read('catalogue/patterns.js').split('sourcePatterns=')[1]);
const invalid=JSON.parse(read('catalogue/validation.json'));
const html=read('index.html');
const rules=html.slice(html.indexOf('function adjacent('),html.indexOf('function heartExperiment'));
const dock=html.slice(html.indexOf('function limit()'),html.indexOf('}',html.indexOf('function limit()'))+1);
const guard=html.slice(html.indexOf('function lastDockGuard'),html.indexOf('function renderQueue'));
const doorsJs=read('doors.js'),specials=read('specials.js');
const queueRules=doorsJs.slice(doorsJs.indexOf('function prepareQueue'),doorsJs.indexOf('function selectedVessel'));
const blocked=specials.slice(specials.indexOf('function blockedSpool'),specials.indexOf('function spoolLabel'));
const simulate=new Function('level','design','columns','height','seed','count','trial',rules+dock+guard+queueRules+blocked+`
const keyReleased=true,obstacleTest='',heartExperiment=()=>false,enchantedLock=()=>false;
let active,done,mode,reserved;
let doors=[],queue=[[],[],[],[]];
const adaptive=true;
const around=design.map((_,i)=>adjacent(i,true)),cardinal=design.map((_,i)=>adjacent(i,false));
const boundary=design.flatMap((_,i)=>cardinal[i].length<4?[i]:[]);
const pigment=Array.from({length:count},(_,c)=>design.flatMap((v,i)=>v===String(c)?[i]:[]));
const positions=pigment.flat(),originalDepth=patternDepth();
return (${solve.toString()})(trial)
`);
function solve({st,plan}){
  const board=st?design.map(()=>false):design.slice(),hands=[],pending=[];
  active=hands;done=board;reserved=new Set();mode=st?'weave':'unravel';
  prepareQueue(plan.map(([c,cap])=>({c,cap,n:cap,ice:0})),st);
  for(let turn=0;turn<plan.length;turn++){
    const vessel=queue[turn%4].shift();
    if(!vessel||blockedSpool(vessel)||!safeLastSpool(vessel))return false;
    const {c,cap}=vessel;
    if(cap<10||hands.length>=limit())return false;
    hands.push({c,n:cap});
    for(;;){
      const moves=(st?scheduleStitch:scheduleUnravel)(board,hands,pending.map(m=>m[1]));
      for(const [h,i] of moves){h.working=true;pending.push([h,i])}
      if(!pending.length)break;
      const [h,i]=pending.shift();
      if(design[i]!==h.c)throw Error('wrong colour');
      h.working=false;
      board[i]=st?true:null;
      if(!--h.n)hands.splice(hands.indexOf(h),1);
    }
  }
  return !hands.length&&positions.every(i=>st?board[i]:board[i]===null);
}
function replay(key,{bases,remap,plans}){
  const p=patterns[key];
  const design=p.rows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:remap[+t[0]]));
  const width=design.length/p.rows.length;
  return plans.map((plan,m)=>simulate({id:6,catalogId:key},design,width,p.rows.length,p.seed[1]*width+p.seed[0],bases.length,{st:!!m,plan}));
}
const compare=new Function('columns','height','design',rules+`
const around=design.map((_,i)=>adjacent(i,true)),cardinal=design.map((_,i)=>adjacent(i,false));
const boundary=design.flatMap((_,i)=>cardinal[i].length<4?[i]:[]);
const positions=design.flatMap((c,i)=>c===null?[]:[i]);
for(const restore of [true,false]){
 const b=restore?design.map(()=>false):design.slice();
 for(let t=0;t<positions.length;t++){
  const exposure=exteriorExposure(b),cuts=cutTargets(b,restore),legal=[];
  for(const i of positions){
   if(restore?b[i]:b[i]===null||!exposure[i])continue;
   const safe=restore?keepsTargetsOpen(b,i):canPull(b,i,exposure);
   if(safe===Boolean(cuts[i]))throw Error('Cut mismatch '+[restore,i,t]);
   if(safe)legal.push(i);
  }
  if(!legal.length)break;
  b[legal[(t*73+columns*height)%legal.length]]=restore?true:null;
 }
}
`);
for(let w=2;w<=12;w++)for(let h=2;h<=12;h++){
 const design=Array.from({length:w*h},(_,i)=>i%w%2&&Math.floor(i/w)%2&&i%3?null:'0');
 compare(w,h,design);
}
console.log('121 differential checks passed');
const opening=new Function(read('palettes.js')+';return mosaicPalettes')();
for(const [i,p] of opening.entries()){
 const [columns,height,seed]=[[15,19,142],[34,34,594],[32,31,528],[33,31,545],[32,26,432]][i];
 const design=Array.from(p.map,x=>x==='.'?null:String(parseInt(x,36)));
 const checked=p.plans.map((plan,m)=>simulate({id:i+1},design,columns,height,seed,p.names.length,{st:!!m,plan}));
 if(!checked.every(Boolean))throw Error('Opening level '+(i+1));
}
const [route,plans]=new Function(read('catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
const quarantine=JSON.parse(read('catalogue/quarantine.json'));
const intro=['butterfly-5','dragonfly-5','blooming-tulip-5','crescent-moon-5'];
const keys=[...route,...intro,...Object.keys(quarantine)];
if(keys.length!==155||new Set(keys).size!==155||keys.some(k=>!patterns[k])||
   route.length!==Object.keys(plans).length)throw Error('Catalogue partition');
let previous='Butterfly';
for(const key of route){
  const motif=patterns[key].name.split(' · ')[0];
  if(motif===previous||invalid[key]||plans[key].plans.length!==2)throw Error(key);
  previous=motif;
  if(!replay(key,plans[key]).every(Boolean))throw Error('Replay failed: '+key);
  console.log('Passed',key);
}
console.log('Shatter + Restore passed:',opening.length+route.length);
