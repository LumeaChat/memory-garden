const {read,patterns}=require('./runtime.cjs');
const {plans}=require('./batches.cjs');
const trial=new Function(read('catalogue/relaxed-plans.js')+';return relaxedPlans')();
const assess=require('./choices.cjs');
for(const [key,value] of Object.entries(trial)){
 const p=patterns[key],w=p.rows[0].split(' ').length;
 for(const m of [0,1])for(const relaxed of [false,true]){
  const v=relaxed?value:plans[key],q=v.plans[m];
  const r=assess(key,key==='daisy-5'?1:53,m,q,v.lanes[m],['rotate','scan','small','capacity'],relaxed);
  if(!r)throw Error('Replay failed '+key+' '+m);
  const counts=p.ribbonCounts.reduce((a,n,i)=>{
   const c=plans[key].remap[i];a[c]=(a[c]||0)+n;return a;
  },{});
  for(const [c,n] of q){
   if(n<10||!Number.isInteger(n)||!(c in counts))throw Error(key);
   counts[c]-=n;
  }
  if(Object.values(counts).some(Boolean))throw Error(key);
  console.log(key,m,relaxed?'trial':'ordinary',q.length,JSON.stringify(r));
 }
}
