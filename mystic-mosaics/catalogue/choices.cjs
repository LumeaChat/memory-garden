const {read,simulate,patterns}=require('./runtime.cjs');
const {evaluate}=require('./play.cjs');
const {plans}=require('./batches.cjs');
function assess(key,id,m,plan,lanes,policies,relaxed=true,automatic=relaxed){
 const p=patterns[key],v=plans[key];
 const d=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?null:v.remap[+t[0]]));
 const h=p.rows.length,w=d.length/h,seed=p.seed[1]*w+p.seed[0],cache=new Map();
 const run=(policy,first)=>simulate({id,catalogId:key,relaxed},d,w,h,seed,v.bases.length,{st:!!m,plan,lanes,cache,first,policy,evaluate:evaluate.toString()});
 const stats={},wins=new Set();
 if(!run('known',0).win)return null;
 for(const policy of policies){
  stats[policy]='';
  for(let i=0;i<4;i++){
   const r=run(policy,i);if(r.win)wins.add(r.path);
   stats[policy]+=r.win?'W':'-';
  }
 }
 return {...stats,paths:wins.size,starts:new Set([...wins].map(p=>p[0])).size};
}
module.exports=assess;
