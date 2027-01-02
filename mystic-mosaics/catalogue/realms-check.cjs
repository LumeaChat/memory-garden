// Run from mystic-mosaics. Use the actual loader and the existing queue replay.
const assert=require('node:assert/strict');
const {read,patterns,replay}=require('./runtime.cjs');
const scripts=['manifest','variety','pace','loader'].map(name=>read('catalogue/'+name+'.js')).join('\n');
const load=new Function('sourcePatterns','localStorage','developerTest',`
  const campaign=Array.from({length:5},(_,i)=>({id:i+1}));
  const obstacleTest='',trialQuery=new URLSearchParams();
  ${scripts}
  return {journeyLevels,realmRoutes,realmFamilies,rewardSlot,levelForSave,cataloguePlans,playableRoute};
`);
for(const routeVersion of [1,2,3]){
  const storage={getItem:()=>JSON.stringify({routeVersion})};
  const {journeyLevels,realmRoutes,realmFamilies,rewardSlot,levelForSave,cataloguePlans}=load(patterns,storage,true);
  const routes=Object.values(realmRoutes);
  assert.deepEqual(routes.map(a=>a.length),[45,34,38,30]);
  assert.equal(new Set(routes.flat().map(e=>String(rewardSlot(e)))).size,147);
  assert.deepEqual(routes.flat().sort((a,b)=>a.id-b.id),journeyLevels);
  for(const entry of journeyLevels){
    assert.equal(levelForSave(entry),entry);
    if(entry.id>5&&entry.catalogId!=='daisy-original'){
      const family=entry.catalogId.replace(/-\d+$/,'');
      assert.equal(Object.values(realmFamilies).filter(names=>names.split(' ').includes(family)).length,1);
    }
  }
  assert.equal(load(patterns,storage,false).playableRoute().length,147);
  if(routeVersion===3){
    for(const key of ['woodland-leaf-3','phoenix-3','enchanted-heart-3','sea-turtle-1']){
      assert.deepEqual(replay(key,cataloguePlans[key]),[true,true],key);
    }
  }
}
console.log('Realm partitions, save identities and sample phase replays passed.');
