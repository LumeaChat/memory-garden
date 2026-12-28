// Reproduce and verify the frozen second campaign route, without touching puzzle plans.
const assert=require('node:assert/strict');
const {read,patterns}=require('./runtime.cjs');
const [legacy,plans]=new Function(read('catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
const stages=new Function(read('catalogue/stages.js')+';return stagePlans')();
const intro=new Function(read('catalogue/intro-plans.js')+';return openingQueues[0]')();
const first=['Daisy','Crescent Moon','Dragonfly','Blooming Tulip','Butterfly'];
const records=legacy.map(key=>{
  const original=key==='daisy-5',p=patterns[key],difficulty=original?'Introductory':p.difficulty;
  const phases=original?intro.map(q=>q.plan):plans[key].plans;
  const gems=phases[0].reduce((n,v)=>n+v[1],0);
  const selections=phases.reduce((n,q)=>n+q.length,0);
  const features=stages[original?'daisy-original':key];
  const score=Math.max(0,['Easy','Moderate','Hard','Super Hard'].indexOf(difficulty))*550+gems+selections*16;
  return {key,motif:p.name.split(' · ')[0],difficulty,gems,selections,features,score};
}).sort((a,b)=>a.score-b.score);
let seed=70531;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const fixed=new Map(['sea-turtle-1','enchanted-heart-3','royal-crown-1','woodland-leaf-3','magical-mushroom-5','mushroom-house-3','lotus-bloom-2'].map((k,i)=>[6+i,k]));
// Keep the smaller turtle variants as occasional lighter levels.
[6,21,34,49,62,78,94,108,126,143].forEach((id,i)=>fixed.set(id,'sea-turtle-'+(i+1)));
const free=records.filter(r=>![...fixed.values()].includes(r.key));
const order=records.map((_,i)=>records.find(r=>r.key===fixed.get(i+6))||free.shift());
const movable=order.flatMap((_,i)=>fixed.has(i+6)?[]:[i]);
const ranks=new Map(records.map((r,i)=>[r,i]));
const targets=order.map((_,i)=>i+(random()-.5)*25);
function cost(){
  const last=new Map(first.map((m,i)=>[m,i+1]));
  let total=0;
  for(const [i,r] of order.entries()){
    const id=i+6,gap=id-(last.get(r.motif)??-100);
    if(gap<9)total+=100000*(9-gap);
    if(last.has(r.motif)&&id<=50)total+=id<=20?20000:600;
    if(id<41&&r.features.some(f=>f.length>2))total+=10000;
    if(id<25&&r.difficulty==='Super Hard')total+=10000;
    total+=(ranks.get(r)-targets[i])**2/18+Math.max(0,18-gap);
    last.set(r.motif,id);
  }
  return total;
}
let best=cost();
for(let t=0;t<70000;t++){
  const pick=()=>movable[Math.floor(random()*movable.length)];
  const a=pick(),b=pick();
  [order[a],order[b]]=[order[b],order[a]];
  const next=cost();
  if(next<=best||random()<Math.exp((best-next)/(80*(1-t/70000)**4)))best=next;
  else [order[a],order[b]]=[order[b],order[a]];
}
const keys=order.map(r=>r.key);
const file='catalogue/variety.js';
if(process.argv.includes('--build'))require('fs').writeFileSync(file,'const balancedRoute='+JSON.stringify(keys,null,2)+';\n');
assert.deepEqual(new Function(read(file)+';return balancedRoute')(),keys);
assert.deepEqual([...keys].sort(),[...legacy].sort());
assert.equal(new Set(keys).size,142);
const names=first.concat(order.map(r=>r.motif));
const gaps=names.flatMap((n,i)=>{const j=names.indexOf(n,i+1);return j<0?[]:[j-i-1]});
assert(Math.min(...gaps)>=8);
assert.equal(new Set(names.slice(0,20)).size,20);
assert(new Set(names.slice(0,50)).size>=45);
const changes=new Function(read('catalogue/variety-stages.js')+';return varietyStages')();
const introductions=['ice','doors','gates','key','ribbon','rainbow','shift'];
for(const [i,r] of order.entries()){
  const phases=changes[r.key]?[[changes[r.key]],[changes[r.key]]]:r.features;
  for(const features of phases){
    if(i<7)assert.deepEqual(features,[introductions[i]]);
    assert(features.length<=(i<14?1:i<35?2:3));
  }
}
console.log(names.slice(0,20).join(', '));
console.log('distinct first 50',new Set(names.slice(0,50)).size,'minimum intervening',Math.min(...gaps),'turtles',names.flatMap((n,i)=>n==='Sea Turtle'?[i+1]:[]));
for(const [a,b] of [[6,20],[21,50],[51,100],[101,147]]){
  const slice=order.slice(a-6,b-5);
  const avg=k=>Math.round(slice.reduce((n,r)=>n+r[k],0)/slice.length);
  console.log(a,b,['Introductory','Easy','Moderate','Hard','Super Hard'].map(d=>slice.filter(r=>r.difficulty===d).length),avg('gems'),avg('selections'));
}
for(const [i,r] of order.slice(0,16).entries())console.log(i+6,r.key,r.gems,r.features);
