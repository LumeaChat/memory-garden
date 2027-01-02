// Focused rule checks from the development game directory.
const assert=require('node:assert/strict');
const {read,simulate}=require('./runtime.cjs');
const src=read('boosters.js');
const rules=src.slice(src.indexOf('function magicBlock'),src.indexOf('const magicMenu'));
const fits=new Function(rules+';return barrierTurnsFit')();
const gates=[{type:'g',closed:false},{type:'d',closed:true}];
assert(fits([[1,2],[3]],gates));
assert(!fits([[1],[2,3]],gates));
assert(fits([[1],[2,3],[4]],gates));
function check({st}){
  const keyFlight=null,epoch=1,paused=false,won=false;
  const spoolLabel=h=>h.c,magicUnlocked=()=>true;
  mode=st?'weave':'unravel';
  done=design.map(()=>false);cells=design.slice();
  active=[];reserved=new Set();remaining=design.length;
  const make=()=>({c:'0',cap:4,n:4});
  queue=[[make(),make()],[make(),make()],[],[]];
  doors=[{type:'d',closed:false},{type:'g',closed:true}];
  const before=JSON.stringify([queue,doors,done,cells]);
  const lift=magicMoves('lift'),carpet=magicMoves('carpet');
  if(lift.length!==1||lift[0].row!==1||lift[0].lane!==0||carpet.length!==1||carpet[0].slot!==4)return false;
  if(magicMoves('blast').length)return false;
  if(before!==JSON.stringify([queue,doors,done,cells]))return false;
  keyReleased=false;
  if(magicMoves('carpet').length)return false;
  queue[0][0].ice=1;
  queue[0][1].key='0';
  if(magicMoves('blast').length||magicMoves('lift').length)return false;
  reserved.add(0);
  if(!magicBlock())return false;
  reserved.clear();doors[0].type='s';
  if(!magicBlock())return false;
  doors=[];queue[0][0].picks=[0];
  return !!magicBlock();
}
for(const st of [false,true]){
  const evaluate=check.toString().replace('  mode=',rules+'  mode=');
  assert(simulate({id:6,relaxed:true},Array(16).fill('0'),4,4,5,1,{st,evaluate}));
}


// Exercise the actual planner independently of animation and the modal.
const vm=require('node:vm');
for(const mode of ['unravel','weave']){
  const positions=Array.from({length:100},(_,i)=>i);
  const design=positions.map(i=>String(i%2));
  const cup=(c,n)=>({c,n,cap:n});
  const hand=cup('0',2),deep=cup('1',50);
  const state={mode,positions,design,columns:10,remaining:100,done:positions.map(()=>false),
    cells:design.slice(),active:[hand],queue:[[cup('0',48),deep],[],[],[]],doors:[],
    epoch:1,paused:false,won:false,keyFlight:null,landingEpoch:null,finishTicket:null,
    reserved:new Set(),enchantedLock:h=>!!h.key,gemShades:positions.map(i=>String(i%4)),importedShades:null};
  vm.runInNewContext(read('blast.js'),state);
  const area=()=>state.blastPlan('area',44);
  assert.equal(area().length,30);
  assert.equal(new Set(area().map(t=>t.i)).size,30);
  assert.equal(area().filter(t=>t.h===hand).length,2);
  assert(area().some(t=>t.h===deep));
  const colour=state.blastPlan('colour',44);
  assert.equal(colour.length,25);
  assert(colour.every(t=>t.i%4===0));
  state.reserved.add(4);
  assert.equal(area().length,0);
  state.reserved.clear();
  state.queue[2].push({picks:[44],n:1,cap:1});
  assert.equal(area().length,0);
  state.queue[0][0].n--;
  assert(!area().some(t=>t.i===44));
  state.doors=[{type:'s'}];
  assert(area().every(t=>t.h===hand));
}
console.log('Booster rules passed in both phases');
