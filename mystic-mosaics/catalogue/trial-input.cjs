const {plans,route}=require('./batches.cjs');
const {patterns}=require('./runtime.cjs');
for(const [key,max] of [['daisy-5',50],[route[47],75]]){
 const p=patterns[key],v=plans[key];
 const grid=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?'.':v.remap[+t[0]])).join('');
 const h=p.rows.length,w=grid.length/h;
 console.log(key,w,h,p.seed[1]*w+p.seed[0],grid+':'+max);
}
