const {read,patterns}=require('./runtime.cjs');
const [route,plans]=new Function(read(process.argv[2]||'catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
function repetitive(plan){
 const sizes=plan.map(v=>v[1]);
 return sizes.some(n=>n<=20&&sizes.filter(x=>x===n).length>=.4*sizes.length);
}
if(require.main===module)for(const key of [...route].sort((a,b)=>['mermaid-4','daisy-5'].indexOf(b)-['mermaid-4','daisy-5'].indexOf(a))){
 const p=patterns[key],v=plans[key];
 if(!v.plans.some(repetitive))continue;
 const grid=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?'.':v.remap[+t[0]])).join('');
 const h=p.rows.length,w=grid.length/h;
 const max={Easy:30,Moderate:50,Hard:75,'Super Hard':100}[p.difficulty];
 console.log(key,w,h,p.seed[1]*w+p.seed[0],grid+':'+max);
}
module.exports={route,plans,repetitive};
