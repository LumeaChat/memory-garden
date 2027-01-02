// node catalogue/validate-batches.cjs baseline.js candidates.txt
const {read,replay,patterns}=require('./runtime.cjs');
const {plans,repetitive}=require('./batches.cjs');
for(const row of read(process.argv[3]).trim().split('\n')){
 const [k,m,s]=row.split(' '),candidate=JSON.parse(s),p=plans[k],old=p.plans[m];
 if(!repetitive(old))continue;
 const take=candidate.length>0&&candidate.length<old.length&&!repetitive(candidate);
 const chosen=take?candidate:old;
 const trial={...p,plans:m==='1'?[[],chosen]:[chosen]};
 if(!replay(k,trial)[+m])throw Error(k+' '+m);
 console.log(k,m,take?'changed':'retained',JSON.stringify(chosen));
}
