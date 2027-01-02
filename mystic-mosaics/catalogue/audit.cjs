const {read,replay,patterns}=require('./runtime.cjs');
const {plans}=require('./batches.cjs');
const trial=new Function(read('catalogue/relaxed-plans.js')+';return relaxedPlans')();
for(const [k,v] of Object.entries(plans)){
 const p=patterns[k],result=replay(k,{...v,...trial[k]});
 if(result.every(Boolean))continue;
 const grid=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?'.':v.remap[+t[0]])).join('');
 const h=p.rows.length,w=grid.length/h;
 console.log(k,w,h,p.seed[1]*w+p.seed[0],grid+':'+({Easy:30,Moderate:50,Hard:75,'Super Hard':100})[p.difficulty]);
}
