const fs=require('fs');
const patterns=JSON.parse(fs.readFileSync('catalogue/patterns.js','utf8').split('sourcePatterns=')[1]);
function groups(p){
  // Separate gameplay map, never rewrite either source grid. Small accents
  // share their closest available logical dye, as on the onboarding boards.
  const rgb=hex=>hex.slice(1).match(/../g).map(s=>parseInt(s,16));
  const bases=p.ribbonCounts.flatMap((n,i)=>n>=10?[i]:[]);
  const remap=p.colors.map((hex,i)=>{
    const dist=j=>rgb(p.colors[j]).reduce((d,v,k)=>d+(v-rgb(hex)[k])**2,0);
    return String(bases.indexOf(bases.slice().sort((a,b)=>dist(a)-dist(b))[0]));
  });
  return {bases,remap};
}
const quarantine=require('./quarantine.json');
if(require.main===module)for(const [key,reason] of Object.entries(quarantine)){
  if(reason.includes('disconnected'))continue;
  const p=patterns[key],{remap}=groups(p);
  const grid=p.rows.flatMap(r=>r.split(' ').map(t=>t==='..'?'.':remap[+t[0]])).join('');
  const h=p.rows.length,w=grid.length/h;
  console.log(key,w,h,p.seed[1]*w+p.seed[0],grid);
}
module.exports=groups;
