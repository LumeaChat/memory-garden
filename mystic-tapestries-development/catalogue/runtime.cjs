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
const queueRules=doorsJs.slice(doorsJs.indexOf('function prepareQueue'),doorsJs.indexOf('function drawDoors'));
const blocked=specials.slice(specials.indexOf('function enchantedLock'),specials.indexOf('function spoolLabel'));
const simulate=new Function('level','design','columns','height','seed','count','trial',rules+dock+guard+queueRules+blocked+read('finish.js')+
  specials.slice(specials.indexOf('function freeze('),specials.indexOf('function specialPlan'))+
  read('stage.js')+html.slice(html.indexOf('function setupDockKey'),html.indexOf('const dockKeyArt'))+`
let keyReleased=true,cells,remaining,keyRegion=[],keyAnchor;const obstacleTest='',heartExperiment=()=>false,keyTrial=()=>false;
let active,done,mode,reserved;
let doors=[],queue=[[],[],[],[]];
const adaptive=true;
const around=design.map((_,i)=>adjacent(i,true)),cardinal=design.map((_,i)=>adjacent(i,false));
const boundary=design.flatMap((_,i)=>cardinal[i].length<4?[i]:[]);
const pigment=Array.from({length:count},(_,c)=>design.flatMap((v,i)=>v===String(c)?[i]:[]));
const positions=pigment.flat(),originalDepth=patternDepth();
if(trial.evaluate)return eval("("+trial.evaluate+")")(trial);
return (${solve.toString()})(trial)
`);
function solve({st,plan,lanes}){
  const board=st?design.map(()=>false):design.slice(),hands=[],pending=[];
  active=hands;cells=done=board;reserved=new Set();mode=st?'weave':'unravel';
  prepareQueue(plan.map(([c,cap])=>({c,cap,n:cap,ice:0})),st,null,lanes);
  for(let turn=0;turn<plan.length;turn++){
    let order=[lanes?.[turn]??turn%4];
    if(level.relaxed&&plan.length-turn<=limit()-hands.length){
      remaining=positions.filter(j=>st?!board[j]:board[j]!==null).length;
      const auto=finishBatch();
      if(auto.length)order=auto;
    }
    turn+=order.length-1;
    for(const lane of order){
      const vessel=queue[lane].shift();
      if(!vessel||blockedSpool(vessel)||!safeLastSpool(vessel))return false;
      const {c,cap}=vessel;
      if(cap<10||hands.length>=limit())return false;
      hands.push({c,n:cap});
    }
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
function replay(key,{bases,remap,plans,lanes},relaxed=true){
  const p=patterns[key];
  const design=p.rows.flatMap(row=>row.split(' ').map(t=>t==='..'?null:remap[+t[0]]));
  const width=design.length/p.rows.length;
  return plans.map((plan,m)=>simulate({id:key==="daisy-5"?1:6,catalogId:key,relaxed},design,width,p.rows.length,p.seed[1]*width+p.seed[0],bases.length,{st:!!m,plan,lanes:lanes?.[m]}));
}
module.exports={simulate,replay,read,patterns,invalid,rules};
