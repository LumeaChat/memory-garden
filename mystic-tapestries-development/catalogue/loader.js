// Display numbers are positional. Saves and reward claims use permanent keys.
const journeyLevels=campaign.slice(0,5);
for(const key of catalogueRoute){
  journeyLevels.push({...sourcePatterns[key],id:journeyLevels.length+1,catalogId:key,source:key});
}
function levelForSave(snapshot){
  if(snapshot?.catalogId)return journeyLevels.find(e=>e.catalogId===snapshot.catalogId);
  const id=snapshot?.id??1;
  if(Number.isInteger(id)&&id>=1&&id<=5)return journeyLevels[id-1];
}
function cataloguePalette(entry){
  const {bases,remap,plans}=cataloguePlans[entry.catalogId];
  const map=designRows(entry).flat().map(token=>token==='..'?'.':remap[+token[0]]).join('');
  return {map,names:bases.map(i=>entry.names[i]),plans};
}
