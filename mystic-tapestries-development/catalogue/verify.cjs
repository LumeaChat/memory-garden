const {simulate,replay,read,patterns,invalid,rules}=require('./runtime.cjs');
const compare=new Function('columns','height','design',rules+`
const around=design.map((_,i)=>adjacent(i,true)),cardinal=design.map((_,i)=>adjacent(i,false));
const boundary=design.flatMap((_,i)=>cardinal[i].length<4?[i]:[]);
const positions=design.flatMap((c,i)=>c===null?[]:[i]);
for(const restore of [true,false]){
 const b=restore?design.map(()=>false):design.slice();
 for(let t=0;t<positions.length;t++){
  const exposure=exteriorExposure(b),cuts=cutTargets(b,restore),legal=[];
  for(const i of positions){
   if(restore?b[i]:b[i]===null||!exposure[i])continue;
   const safe=restore?keepsTargetsOpen(b,i):canPull(b,i,exposure);
   if(safe===Boolean(cuts[i]))throw Error('Cut mismatch '+[restore,i,t]);
   if(safe)legal.push(i);
  }
  if(!legal.length)break;
  b[legal[(t*73+columns*height)%legal.length]]=restore?true:null;
 }
}
`);
for(let w=2;w<=12;w++)for(let h=2;h<=12;h++){
 const design=Array.from({length:w*h},(_,i)=>i%w%2&&Math.floor(i/w)%2&&i%3?null:'0');
 compare(w,h,design);
}
console.log('121 differential checks passed');
const opening=new Function(read('palettes.js')+';return mosaicPalettes')();
const updated=new Function(read('catalogue/intro-plans.js')+';return openingQueues')();
for(const [i,p] of opening.entries()){
 const [columns,height,seed]=[[15,19,142],[34,34,594],[32,31,528],[33,31,545],[32,26,432]][i];
 const design=Array.from(p.map,x=>x==='.'?null:String(parseInt(x,36)));
 const checked=updated[i].map(({plan,lanes},m)=>simulate(i===0?{id:18,relaxed:true,catalogId:'daisy-original'}:{id:i+1,relaxed:true},design,columns,height,seed,p.names.length,{st:!!m,plan,lanes}));
 if(!checked.every(Boolean))throw Error('Opening level '+(i+1));
}
const [route,plans]=new Function(read('catalogue/manifest.js')+';return [catalogueRoute,cataloguePlans]')();
const quarantine=JSON.parse(read('catalogue/quarantine.json'));
const intro=['butterfly-5','dragonfly-5','blooming-tulip-5','crescent-moon-5'];
const keys=[...route,...intro,...Object.keys(quarantine)];
if(keys.length!==155||new Set(keys).size!==155||keys.some(k=>!patterns[k])||
   route.length!==Object.keys(plans).length)throw Error('Catalogue partition');
let previous='Butterfly';
for(const key of route){
  const motif=patterns[key].name.split(' · ')[0];
  if(motif===previous||(invalid[key]&&!invalid[key].includes("disconnected"))||plans[key].plans.length!==2)throw Error(key);
  previous=motif;
  if(!replay(key,plans[key]).every(Boolean))throw Error('Replay failed: '+key);
  console.log('Passed',key);
}
console.log('Shatter + Restore passed:',opening.length+route.length);
