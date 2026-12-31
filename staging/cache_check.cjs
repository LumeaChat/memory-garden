// Execute the retirement worker with synthetic CacheStorage, never a real profile.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const events={},names=new Set(['memory-garden-v3','memory-garden-v2','lumea','other']);
let retired=false;
vm.runInNewContext(fs.readFileSync('staging/launch/sw.js','utf8'),{
  self:{
    addEventListener:(name,fn)=>events[name]=fn,
    clients:{claim:async()=>{}},skipWaiting:()=>{},
    registration:{unregister:async()=>{retired=true}}
  },
  caches:{keys:async()=>[...names],delete:async key=>names.delete(key)}
});
(async()=>{
  let done;
  events.activate({waitUntil:value=>done=value});
  await done;
  assert.deepEqual([...names],['lumea','other']);
  assert.ok(retired&&!events.fetch);
  // A changed catalogue needs an explicit replay-boundary review.
  for(const [source,key] of [['pace','pacedRoute'],['manifest','catalogueRoute'],['variety','balancedRoute']]){
    const script=fs.readFileSync('mystic-tapestries-development/catalogue/'+source+'.js','utf8');
    assert.equal(vm.runInNewContext(script+';'+key+'.length')+5,147);
  }
  console.log('Legacy cache isolation and all three replay boundaries passed');
})();
