// Keep both Daisies, with stable artwork keys. Existing saves finish on the
// board they started, including the former 18th level and its reward slot.
// A journey owns its sequence, including checkpoints before the next phase
// starts. Never map the numeric cursor of a previous journey onto a new order.
const varietyPreview=developerTest&&!obstacleTest&&trialQuery.get('variety')==='1';
const pacePreview=developerTest&&!obstacleTest&&trialQuery.get('pace')==='1';
const campaignSaveKey='mtDevelopmentJourney1'+(developerTest?'Test'+obstacleTest:'Player')+
  (pacePreview?'Pace3':varietyPreview?'Variety2':'');
function savedRoute(){
  if(obstacleTest||trialQuery.get('relaxed')&&developerTest)return 1;
  try{
    const saved=JSON.parse(localStorage.getItem(campaignSaveKey)||'null');
    if(!saved)return varietyPreview&&!pacePreview?2:3;
    return [2,3].includes(saved.routeVersion)?saved.routeVersion:1;
  }catch{return 1}
}
const routeVersion=savedRoute();
const journeyLevels=campaign.slice(0,5);
for(const key of routeVersion===3?pacedRoute:routeVersion===2?balancedRoute:catalogueRoute){
  journeyLevels.push({...sourcePatterns[key],id:journeyLevels.length+1,catalogId:key,source:key});
}
const formerDaisy=journeyLevels.find(e=>e.catalogId==='daisy-5');
if(!obstacleTest){
  journeyLevels[0]={...formerDaisy,id:1};
  journeyLevels[formerDaisy.id-1]={...campaign[0],id:formerDaisy.id,catalogId:'daisy-original'};
}
// Also cover the original opening entry used when resuming older saves.
for(const entry of [...journeyLevels,campaign[0],formerDaisy])entry.relaxed=true;
// Single-design sandbox. Never mutate the campaign entry or combine trials.
const trialKey=developerTest&&!obstacleTest?trialQuery.get('relaxed'):null;
const trialSource=trialKey&&Object.hasOwn(relaxedPlans,trialKey)
  ? journeyLevels.find(e=>e.catalogId===trialKey):null;
const relaxedEntry=trialSource?{...trialSource,relaxed:true}:null;
function levelForSave(snapshot){
  if(relaxedEntry)return !snapshot||snapshot.catalogId===trialKey?relaxedEntry:null;
  if(snapshot?.catalogId==='daisy-5'&&snapshot.id===formerDaisy.id)return formerDaisy;
  if(snapshot?.catalogId)return journeyLevels.find(e=>e.catalogId===snapshot.catalogId);
  if(snapshot?.id===1&&!snapshot.unstarted)return campaign[0];
  const id=snapshot?.id??1;
  if(Number.isInteger(id)&&id>=1&&id<=5)return journeyLevels[id-1];
}
function rewardSlot(entry){
  if(entry.id===1)return 1;
  if(entry.catalogId==='daisy-original')return 'daisy-5';
  return entry.catalogId||entry.id;
}
function cataloguePalette(entry){
  if(entry.catalogId==='daisy-original')return {...mosaicPalettes[0],
    plans:openingQueues[0].map(q=>q.plan),lanes:openingQueues[0].map(q=>q.lanes)};
  const {bases,remap,plans,lanes}=cataloguePlans[entry.catalogId];
  const map=designRows(entry).flat().map(token=>token==='..'?'.':remap[+token[0]]).join('');
  const schedule=entry===relaxedEntry?relaxedPlans[entry.catalogId]:{plans,lanes};
  return {map,names:bases.map(i=>entry.names[i]),...schedule};
}
