// Run from mystic-mosaics. No browser storage or real account is involved.
const assert=require('node:assert/strict');
const read=file=>require('node:fs').readFileSync(file,'utf8');
const levels=[{id:6,catalogId:'sea-turtle-1'},{id:21,catalogId:'sea-turtle-2'}];
const {skipFamily,nextBoard,MosaicEconomy:e}=new Function('playableRoute','levelForSave',
  read('economy.js')+'\n'+read('skip.js')+'\nreturn {skipFamily,nextBoard,MosaicEconomy}')(
    ()=>levels,board=>levels.find(entry=>entry.id===board.id));

assert.equal(skipFamily(levels[0]),skipFamily(levels[1]));
assert.equal(skipFamily({id:1,catalogId:'daisy-5'}),skipFamily({id:100,catalogId:'daisy-original'}));
const wallet=e.welcome();
assert.throws(()=>e.skip(wallet,'sea-turtle','crystals'));
assert.throws(()=>e.skip(wallet,'sea-turtle','free'));
assert.throws(()=>e.skip({...wallet,coins:99},'sea-turtle','coins'));
const earned=e.settle(wallet,{id:'sea-turtle-1',inventory:wallet.inventory,shatter:true,found:true,difficulty:'Moderate'});
for(const payment of ['coins','crystals']){
  const paid=e.skip(earned,skipFamily(levels[0]),payment);
  assert.deepEqual(paid,{...earned,coins:payment==='coins'?125:225,
    crystals:payment==='crystals'?0:1,skippedFamilies:['sea-turtle']});
  assert.deepEqual(e.skip(paid,skipFamily(levels[1]),'free'),paid);
  assert.throws(()=>e.skip(paid,'sea-turtle',payment));
  assert.deepEqual(e.settle(paid,{id:'sea-turtle-1',inventory:paid.inventory,
    shatter:true,found:true,difficulty:'Moderate'}),paid);
}
assert.equal(earned.skippedFamilies,undefined);
const first={...levels[0],mode:'weave',mosaic:true,changed:[2,4],pending:[[0,1]],queue:[[1]],remaining:15};
const second=nextBoard({...first,wallet:earned,revision:8,claims:[1]},levels[0],true);
assert.deepEqual(second.later,[first]);
const returned=nextBoard(second,levels[1],true);
assert.equal(returned.mode,'weave');
assert.deepEqual(returned.pending,first.pending);
assert.equal(returned.later.length,1);
const rotated=nextBoard(returned,levels[0],true);
assert.equal(rotated.id,21);
assert.deepEqual(rotated.later,[first]);
const last=nextBoard({...rotated,won:true},levels[1],false);
assert.equal(last.id,6);
assert.equal(nextBoard(last,levels[0],true).parked,true);
assert.equal(nextBoard({...last,won:true},levels[0],false),null);
console.log('Skip payment, receipt, family and reoffer checks passed.');
