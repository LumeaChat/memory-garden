// Run from mystic-mosaics. Verify each supported saved catalogue order.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {read,patterns}=require('./runtime.cjs');
const scripts=['manifest','variety','pace','loader'].map(name=>read('catalogue/'+name+'.js')).join('\n');
const load=new Function('sourcePatterns','localStorage',`
  const campaign=Array.from({length:5},(_,i)=>({id:i+1}));
  const developerTest=true,obstacleTest='',trialQuery=new URLSearchParams();
  ${scripts}
  ${read('economy.js')}
  ${read('treasures.js')}
  return {realmRoutes,rewardSlot,MosaicEconomy,MosaicTreasures};
`);
const positions=[2,4,6,8,10,12,14,16,18];
const legacy=['tree-of-life-4','tropical-parrot-4','owl-3','unicorn-5','royal-crown-2','sea-turtle-9'];
for(const routeVersion of [1,2,3]){
  const {realmRoutes,rewardSlot,MosaicEconomy:e,MosaicTreasures:t}=load(patterns,
    {getItem:()=>JSON.stringify({routeVersion})});
  assert.equal(t.bySlot.size,24);
  assert.equal(new Set(t.items.map(item=>item.src)).size,24);
  const old=[];
  let wallet={...e.welcome(),found:['prior-unrelated']};
  for(const [realm,route] of Object.entries(realmRoutes)){
    let count=0;
    for(const entry of route){
      const id=String(rewardSlot(entry));
      const prior=e.hiddenTile(id,positions);
      if(prior>=0)old.push(id);
      const item=t.bySlot.get(id);
      if(!item)continue;
      count++;
      assert.equal(item.realm,realm);
      const png=fs.readFileSync(item.src);
      assert.equal(png.readUInt32BE(16),816);
      assert.equal(png.readUInt32BE(20),816);
      assert.equal(png[25],6); // RGBA
      const tile=e.hiddenTile(id,positions,true);
      assert(positions.includes(tile));
      if(prior>=0)assert.equal(tile,prior);
      const cells=Array(19).fill(1);
      assert(!t.discovery(wallet,id,positions,cells));
      cells[tile]=null;
      for(const field of ['completed','shattered','found']){
        const existing={...e.welcome(),[field]:[id]};
        assert(t.collected(existing,id));
        assert(!t.discovery(existing,id,positions,cells));
      }
      const settle=w=>e.settle(w,{id,inventory:w.inventory,found:t.discovery(w,id,positions,cells)});
      assert(t.discovery(wallet,id,positions,cells));
      wallet=settle(wallet);
      assert.deepEqual(settle(wallet),wallet);
    }
    assert.equal(count,6);
  }
  assert.deepEqual(old.sort(),legacy.slice().sort());
  assert.equal(wallet.crystals,24);
  assert.equal(wallet.coins,200);
  assert(wallet.found.includes('prior-unrelated'));
  assert.deepEqual(wallet.completed,[]);
}
console.log('24 mapped assets, legacy tiles and reward checks passed on all routes.');
