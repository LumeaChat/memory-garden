// Fixed comparison sample. node catalogue/sample.cjs baseline.js
const {route,plans}=require('./batches.cjs');
const {read,patterns}=require('./runtime.cjs');
const now=new Function(read('catalogue/manifest.js')+';return cataloguePlans')();
const assess=require('./choices.cjs');
for(const key of ['sea-turtle-1','enchanted-heart-3','seashell-3','daisy-5','mermaid-4','crystal-geode-5']){
 for(const m of [0,1])for(const v of [plans[key],now[key]]){
  const id=key==='daisy-5'?1:route.indexOf(key)+6;
  const r=assess(key,id,m,v.plans[m],v.lanes?.[m],['rotate','scan','capacity'],v===now[key]);
  if(!r)throw Error(key);
  console.log(key,m,v===now[key]?'new':'old',r.rotate,r.scan,r.capacity,r.paths,r.starts);
 }
}
