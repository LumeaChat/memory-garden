const fs=require('fs');
const patterns=JSON.parse(fs.readFileSync('catalogue/patterns.js','utf8').split('sourcePatterns=')[1]);
function groups(p){
  // New admissions must preserve every logical colour independently.
  const bases=p.colors.map((_,i)=>i),remap=bases.map(String);
  return {bases,remap};
}
const quarantine=require('./quarantine.json');
if(require.main===module)for(const [key,reason] of Object.entries(quarantine)){

  const p=patterns[key],{remap}=groups(p);
  const grid=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?'.':remap[+t[0]])).join('');
  const h=p.rows.length,w=grid.length/h;
  console.log(key,w,h,p.seed[1]*w+p.seed[0],grid+':'+({Easy:30,Moderate:50,Hard:75,'Super Hard':100})[p.difficulty]);
}
module.exports=groups;
