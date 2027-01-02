// Hand-tuned alternatives after evaluating candidate splits. Exact replay
// remains mandatory after either capacity or lane adjustments.
const {read}=require('./runtime.cjs');
const assess=require('./choices.cjs');
const lines=read(process.argv[3]).split('\n');
for(const [key,id,m,count,rows] of [['daisy-5',1,0,8,99],['daisy-5',1,1,0,2],['mermaid-4',53,0,2,2],['mermaid-4',53,1,8,99],['crystal-geode-5',62,1,1,99]]){
 const q=JSON.parse(lines.find(s=>s.startsWith(key+' '+m+' ')).split(' ')[2]);
 const plan=q.flatMap(([c,n],k)=>k<count&&(id===1||n>=30)?[[c,Math.floor(n/2)],[c,Math.ceil(n/2)]]:[[c,n]]);
 const lanes=plan.map((_,k)=>k<rows*4?k%4:k%2);
 const policies=id===62?['visible','scan']:['rotate','visible','balance','small','scan'];
 const result=assess(key,id,m,plan,lanes,policies);
 if(!result||result.paths<2)throw Error(key+' '+m);
 console.log(key,m,JSON.stringify({plan,lanes,result}));
}
