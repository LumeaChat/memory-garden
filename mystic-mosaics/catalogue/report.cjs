const {opening,measure,run}=require('./play.cjs');
const {read}=require('./runtime.cjs');
const queues=new Function(read('catalogue/intro-plans.js')+';return openingQueues')();
const totals=[0,0,0,0];
for(const [i,p] of opening.entries())for(const [m,plan] of p.plans.entries()){
 const line=[i+1,m?'Restore':'Shatter'];
 for(const [j,trial] of [{plan},queues[i][m]].entries()){
   if(!run(i,m,{...trial,policy:'known'}).win)throw Error('Replay failed');
   const r=measure(i,m,trial);
   const {visible}=measure(i,m,trial,['visible']);
   const lost=(r.rotate+r.small+r.balance).split('-').length-1;
   totals[j]+=lost;totals[j+2]+=visible.split('-').length-1;
   line.push(r.rotate,r.small,r.balance,r.paths,r.starts,lost,visible);
 }
 console.log(line.join(' '));
}
console.log('Stalls /120 before, after and holdout stalls /40 before, after:',...totals);
