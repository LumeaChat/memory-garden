const {read,simulate}=require('./runtime.cjs');
const opening=new Function(read('palettes.js')+';return mosaicPalettes')();
function evaluate({st,plan,lanes,policy,first,cache,automatic=false}){
 const board=st?design.map(()=>false):design.slice(),hands=[],pending=[],path=[];
 active=hands;cells=done=board;reserved=new Set();mode=st?'weave':'unravel';
 const vessels=plan.map(([c,cap])=>({c,cap,n:cap,ice:0}));
 prepareQueue(vessels,st,null,lanes);
 const taken=[0,0,0,0];
 while(path.length<plan.length){
   const turn=path.length;
   const state=JSON.stringify([board,hands.map(h=>[h.c,h.n])]);
   function memo(key,f){
     if(!cache.has(state+key))cache.set(state+key,f());
     return cache.get(state+key);
   }
   let options=[0,1,2,3].filter(i=>queue[i].length&&hands.length<limit()&&!blockedSpool(queue[i][0])&&memo("guard"+JSON.stringify(queue[i][0]),()=>safeLastSpool(queue[i][0])));
   if(!options.length)break;
   const offset=turn?(Number(path.at(-1))+1)%4:first;
   let auto=[];
   if(automatic&&plan.length-turn<=limit()-hands.length){
     remaining=positions.filter(j=>st?!board[j]:board[j]!==null).length;
     auto=finishBatch();
   }
   if(auto.length)options=auto;
   else if(policy==='known')options=[lanes?lanes[turn]:turn%4].filter(i=>options.includes(i));
   else if(!turn)options=[first];
   else{
     const score=i=>{
       const {c,cap}=queue[i][0];
       if(policy==="scan")return -taken[i]*4-i;
       if(policy==='capacity')return -cap*4-(i-offset+4)%4;
       const visible=memo("seen"+c,()=>st?scheduleStitch(board,[{c}],[]).length:
         pigment[c].filter(j=>board[j]!==null&&(cardinal[j].length<4||cardinal[j].some(k=>board[k]===null))).length);
       const priority=policy==='visible'?Number(!!visible):policy==='rotate'?0:policy==='small'?(visible?100:0)-cap:
         (visible?100:0)-taken[i]*2;
       return priority*10-(i-offset+4)%4;
     };
     const scores=options.map(i=>[i,score(i)]);
     options=scores.sort((a,b)=>b[1]-a[1]).map(a=>a[0]);
   }
   const i=options[0];
   if(i===undefined)break;
   const v=queue[i].shift();
   path.push(i);taken[i]++;
   const transition=state+v.c+"/"+v.cap;
   if(!auto.length&&cache.has(transition)){
     const [b,hs]=cache.get(transition);
     board.splice(0,board.length,...b);
     hands.splice(0,hands.length,...hs.map(h=>({...h})));
     continue;
   }
   hands.push(v);
   for(const lane of auto.slice(1)){
     path.push(lane);taken[lane]++;hands.push(queue[lane].shift());
   }
   for(;;){
     const moves=(st?scheduleStitch:scheduleUnravel)(board,hands,pending.map(m=>m[1]));
     for(const [h,j] of moves){h.working=true;pending.push([h,j])}
     if(!pending.length)break;
     const [h,j]=pending.shift();
     h.working=false;board[j]=st?true:null;
     if(!--h.n)hands.splice(hands.indexOf(h),1);
   }
   if(!auto.length)cache.set(transition,[board.slice(),hands.map(h=>({...h}))]);
 }
 return {win:!hands.length&&path.length===plan.length&&positions.every(i=>st?board[i]:board[i]===null),path:path.join('')};
}
let phase,cache;
function run(i,m,trial){
 if(phase!==i*2+m){phase=i*2+m;cache=new Map()}
 const p=opening[i], [w,h,seed]=[[15,19,142],[34,34,594],[32,31,528],[33,31,545],[32,26,432]][i];
 const design=Array.from(p.map,x=>x==='.'?null:String(parseInt(x,36)));
 return simulate({id:i+1,relaxed:true},design,w,h,seed,p.names.length,{st:!!m,evaluate:evaluate.toString(),...trial,cache});
}
function measure(i,m,trial,policies=['rotate','small','balance']){
 const wins=new Set(),stats={};
 for(const policy of policies){
   stats[policy]='';
   for(let first=0;first<4;first++){
     const {win,path}=run(i,m,{...trial,policy,first,cache});
     if(win)wins.add(path);
     stats[policy]+=win?'W':'-';
   }
 }
 return {...stats,paths:wins.size,starts:new Set([...wins].map(s=>s[0])).size};
}
if(require.main===module)for(const [i,p] of opening.entries())for(const [m,plan] of p.plans.entries()){
 console.log(i,m,JSON.stringify(measure(i,m,{plan})));
}
module.exports={opening,run,measure,evaluate};
