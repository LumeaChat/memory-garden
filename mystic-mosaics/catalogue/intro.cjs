const {opening,run,measure}=require('./play.cjs');
const rows=[];
for(const [i,p] of opening.entries())for(const [m,base] of p.plans.entries()){
 const before=measure(i,m,{plan:base});
 console.log(i,m,'before',JSON.stringify(before));
 let best=-1,choice;
 for(const [split,rows4,width] of (i===0?[[8,5,4],[2,5,4]]:[[3,3,2],[3,2,2],[3,1,2],[5,2,3],[8,3,2],[99,2,2],[99,5,4],[4,1,3],[1,2,2]])){
   const plan=base.flatMap(([c,n],k)=>k<split&&n>=20?[[c,10],[c,n-10]]:[[c,n]]);
   const lanes=plan.map((_,k)=>k<4*rows4?k:(k-4*rows4)%width).map(k=>k%4);
   const trial={plan,lanes};
   if(!run(i,m,{...trial,policy:'known'}).win)continue;
   const after=measure(i,m,trial);
   const score=after.starts*3+after.paths+[after.rotate,after.small,after.balance].join('').split('W').length;
   console.log(i,m,split,rows4,width,score,JSON.stringify(after));
   if(score>best){best=score;choice={i,m,split,rows4,width,before,after,plan,lanes}}
 }
 if(!choice)throw Error('No verified plan');
 rows.push(choice);
}
const queues=opening.map((p,i)=>rows.filter(r=>r.i===i).map(({plan,lanes})=>({plan,lanes})));
require('fs').writeFileSync('catalogue/intro-plans.js','const openingQueues='+JSON.stringify(queues)+';\n');
