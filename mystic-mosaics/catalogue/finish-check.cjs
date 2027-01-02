const assert=require('node:assert/strict');
const {simulate}=require('./runtime.cjs');
function probe({n,used,locked,block,st}){
 remaining=n+used;
 active=[];reserved=new Set();mode=st?'weave':'unravel';
 cells=design.slice();done=design.map(()=>false);
 keyReleased=!locked;
 if(locked)keyRegion.push(0);
 const vessel=()=>({c:'0',n:1,cap:1});
 for(let i=0;i<used;i++)active.push(vessel());
 for(let i=0;i<n;i++)queue[i%4].push(vessel());
 if(block==='carpet')active[0].slot=4;
 const first=queue[0][0];
 if(block==='later')Object.assign(queue[1][0],{key:'0',c:'1'});
 if(block==='ice')first.ice=1;
 if(block==='seal')first.key='0';
 if(block==='bothOpen')doors.push({type:'d',closed:false},{type:'g',closed:false});
 if(block==='gate')doors.push({type:'g',closed:true});
 if(block==='door')doors.push({type:'d',closed:true});
 if(block==='wrong')first.c='1';
 if(block==='capacity')first.n++;
 if(block==='working')active.forEach((h,i)=>{
   h.working=true;h.pending=i;reserved.add(i);
 });
 if(block==='pending')reserved.add(0);
 if(block==='rainbow')first.picks=[0];
 if(block==='hidden')queue[0].push(queue[1].shift());
 const snapshot=()=>JSON.stringify([active,cells,done,doors,queue]);
 const before=snapshot(),order=finishBatch();
 if(order.length&&order.length!==n)throw Error("Partial finish");
 if(before!==snapshot())throw Error('Live state changed');
 return order[0]??-1;
}
for(const st of [true,false]){
 function test(n,used=0,locked=false,block){
   const grid=Array(n+used).fill('0');
   if(block==='later')grid[1]='1';
   return simulate({id:53,relaxed:true},grid,grid.length,1,0,2,{n,used,locked,block,st,evaluate:probe.toString()});
 }
 for(let n=1;n<=4;n++)assert.equal(test(n),n===4?0:-1);
 assert.equal(test(2,2,false,'later'),-1);
 assert.equal(test(2,2,false,'bothOpen'),-1);
 for(let used=1;used<=3;used++)assert.equal(test(4-used,used,false,'working'),0);
 assert.equal(test(2,1,false,'working'),-1);
 assert.equal(test(3,1),0);
 assert.equal(test(4,1),-1);
 assert.equal(test(4,1,false,'carpet'),0);
 assert.equal(test(3,1,false,'carpet'),-1);
 assert.equal(test(2,3,false,'carpet'),0);
 assert.equal(test(5),-1);
 assert.equal(test(4,0,true),-1);
 assert.equal(test(3,0,true),0);
 assert.equal(test(3,1,true),-1);
 assert.equal(test(2,2,false,'hidden'),0);
 assert.equal(test(2,3,false,'hidden'),-1);
 for(const b of ['gate','door','ice','seal','wrong','capacity','pending','rainbow'])
   assert.equal(test(1,3,false,b),-1,b);
 for(const b of ['gate','door','ice'])assert.equal(test(2,2,false,b),1,b);
}
console.log('Finish guard tests passed in both phases');
