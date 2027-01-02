// Feed search output on stdin. Retains the old route as an immutable prefix.
const {patterns,read,replay,invalid}=require('./runtime.cjs');
const groups=require('./input.cjs'),fs=require('fs');
const [route,plans]=new Function(read('catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
const quarantine=require('./quarantine.json');
const candidates={};
for(const line of read(0).trim().split('\n')){
 const [key,m,json]=line.split(' ');
 if(!quarantine[key]||(invalid[key]&&!invalid[key].includes("disconnected")))throw Error(key);
 (candidates[key]??={...groups(patterns[key]),plans:[[],[]]}).plans[m]=JSON.parse(json);
}
for(const k of Object.keys(quarantine))if(!candidates[k])throw Error(k);
const result={};
for(const [key,p] of Object.entries(candidates)){
 const missing=['Shatter','Restore'].filter((_,m)=>!p.plans[m].length);
 if(patterns[key].ribbonCounts.some(n=>n>0&&n<10))result[key]='Fewer than ten gems in a source colour';
 else if(missing.length)result[key]='No plan found for '+missing.join(' and ');
 else result[key]=replay(key,p).every(Boolean)?'verified':'Replay failed';
 console.log(key,result[key]);
 if(result[key]!=='verified')quarantine[key]=result[key];
}
const motif=k=>patterns[k].name.split(' · ')[0];
const pending=Object.keys(result).filter(k=>result[k]==='verified');
while(pending.length){
 pending.sort((a,b)=>pending.filter(k=>motif(k)===motif(b)).length-pending.filter(k=>motif(k)===motif(a)).length);
 const i=pending.findIndex(k=>motif(k)!==motif(route.at(-1)));
 if(i<0)throw Error('Repeated motif');
 const [k]=pending.splice(i,1);
 route.push(k);plans[k]=candidates[k];delete quarantine[k];
}
fs.writeFileSync('catalogue/manifest.js','const catalogueRoute='+JSON.stringify(route)+';\nconst cataloguePlans={\n'+route.map(k=>JSON.stringify(k)+':'+JSON.stringify(plans[k])).join(',\n')+'\n};\n');
fs.writeFileSync('catalogue/quarantine.json',JSON.stringify(quarantine,null,2)+'\n');
