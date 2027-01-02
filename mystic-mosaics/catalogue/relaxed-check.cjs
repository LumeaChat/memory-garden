const assert=require('node:assert/strict');
const {simulate,read,replay}=require('./runtime.cjs');
// A horizontal bridge between two gems, then a ring with one gap.
function check({scenario}){
 const hand={c:'1'};
 if(scenario==='bridge')return scheduleUnravel(design,[hand],[]).map(m=>m[1]);
 const board=design.map((_,i)=>i!==1&&i!==4);
 if(scenario==='gap')return scheduleStitch(board,[hand],[]).map(m=>m[1]);
 board[1]=true;
 if(scenario==='center')return scheduleStitch(board,[{c:'2'}],[]).map(m=>m[1]);
 if(scenario==='reserved')return scheduleStitch(board,[{c:'2'},{c:'2'}],[4]).length;
 if(scenario==='unique')return scheduleStitch(board,[{c:'2'},{c:'2'}],[]).length;
 return scheduleStitch(board.map(()=>false),[{c:'2'}],[]).length;
}
function probe(scenario,relaxed){
 const d=scenario==='bridge'?[null,null,null,'0','1','0',null,null,null]:['0','1','0','0','2','0','0','0','0'];
 return simulate({id:53,catalogId:'probe',relaxed},d,3,3,0,3,{scenario,evaluate:check.toString()});
}
for(const [test,i] of [['bridge',4],['gap',1]]){
 assert.deepEqual(probe(test,false),[]);
 assert.deepEqual(probe(test,true),[i]);
}
assert.deepEqual(probe('center',true),[4]);
assert.equal(probe('reserved',true),0);
assert.equal(probe('unique',true),1);
assert.equal(probe('seed',true),0);
console.log('Relaxed rule checks passed');

const {plans}=require('./batches.cjs');
const trial=new Function(read('catalogue/relaxed-plans.js')+';return relaxedPlans')();
assert.deepEqual(Object.keys(trial).sort(),['daisy-5','mermaid-4']);
for(const [key,v] of Object.entries(trial)){
 assert.deepEqual(replay(key,{...plans[key],...v},true),[true,true]);
 for(const m of [0,1])assert.deepEqual(v.lanes[m],plans[key].lanes[m].slice(0,v.plans[m].length));
}
console.log('Trial queues and lane sequences verified');
