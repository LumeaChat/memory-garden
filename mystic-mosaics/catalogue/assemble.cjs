// Inputs: original manifest, focus output, then replay-checked candidates.
const fs=require('fs'),assert=require('node:assert/strict');
const {read,patterns}=require('./runtime.cjs');
const {route,plans,repetitive}=require('./batches.cjs');
const old=structuredClone(plans);
const lines=f=>read(f).trim().split('\n').filter(Boolean);
const checked=new Set();
for(const f of process.argv.slice(4))for(const line of lines(f)){
 const [k,m,status,json]=line.split(' ');
 checked.add(k+m);
 if(status==='changed')plans[k].plans[m]=JSON.parse(json);
}
const focus=lines(process.argv[3]);
assert.equal(focus.length,5);
for(const line of focus){
 const [k,m,json]=line.split(' '),{plan,lanes,result}=JSON.parse(json);
 assert(result.paths>=2);
 plans[k].plans[m]=plan;
 (plans[k].lanes??=[])[m]=lanes;
}
const intro=new Function(read('catalogue/intro-plans.js')+';return openingQueues')();
const all=Object.fromEntries(intro.map((q,i)=>['intro-'+(i+1),{plans:q.map(v=>v.plan)}]));
function stats(group){
 const result=[];
 for(let m=0;m<2;m++){
  const lists=Object.values(group).map(v=>v.plans[m]),caps=lists.flat().map(x=>x[1]).sort((a,b)=>a-b);
  result.push({selections:caps.length,ten:caps.filter(n=>n===10).length,median:caps[caps.length>>1],max:caps.at(-1),repetitive:lists.filter(repetitive).length});
 }
 return result;
}
const before={...all,...old},after={...all,...plans};
let changed=0,below=0;
for(const [k,v] of Object.entries(after))for(const [m,q] of v.plans.entries()){
 const b=before[k].plans[m];
 if(repetitive(b))assert(checked.has(k+m));
 if(JSON.stringify(q)!==JSON.stringify(b)){changed++;assert(repetitive(b))}
 if(repetitive(q))console.log('Fallback',k,m);
 const min=({Hard:15,'Super Hard':20})[patterns[k]?.difficulty]||10;
 const max=({Easy:30,Moderate:50,Hard:75,'Super Hard':100})[patterns[k]?.difficulty]||100;
 const totals=q=>q.reduce((a,[c,n])=>({...a,[c]:(a[c]||0)+n}),{});
 assert.deepEqual(totals(q),totals(b));
 for(const [,n] of q){assert(Number.isInteger(n)&&n>=10&&n<=max);if(n<min)below++}
}
console.log({changed,below,before:stats(before),after:stats(after)});
for(const k of ['daisy-5','mermaid-4'])console.log(k,stats({[k]:plans[k]}));
console.log('Super Hard mean selections',Object.entries(plans).filter(([k])=>patterns[k].difficulty==='Super Hard').map(([,v])=>v.plans.flat().length).reduce((a,b,_,arr)=>a+b/arr.length,0));
fs.writeFileSync('catalogue/manifest.js','const catalogueRoute='+JSON.stringify(route)+';\nconst cataloguePlans={\n'+route.map(k=>JSON.stringify(k)+':'+JSON.stringify(plans[k])).join(',\n')+'\n};\n');
