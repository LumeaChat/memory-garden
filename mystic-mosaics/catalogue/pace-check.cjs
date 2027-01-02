// Verify the frozen v3 sequence against the actual artwork queues and stage table.
const assert=require('node:assert/strict');
const {read,patterns}=require('./runtime.cjs');
const load=(file,expr)=>new Function(read('catalogue/'+file+'.js')+';return '+expr)();
const base=load('variety','balancedRoute'),plans=load('manifest','cataloguePlans');
const stages=load('stages','stagePlans'),changes=load('variety-stages','varietyStages');
const tiers=['Introductory','Easy','Moderate','Hard','Super Hard'];
const rows=base.map(key=>{
  const daisy=key==='daisy-5',p=patterns[key];
  const phases=daisy?load('intro-plans','openingQueues[0]').map(q=>q.plan):plans[key].plans;
  const features=changes[key]?[[changes[key]],[changes[key]]]:stages[daisy?'daisy-original':key];
  const gems=phases[0].reduce((n,v)=>n+v[1],0);
  const selections=phases.reduce((s,q,i)=>s+q.length+Number(features[i].includes('rainbow')),0);
  const mechanics=features.reduce((s,f)=>s+f.length,0);
  const tier=tiers.indexOf(daisy?'Introductory':p.difficulty);
  return {key,motif:p.name.split(' · ')[0],gems,selections,mechanics,tier,
    work:gems+selections*18+mechanics*90,triple:features.some(f=>f.length>2)};
});
const first=['Daisy','Crescent Moon','Dragonfly','Blooming Tulip','Butterfly'];
const order=rows.slice();
const light=new Set([21,31,41,51,61,71,81,91,101,111,121,131,141]);
const tough=new Set([29,36,40,45,49,53,57,60,64,67,70,73,76,79,83,86,90,93,96,99,102,104,107,110,113,115,118,120,123,125,128,130,133,135,137,140,142,144,147]);
for(const i of [33,55,88])tough.add(i);
const fixed=new Map([21,41,61,81,101,121,32,92,144].map((id,i)=>[id,'sea-turtle-'+(i+2)]));
const movable=[];
for(let id=21;id<=147;id++){
  if(!fixed.has(id)){movable.push(id-6);continue}
  const j=order.findIndex(r=>r.key===fixed.get(id));
  [order[id-6],order[j]]=[order[j],order[id-6]];
}
let seed=817;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
function cost(){
  let score=0,prev=0;
  const seen=new Map(first.map((m,i)=>[m,i+1]));
  for(const [i,r] of order.entries()){
    const id=i+6,last=seen.get(r.motif);
    seen.set(r.motif,id);
    if(id<=20)continue;
    if(id-last<9||id<41&&r.triple)score+=1e6;
    if(id<=50&&last)score+=5000;
    if((r.tier<3)!==light.has(id))score+=30000;
    if((r.tier===4)!==tough.has(id))score+=10000;
    // Follow a peak with a lower combined workload where possible.
    const target=tough.has(id)?3200+id*19:light.has(id)?1500:
      tough.has(id-1)?2150:2400+id*6;
    score+=((target-r.work)/170)**2+Math.max(0,prev+r.work-8350)/10;
    prev=r.work;
  }
  return score;
}
let value=cost();
for(let n=0;n<110000;n++){
  const pick=()=>movable[Math.floor(random()*movable.length)];
  const a=pick(),b=pick();
  [order[a],order[b]]=[order[b],order[a]];
  const next=cost();
  if(next<=value||random()<Math.exp((value-next)/(2500*(1-n/110000)**6)))value=next;
  else [order[a],order[b]]=[order[b],order[a]];
}
const keys=order.map(r=>r.key);
const names=first.concat(order.map(r=>r.motif));
const gaps=names.flatMap((m,i)=>{const j=names.indexOf(m,i+1);return j<0?[]:[j-i-1]});
console.log('min intervening',Math.min(...gaps),'distinct first 50',new Set(names.slice(0,50)).size);
for(const [a,b] of [[6,20],[21,50],[51,100],[101,147]]){
  const band=order.slice(a-6,b-5);
  const avg=k=>+(band.reduce((n,r)=>n+r[k],0)/band.length).toFixed(1);
  console.log(a,b,tiers.map((_,t)=>band.filter(r=>r.tier===t).length),avg('gems'),avg('selections'),avg('mechanics'));
}
console.log('lighter',order.flatMap((r,i)=>r.tier<3?[i+6]:[]),'peaks',order.flatMap((r,i)=>r.tier===4?[i+6]:[]));
assert.deepEqual(keys.slice().sort(),base.slice().sort());
assert.equal(new Set(keys).size,142);
assert.deepEqual(keys.slice(0,15),base.slice(0,15));
assert(Math.min(...gaps)>=8);
assert(order.slice(15).every((r,i)=>(r.tier<3)===light.has(i+21)&&(r.tier===4)===tough.has(i+21)));
assert(order.every((r,i)=>r.tier!==4||order[i-1]?.tier!==4));
assert(new Set(names.slice(0,50)).size>=45);
assert(!order.slice(0,35).some(r=>r.triple));
if(process.argv.includes('--build'))require('fs').writeFileSync('catalogue/pace.js','const pacedRoute='+JSON.stringify(keys,null,2)+';\n');
assert.deepEqual(keys,load('pace','pacedRoute'));
