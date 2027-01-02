// The player preview and the developer sandbox never share saves or rewards.

const inPreview=entry=>Boolean(entry.id&&levelForSave(entry));
const journeyKey=relaxedEntry?'mtRelaxed1:'+trialKey:campaignSaveKey;
let journeyClaims=[], paused=false, savedRound, revision=0;
const panel=$('journey');

function readRecord(){
  return JSON.parse(localStorage.getItem(journeyKey)||'null');
}
// Keep the legacy forest board at the root. Other boards contain only
// phase state. The wallet, receipts, revision and lock belong to the root.
function freshBoard(realm){
  const entry=realmRoutes[realm][0];
  return {id:entry.id,catalogId:entry.catalogId,unstarted:true,mode:'unravel',
    changed:[],mosaic:true,won:false};
}
function readJourney(record=readRecord(),realm=activeRealm){
  if(!themedPreview||!record)return record;
  const {realmBoards={},selectedRealm,wallet,revision,highestLevel,claims,routeVersion,...forest}=record;
  const board=realm==='forest'?forest:realmBoards[realm]??freshBoard(realm);
  return {...board,wallet,revision,highestLevel,claims:claims??[],routeVersion};
}
function packJourney(record,snapshot,selectedRealm){
  if(!themedPreview)return snapshot;
  // Gameplay checkpoints replace the board but retain this realm’s route.
  const prior=readJourney(record);
  snapshot.later??=prior?.later??[];
  snapshot.reviewing??=prior?.reviewing??false;
  const {wallet,revision,highestLevel,claims,routeVersion,...board}=snapshot;
  const realmBoards={...record?.realmBoards};
  if(activeRealm!=='forest')realmBoards[activeRealm]=board;
  const forest=activeRealm==='forest'?board:readJourney(record,'forest');
  return {...forest,realmBoards,selectedRealm,wallet,revision,claims,routeVersion,
    highestLevel:Math.max(record?.highestLevel||0,highestLevel||0)};
}
function checkpoint(){
  if(paused)return false;
  // A move commits only when consume updates both board and vessel. Keep pending
  // targets in reservation order, without serialising animation objects.
  const snapshot={
    highestLevel,routeVersion,revision:revision+1,id:level.id,catalogId:level.catalogId,mode,won,claims:journeyClaims,
    stage:{version:1,features:stageFeatures,region:stageFeatures.includes('key')?keyRegion:null,
      released:keyReleased,pending:Boolean(keyFlight)},
    palette:adaptive?1:0,barriers:doors.map(d=>({...d})),
    mosaic:mosaicTest,remaining,queue,
    active:active.map(({c,n,cap,slot,picks,kind})=>({c,n,cap,slot,picks,kind})),
    pending:[...reserved].map(i=>[active.find(h=>h.pending===i).slot,i]),
    changed:positions.filter(i=>mode==='weave'?done[i]:cells[i]===null)
  };
  // During the empty-board flourish Shatter is finished, not the level.
  if(won&&mode==='unravel')Object.assign(snapshot,{
    mode:'weave',won:false,beginRestore:true,changed:[],active:[],pending:[],remaining:stitchCount
  });
  creditSnapshot(snapshot);
  savedRound=snapshot;
  return storeJourney(snapshot);
}
function storeJourney(snapshot,selectedRealm=activeRealm){
  try{
    const record=readRecord();
    if(!writer||(record?.revision??0)!==revision){
      paused=true;
      mosaicSound.leave();
      resetWorkspaces();
      showPanel('conflict');
      return false;
    }
    delete snapshot.charges;
    snapshot.wallet??=wallet;
    localStorage.setItem(journeyKey,JSON.stringify(packJourney(record,snapshot,selectedRealm)));
  }catch{
    $('status').textContent='Saving unavailable. Keep this page open.';
    return false;
  }
  revision++;
  const previous=wallet;
  wallet=snapshot.wallet;
  balances();
  const gold=wallet.coins-previous.coins,rare=wallet.crystals-previous.crystals;
  if((wallet.restoreFirst?.length||0)>(previous.restoreFirst?.length||0)||wallet.shattered.length>previous.shattered.length||wallet.completed.length>previous.completed.length||wallet.found.length>previous.found.length){
    const note=[gold>0?'+'+gold+' Golden Gems':'',rare>0?'+'+rare+' Rare Gem'+(rare>1?'s':''):''].filter(Boolean).join(' · ');
    const item=themedPreview&&wallet.found.length>previous.found.length&&MosaicTreasures.bySlot.get(wallet.found.at(-1));
    if(item)revealTreasure(item,note);
    else if(note)notifyAward((wallet.found.length>previous.found.length?'Hidden treasure! ':'')+note);
  }
  return true;
}
function beginPhase(entry,phase,snapshot=null){
  panel.close();
  $('specialNotice').close();
  $('confirmRestart').close();
  retry.hidden=$('reset').hidden=false;
  $('home').hidden=true;
  document.querySelector('main').hidden=false;
  mosaicBoard.append($('picture'));
  paused=false;
  mosaicSound.enter();
  level=entry;
  mode=phase;
  resetCharges(snapshot);
  $('modeLabel').textContent=phase==='weave'?'Restore':'Shatter';
  startLevel(snapshot);
  if(!snapshot){checkpoint();if(!paused)teachStage();return}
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
  if(snapshot.stage?.pending&&stageFeatures.includes('key')&&!won)updateDockKey(true,false);
  render();
  if(won)showHome(snapshot);
  else if(!remaining)finishRound(mode==='weave',false);
  else pump();
}
function resumeJourney(snapshot){
  revision=snapshot.revision;
  journeyClaims=snapshot.claims;
  mosaicTest=snapshot.mosaic;
  beginPhase(levelForSave(snapshot),snapshot.mode,snapshot.beginRestore?null:snapshot);
}
function showPanel(kind,note=''){
  $('magicMenu').close();
  $('magicRescue').hidden=kind!=='failed';
  for(const id of ['settingsDialog','howDialog','profileDialog','confirmRestart'])$(id)?.close();
  $('journeyTitle').textContent=kind==='conflict'?'Progress changed in another tab':
    kind==='error'?'Could not save':'No moves left';
  $('journeyNote').textContent=note || (kind==='failed'?'Retry this phase with a fresh queue.':
    kind==='error'?'Keep this page open and check browser storage.':'Reload the latest saved progress.');
  $('continueGame').textContent=kind==='failed'?'Retry Phase':kind==='conflict'?'Reload':'Resume';
  $('continueGame').onclick=()=>{
    if(kind==='conflict')return location.reload();
    if(kind==='failed')beginPhase(level,mode);
    else if(!$('home').hidden)panel.close();
    else resumeJourney(savedRound);
  };
  $('saveExit').hidden=kind!=='failed';
  $('testLevels').hidden=!developerTest||kind==='conflict';
  if(!panel.open)panel.showModal();
}
// A phase can advance only after its receipt and inventory are durable.
function saveCompletion(advance){
  if(checkpoint()){advance();return}
  if(paused)return;
  showPanel('error','Your reward is not saved yet. Retry before continuing.');
  $('continueGame').textContent='Retry save';
  $('continueGame').onclick=()=>{
    panel.close();
    saveCompletion(advance);
  };
}
function finishJourneyLevel(){
  const first=!developerTest&&!journeyClaims.includes(rewardSlot(level));
  if(first)journeyClaims.push(rewardSlot(level));
  reward();
  updateRemaining();
  render();
  if($('devFinishLevel'))$('devFinishLevel').disabled=true;
  saveCompletion(()=>{
    const effect=restoreEndings[Math.floor(Math.random()*restoreEndings.length)];
    finishWithMagic(effect,()=>{
      resetWorkspaces();
      showHome(savedRound,'',first);
    });
  });
}
function saveExit(){
  if(paused)return;
  const stored=checkpoint();
  if(paused)return;
  paused=true;
  mosaicSound.leave();
  resetWorkspaces();
  reserved.clear();
  if(stored)showHome(savedRound);
  else showPanel('error');
}
panel.oncancel=e=>e.preventDefault();
$('exit').onclick=$('saveExit').onclick=saveExit;
function confirmRestart(action){
  $('approveRestart').onclick=()=>{
    $('confirmRestart').close();
    action();
  };
  $('confirmRestart').showModal();
}
$('cancelRestart').onclick=()=>$('confirmRestart').close();
$('reset').textContent='Restart Mosaic';
$('reset').onclick=()=>confirmRestart(()=>{$('settingsDialog').close();beginPhase(level,'unravel')});
const retry=document.createElement('button');
retry.textContent='Retry Phase';
retry.onclick=()=>{$('settingsDialog').close();beginPhase(level,mode)};
$('reset').before(retry);
$('chooseLevels').hidden=$('changeMode').hidden=!developerTest;
if(developerTest){
  addObstacleTests();
  function openTests(levels){
    if(!paused){
      checkpoint();
      if(paused)return;
      paused=true;
      mosaicSound.leave();
      resetWorkspaces();
      reserved.clear();
    }
    panel.close();
    $('settingsDialog').close();
    if(levels)showLevels();
    else $('setup').showModal();
  }
  $('homeTests').hidden=false;
  const testHub=document.createElement('a');
  testHub.id='developerHubReturn';testHub.textContent='‹ Test area';
  testHub.href=new URL('../preview-500/launch-candidate/developer.html',location.href).href;
  testHub.style.cssText='position:absolute;top:4px;left:8px;z-index:20;display:inline-flex;align-items:center;min-height:28px;padding:3px 8px;font:normal 12px/1.2 system-ui;color:#fff0ce;background:#39271c;border:1px solid #bca77b;border-radius:8px;text-decoration:none;white-space:nowrap;';
  $('homeTests').after(testHub);
  $('homeTests').onclick=$('testLevels').onclick=$('changeMode').onclick=()=>openTests(false);
  $('chooseLevels').onclick=()=>openTests(true);
  $('changeMode').textContent='Developer tests';
  $('setup').oncancel=e=>e.preventDefault();
  $('resume').hidden=false;
  $('resume').textContent='Return to homepage';
  $('resume').onclick=()=>location.reload();
}
// A restored browser history entry must not revive an earlier level.
window.addEventListener('pageshow',event=>{
  if(!event.persisted)return;
  try{
    if(readJourney()?.revision!==revision)location.reload();
  }catch{}
});
// Only committed changes are displayed. Pending moves belong to resumeJourney.
function showHome(snapshot,feedback='',earned=false){
  for(const id of ['settingsDialog','howDialog','profileDialog','confirmRestart'])$(id)?.close();
  paused=true;
  mosaicSound.leave(earned||!!snapshot?.won);
  panel.close();
  document.querySelector('main').hidden=true;
  retry.hidden=$('reset').hidden=true;
  $('home').hidden=false;
  const entry=levelForSave(snapshot);
  if(snapshot){
    journeyClaims=snapshot.claims.slice();
    mosaicTest=snapshot.mosaic;
  }
  loadDesign(entry,snapshot);
  const changed=new Set(snapshot?.changed);
  reward();
  const restoring=snapshot?.mode==='weave';
  const picture=$('picture');
  $('homeBoard').append(picture);
  fitArtwork();
  picture.setAttribute('aria-label',entry.name+' mosaic');
  picture.innerHTML=design.map((c,i)=>{
    const visible=c!==null && (restoring===changed.has(i));
    const placeholder=restoring&&c!==null&&!visible;
    return '<div class="tile'+(visible||placeholder?'':' gone')+'">'+
      (visible?stitch(c,i,shapes[i],silkColors):placeholder?blank(i):'')+'</div>';
  }).join('');
  // Even a legacy board outside this theme finishes in place.
  const advance=themedPreview&&snapshot?.won?nextBoard(snapshot,entry,false):null;
  const following=themedPreview?advance:playableRoute().find(candidate=>candidate.id>entry.id);
  const end=snapshot?.won&&(relaxedEntry||!following);
  const completed=Boolean(snapshot?.won);
  const unstarted=Boolean(snapshot?.unstarted);
  $('home').classList.toggle('completed',completed);
  $('homeLevel').textContent=$('homeLevel').getAttribute('aria-label')||(entry.name+(completed?' Complete':''));
  if(document.getElementById('realmMenu'))labelRealm($('homeLevel').getAttribute('aria-label')||$('homeLevel').textContent);
  const message=end?'End of preview':completed?'Mosaic restored':snapshot?'Welcome back':'Welcome';
  $('welcome').textContent=[message,feedback].filter(Boolean).join(' · ');
  highestLevel=Math.max(snapshot?.highestLevel||0,entry.id);
  $('homePlay').hidden=Boolean(end);
  $('homePlay').textContent=!snapshot?'Shatter Mosaic':completed?'Next Mosaic':
    unstarted?'Shatter Mosaic':!restoring?'Resume Shatter':
    changed.size||snapshot.active.length?'Resume Restore':'Restore Mosaic';
  $('homeSkip').hidden=!themedPreview||completed;
  $('homeSkip').onclick=()=>offerSkip(snapshot,entry);
  if(snapshot?.parked)$('homePlay').textContent='Return to '+(restoring?'Restore':'Shatter');
  if(advance?.reviewing)$('homePlay').textContent='Return to skipped mosaic';
  $('homeSave').hidden=!completed&&!unstarted;
  $('homeSave').onclick=()=>{
    const saved={...snapshot,routeVersion,revision:revision+1};
    if(storeJourney(saved))showHome(saved,'Saved');
    else if(!panel.open)showPanel('error');
  };
  function proceed(restart){
    try{
      if((readJourney()?.revision??0)!==revision)return showPanel('conflict');
    }catch{ $('welcome').textContent='Browser storage unavailable. Progress may not be saved.' }
    if(!snapshot||restart||unstarted)beginPhase(restart&&!relaxedEntry?journeyLevels[entry.id-1]:entry,'unravel');
    else if(completed){
      if(end)return;
      // Commit the new level before showing it. Its queue is created only on Start.
      const board=advance??{id:following.id,catalogId:following.catalogId,mode:'unravel',
        unstarted:true,won:false,mosaic:mosaicTest,changed:[]};
      const next={...board,highestLevel,routeVersion,revision:revision+1,claims:journeyClaims.slice()};
      if(storeJourney(next))showHome(next);
      else if(!panel.open)showPanel('error');
    }
    else resumeJourney(snapshot);
  }
  $('homePlay').onclick=()=>proceed(false);
  $('homeRestart').hidden=!snapshot||unstarted;
  $('homeRestart').onclick=()=>confirmRestart(()=>proceed(true));
  $('homeHelp').onclick=()=>$('howDialog').showModal();
}
// Realm navigation stays within Mystic Mosaics.
const realmMenu=document.createElement('dialog');
realmMenu.id='realmMenu';
realmMenu.className='setup-panel';
realmMenu.setAttribute('aria-labelledby','realmMenuTitle');
const realmArt=[
 ['forest','Enchanted Forest Realm','https://gcdn.picsart.com/picsart-mcp/13cc5e3c-ccd5-41bf-b54c-680c9dcdc6d1.jpeg'],
 ['celestial','Celestial Realm','https://gcdn.picsart.com/pipeline-output/180e22af-444c-488b-b7a0-9d6351d9503d.png'],
 ['crystal','Crystal Realm','https://gcdn.picsart.com/pipeline-output/2658a5b8-3dfd-48ed-9ad7-d797a6c76cf1.png'],
 ['waters','Mystic Waters Realm','https://gcdn.picsart.com/pipeline-output/6d1e5b48-608c-4c95-8a04-cb4f32aa210a.png']
];
realmMenu.innerHTML='<h2 id="realmMenuTitle">Mystic Realms</h2><div id="realmChoices" style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px"></div><form method="dialog"><button>Back</button></form>';
document.body.append(realmMenu);
const realmPlaque=$('homeLevel');
realmPlaque.style.cursor='pointer';
realmPlaque.setAttribute('role','button');
realmPlaque.setAttribute('tabindex','0');
realmPlaque.setAttribute('aria-haspopup','dialog');
realmPlaque.onclick=()=>realmMenu.showModal();
realmPlaque.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();realmMenu.showModal();}};
function labelRealm(name){
  realmPlaque.textContent=name.replace(/ Realm$/,'')+' ▾';
}
labelRealm(realmPlaque.getAttribute('aria-label'));
function selectRealmArt(realm){
  document.documentElement.style.setProperty('--realm-art','url("'+realm[2]+'")');
  $('homeLevel').setAttribute('aria-label',realm[1]);
  labelRealm(realm[1]);
  realmMenu.close();
}
function switchRealm(realm){
  const key=realm[0];
  if(!themedPreview||key===activeRealm)return selectRealmArt(realm);
  if(!writer||!paused||$('home').hidden)return;
  realmMenu.close();
  try{
    const record=readRecord();
    const current=readJourney(record)??{...freshBoard(activeRealm),claims:[]};
    const target=readJourney(record,key);
    if(target&&!levelForSave(target))throw Error('Unknown saved design');
    // Commit selection and current board together before changing the UI.
    if(!storeJourney({...current,highestLevel,routeVersion,revision:revision+1},key)){
      if(!panel.open)showPanel('error');
      return;
    }
    activeRealm=key;
    savedRound=readJourney();
    selectRealmArt(realm);
    showHome(savedRound);
  }catch{showPanel('conflict','Cannot read the saved realm. Reload to try again.')}
}
for(const realm of realmArt){
  if(!developerTest&&realm[0]!=='forest')continue;
  const button=document.createElement('button');
  button.textContent=realm[1];
  button.style.cssText='min-height:110px;width:100%;background:linear-gradient(0deg,#102b23d9,#102b2340),url("'+realm[2]+'") center/cover;color:#fff0ce';
  button.onclick=()=>switchRealm(realm);
  $('realmChoices').append(button);
}

