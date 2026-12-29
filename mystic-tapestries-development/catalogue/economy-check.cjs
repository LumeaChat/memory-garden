const assert=require('node:assert/strict');
const fs=require('node:fs');
const {welcome,settle,trade,hiddenTile}=new Function(fs.readFileSync('economy.js','utf8')+';return MosaicEconomy')();
const initial=welcome();
function stage(w,n,difficulty,options){
  return settle(w,{id:String(n),number:n,difficulty,inventory:w.inventory,...options});
}
for(const [d,rate] of Object.entries({Easy:15,Moderate:25,Normal:25,Hard:40,'Super Hard':100,Introductory:15})){
  const s=stage(initial,1,d,{shatter:true});
  assert.equal(s.coins,200+rate);
  assert.deepEqual(stage(s,1,d,{shatter:true}),s);
  const r=stage(s,1,d,{restore:true});
  assert.equal(r.coins,210+2*rate);
  assert.equal(r.crystals,Number(d==='Super Hard'));
  assert.deepEqual(stage(r,1,d,{restore:true}),r);
}
for(const phase of ['shatter','restore']){
  let w=initial;
  for(const k of ['shatter','restore']){
    if(k===phase)w=stage(w,1,'Super Hard',{inventory:{...w.inventory,blast:1}});
    w=stage(JSON.parse(JSON.stringify(w)),1,'Super Hard',{[k]:true});
  }
  assert.equal(w.crystals,0);
  assert.equal(w.coins,410);
}
let w=initial;
for(let i=1;i<=20;i++){
  w=stage(w,i,'Easy',{shatter:true});
  w=stage(w,i,'Easy',{restore:true});
  assert.equal(w.crystals,Number(i>=5)+Math.floor(i/10));
}
const found=stage(w,21,'Hard',{found:true});
assert.equal(found.crystals,w.crystals+1);
assert.deepEqual(stage(found,21,'Hard',{found:true}),found);
assert.equal(hiddenTile('1',[2,3]),hiddenTile('1',[2,3]));
const rare=trade(initial,'crystal');
assert.equal(rare.coins,0);
assert.deepEqual(trade(rare,'coins'),initial);
const pair=trade(rare,'pair',['lift','blast']);
assert.equal(pair.coins,0);
assert.equal(pair.crystals,0);
assert.deepEqual(pair.inventory,{lift:7,recall:2,carpet:2,blast:7});
assert.throws(()=>trade(rare,'pair',['lift','lift']));
assert.throws(()=>trade(rare,'buy',['lift']));
assert.throws(()=>trade(initial,'coins'));
assert.throws(()=>trade(pair,'pair',['lift','blast']));
for(const [k,cost] of Object.entries({lift:50,recall:50,carpet:100,blast:100})){
  const after=trade(initial,'buy',[k]);
  assert.equal(after.coins,200-cost);
  assert.equal(after.inventory[k],3);
}
// Direct Restore is possible only through the developer selector.
assert.throws(()=>stage(initial,5,'Normal',{restore:true}));
const restoreFirst=stage(initial,5,'Normal',{restore:true,testStage:true});
assert.equal(restoreFirst.coins,225);
assert.equal(restoreFirst.crystals,0);
assert.deepEqual(stage(restoreFirst,5,'Normal',{restore:true,testStage:true}),restoreFirst);
const both=stage(restoreFirst,5,'Normal',{shatter:true,testStage:true});
assert.equal(both.coins,260);
assert.equal(both.crystals,1);
for(const phase of ['shatter','restore']){
  assert.deepEqual(stage(both,5,'Normal',{[phase]:true,testStage:true}),both);
}
console.log('Economy checks passed');
