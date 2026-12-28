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
  const lift=magicMoves('lift'),carpet=magicMoves('carpet'),hits=magicMoves('blast')[0].hits;
  if(lift.length!==1||lift[0].row!==1||lift[0].lane!==0||carpet.length!==1||carpet[0].slot!==4)return false;
  if(new Set(hits.map(x=>x.i)).size!==3||hits.some(x=>x.h!==queue[0][0]))return false;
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
console.log('Booster rules passed in both phases');
