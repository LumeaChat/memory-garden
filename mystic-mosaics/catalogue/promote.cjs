// Feed search output for failed baseline queues only. Preserve working phases.
const {read,replay}=require('./runtime.cjs');
const {plans,route}=require('./batches.cjs');
const trial=new Function(read('catalogue/relaxed-plans.js')+';return relaxedPlans')();
for(const [key,queues] of Object.entries(trial))Object.assign(plans[key],queues);
const repairs={};
for(const line of read(0).trim().split('\n').filter(Boolean)){
 const [key,m,q]=line.split(' ');
 (repairs[key]??=[])[m]=JSON.parse(q);
}
for(const [key,pair] of Object.entries(repairs)){
 const p=plans[key];
 replay(key,p).forEach((ok,m)=>{
  if(ok)return;
  console.log('Replaced',key,m);
  p.plans[m]=pair[m];
  if(p.lanes)p.lanes[m]=pair[m].map((_,i)=>i%4);
 });
 if(!replay(key,p).every(Boolean))throw Error(key);
}
require('fs').writeFileSync('catalogue/manifest.js','const catalogueRoute='+JSON.stringify(route)+';\nconst cataloguePlans={\n'+route.map(k=>JSON.stringify(k)+':'+JSON.stringify(plans[k])).join(',\n')+'\n};\n');
