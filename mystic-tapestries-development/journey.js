// The player preview and the developer sandbox never share saves or rewards.
const lastPreviewLevel=5;
const inPreview=entry=>Number.isInteger(entry.id)&&entry.id>=1&&entry.id<=lastPreviewLevel;
const journeyKey='mtDevelopmentJourney1'+(developerTest?'Test':'Player');
let journeyClaims=[], paused=false, savedRound, revision=0;
const panel=$('journey');

function readJourney(){
  return JSON.parse(localStorage.getItem(journeyKey)||'null');
}
function checkpoint(){
  if(paused)return false;
  // A move commits only when consume updates both board and vessel. Keep pending
  // targets in reservation order, without serialising animation objects.
  const snapshot={
    revision:revision+1,id:level.id,mode,won,claims:journeyClaims,
    mosaic:mosaicTest,remaining,queue,
    active:active.map(({c,n,cap,slot})=>({c,n,cap,slot})),
    pending:[...reserved].map(i=>[active.find(h=>h.pending===i).slot,i]),
    changed:positions.filter(i=>mode==='weave'?done[i]:cells[i]===null)
  };
  savedRound=snapshot;
  try{
    if((readJourney()?.revision??0)!==revision){
      paused=true;
      resetWorkspaces();
      showPanel('conflict');
      return false;
    }
    localStorage.setItem(journeyKey,JSON.stringify(snapshot));
    revision++;
    return true;
  }catch{
    $('status').textContent='Saving unavailable. Keep this page open.';
    return false;
  }
}
function beginPhase(entry,phase,snapshot=null){
  panel.close();
  paused=false;
  level=entry;
  mode=phase;
  $('modeLabel').textContent=phase==='weave'?'Restore':'Shatter';
  startLevel();
  if(!snapshot){checkpoint();return}
  queue=snapshot.queue;
  active=snapshot.active;
  remaining=snapshot.remaining;
  won=snapshot.won;
  for(const i of snapshot.changed){
    const tile=$('picture').children[i];
    if(mode==='weave'){
      done[i]=true;
      tile.innerHTML=stitch(target[i],i,shapes[i],silkColors);
    }else{
      cells[i]=null;
      tile.classList.add('gone');
    }
  }
  updateRemaining();
  for(const [slot,i] of snapshot.pending){
    beginStitch(active.find(h=>h.slot===slot),i,epoch,mode==='weave');
  }
  render();
  if(won)showPanel('complete');
  else pump();
}
function resumeJourney(snapshot){
  revision=snapshot.revision;
  journeyClaims=snapshot.claims;
  mosaicTest=snapshot.mosaic;
  beginPhase(campaign[snapshot.id-1],snapshot.mode,snapshot);
}
function showPanel(kind,note=''){
  for(const id of ['settingsDialog','howDialog','profileDialog'])$(id)?.close();
  const complete=kind==='complete', end=complete&&level.id===lastPreviewLevel;
  $('journeyTitle').textContent=complete?(end?'End of preview':'Level '+level.id+' complete'):
    kind==='saved'?'Progress saved':kind==='conflict'?'Progress changed in another tab':
    kind==='error'?'Could not save':'No moves left';
  $('journeyNote').textContent=note || (end?'You completed all five preview levels.':
    complete?'Mosaic restored.':kind==='failed'?'Retry this phase with a fresh queue.':
    kind==='error'?'Keep this page open and check browser storage.':
    kind==='conflict'?'Reload the latest saved progress.':$('designTitle').parentElement.textContent);
  $('advance').hidden=!complete||end;
  $('continueGame').hidden=complete;
  $('continueGame').textContent=kind==='failed'?'Retry Phase':kind==='conflict'?'Reload':'Resume';
  $('continueGame').onclick=()=>{
    if(kind==='conflict')return location.reload();
    if(kind==='failed')beginPhase(level,mode);
    else resumeJourney(savedRound);
  };
  $('restartMosaic').hidden=!complete;
  $('saveExit').hidden=!complete&&kind!=='failed';
  $('testLevels').hidden=!developerTest||kind==='conflict';
  if(!panel.open)panel.showModal();
}
function finishJourneyLevel(){
  const first=!developerTest&&!journeyClaims.includes(level.id);
  if(first)journeyClaims.push(level.id);
  reward();
  updateRemaining();
  render();
  if($('devFinishLevel'))$('devFinishLevel').disabled=true;
  const stored=checkpoint();
  if(paused)return;
  const token=epoch;
  function complete(){
    if(token!==epoch||paused)return;
    const message=first?'+1 Golden Thread.':'';
    showPanel('complete',[(level.id===lastPreviewLevel?'All five preview levels complete.':''),message,
      stored?'':'Save unavailable. Keep this page open.'].filter(Boolean).join(' '));
  }
  // Existing awakenings hide their Skip button on finish, skip or interruption.
  try{celebrate()}catch(error){
    console.error('Restore animation failed',error);
    stopAwakening();
    complete();
    return;
  }
  if($('skipMagic').hidden)return complete();
  const watcher=new MutationObserver(()=>{
    if(!$('skipMagic').hidden)return;
    watcher.disconnect();
    complete();
  });
  watcher.observe($('skipMagic'),{attributes:true,attributeFilter:['hidden']});
}
function saveExit(){
  if(paused)return;
  const stored=checkpoint();
  if(paused)return;
  paused=true;
  resetWorkspaces();
  reserved.clear();
  showPanel(stored?'saved':'error');
}
panel.oncancel=e=>e.preventDefault();
$('advance').onclick=()=>{
  if(won&&mode==='weave'&&level.id<lastPreviewLevel)beginPhase(campaign[level.id],'unravel');
};
$('exit').onclick=$('saveExit').onclick=saveExit;
$('restartMosaic').onclick=()=>beginPhase(level,'unravel');
$('reset').textContent='Restart Mosaic';
$('reset').onclick=()=>{$('settingsDialog').close();beginPhase(level,'unravel')};
const retry=document.createElement('button');
retry.textContent='Retry Phase';
retry.onclick=()=>{$('settingsDialog').close();beginPhase(level,mode)};
$('reset').before(retry);
$('chooseLevels').hidden=$('changeMode').hidden=!developerTest;
if(developerTest){
  function openTests(levels){
    if(!paused){
      checkpoint();
      if(paused)return;
      paused=true;
      resetWorkspaces();
      reserved.clear();
    }
    panel.close();
    $('settingsDialog').close();
    if(levels)showLevels();
    else $('setup').showModal();
  }
  $('testLevels').onclick=$('changeMode').onclick=()=>openTests(false);
  $('chooseLevels').onclick=()=>openTests(true);
  $('changeMode').textContent='Developer tests';
  $('setup').oncancel=e=>e.preventDefault();
  $('resume').hidden=false;
  $('resume').onclick=()=>location.reload();
}
// A restored browser history entry must not revive an earlier level.
window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  try{
    if(readJourney()?.revision!==revision)location.reload();
  }catch{}
});
let initial;
try{initial=readJourney()}catch{}
if(initial&&inPreview(initial))resumeJourney(initial);
else beginPhase(campaign[0],'unravel');