// Mystic Games defaults to Memory Gardens. Its map has no view parameter.
for(const button of $('menunav').querySelectorAll('button')){
  button.onclick=()=>{
    if(!paused){
      saveExit();
      if($('home').hidden || panel.open)return;
    }
    const route=new URL('../preview-500/launch-candidate/index.html',location.href);
    const action=button.dataset.action;
    if(developerTest&&action==='shop')return openWallet();
    if(action==='home'){realmMenu.close();return;}
    if(action==='garden'){realmMenu.showModal();return;}
    route.searchParams.set('v','developer-area-1');
    route.searchParams.set('game','memory');
    if(action!=='garden')route.searchParams.set('view',action);
    if(developerTest)route.searchParams.set('dev','1');
    location.assign(route);
  };
}

if(developerTest){
  for(const [id,name] of Object.entries(endings))$('endingStyle').add(new Option(name,id));
  const options=new URLSearchParams(location.search);
  const effect=options.get('effect');
  if(Object.hasOwn(endings,effect)){
    const entry=journeyLevels.find(e=>e.id===Number(options.get('design')))||campaign[4];
    previewEnding(entry,effect);
  }
}

if(themedPreview)installTreasures();
walletStartup(()=>{
  const record=readRecord();
  if(themedPreview&&Object.hasOwn(realmRoutes,record?.selectedRealm)){
    activeRealm=record.selectedRealm;
    selectRealmArt(realmArt.find(([key])=>key===activeRealm));
  }
  const initial=readJourney(record);
  if(initial&&inPreview(initial))revision=initial.revision;
  wallet=migrateWallet(initial);
  showHome(initial&&inPreview(initial)?initial:null);
});
