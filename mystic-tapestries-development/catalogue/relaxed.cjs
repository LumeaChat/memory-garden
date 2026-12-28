// Feed search --relaxed output on stdin. Retain the published lane sequence.
const fs=require('fs'),assess=require('./choices.cjs');
const {plans}=require('./batches.cjs');
const trial={};
for(const line of fs.readFileSync(0,'utf8').trim().split('\n')){
 const [key,m,json]=line.split(' '),base=JSON.parse(json),orig=plans[key];
 if(!['daisy-5','mermaid-4'].includes(key)||!base.length)throw Error(key);
 let best;
 for(const count of [0,1,2,4,6,8]){
  const q=base.flatMap(([c,n],k)=>k<count&&n>=30?[[c,Math.floor(n/2)],[c,Math.ceil(n/2)]]:[[c,n]]);
  if(q.length>orig.lanes[m].length)continue;
  const lanes=orig.lanes[m].slice(0,q.length);
  const a=assess(key,key==='daisy-5'?1:53,+m,q,lanes,['rotate','scan','small'],true);
  if(!a||a.paths<2)continue;
  const wins=(a.rotate+a.scan+a.small).split('W').length-1;
  const score=wins*4+a.starts*2+a.paths-q.length;
  if(!best||score>best.score)best={score,q,lanes,a};
 }
 if(!best)throw Error('Missing alternatives '+key+m);
 const v=trial[key]??={plans:[],lanes:[]};
 v.plans[m]=best.q;v.lanes[m]=best.lanes;
 console.log(key,m,best.q.length,best.a);
}
if(Object.values(trial).flatMap(v=>v.plans.filter(Boolean)).length!==4)throw Error('Incomplete');
fs.writeFileSync('catalogue/relaxed-plans.js','const relaxedPlans='+JSON.stringify(trial)+';\n');
