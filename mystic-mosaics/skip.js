// The opening designs predate catalogue keys. Their variants share one family.
function skipFamily(entry){
  if(entry.id<=5)return ['','daisy','crescent-moon','dragonfly','blooming-tulip','butterfly'][entry.id];
  if(entry.catalogId==='daisy-original')return 'daisy';
  return entry.catalogId.replace(/-\d+$/,'');
}

// Drain the original route first, then rotate deferred boards FIFO. Never
// archive the shared ledger, the revision, or the queue inside its own items.
function nextBoard(current,entry,defer){
  const {wallet:boardWallet,claims,revision,highestLevel,routeVersion,later=[],reviewing,parked,...board}=current;
  const waiting=later.slice();
  const following=!reviewing&&playableRoute().find(e=>e.id>entry.id);
  if(defer&&!following&&!waiting.length){
    const alternative=playableRoute().find(e=>skipFamily(e)!==skipFamily(entry)&&!wallet.completed.includes(String(rewardSlot(e))));
    if(!alternative)return null;
    return {id:alternative.id,catalogId:alternative.catalogId,mode:'unravel',unstarted:true,won:false,mosaic:board.mosaic,changed:[],later:[board],reviewing:true};
  }
  if(defer)waiting.push(board);
  if(following){
    return {id:following.id,catalogId:following.catalogId,mode:'unravel',
      unstarted:true,won:false,mosaic:board.mosaic,changed:[],later:waiting};
  }
  if(!waiting.length)return null;
  const next=waiting.shift();
  if(!levelForSave(next))throw Error('Unknown deferred mosaic.');
  return {...next,later:waiting,reviewing:true,parked:defer&&!waiting.length};
}

function offerSkip(snapshot,entry){
  if(!themedPreview||!writer||!paused||snapshot?.won)return;
  const dialog=$('skipDialog');
  const family=skipFamily(entry);
  const free=wallet.skippedFamilies?.includes(family);
  const current=snapshot??freshBoard(activeRealm);
  $('skipPolicy').textContent='Skip completing this mosaic for now. Your progress will be saved.';
  $('skipCost').textContent=free?"You've already paid to skip this design."
    :'Pay once to skip this design. Future skips of this design are free.';
  $('skipBalance').textContent=free?'':'Available · '+wallet.coins+' Golden Gems · '+wallet.crystals+' Rare Gems';
  $('skipError').textContent=!free&&wallet.coins<100&&wallet.crystals<1?'Not enough gems to skip.':'';
  const available=nextBoard(current,entry,true);
  if(!available){
    $('skipPolicy').textContent='There is no other unfinished mosaic available in this realm. You can choose another realm without paying.';
    $('skipCost').textContent='No gems will be spent.';
  }
  const expected=revision;
  for(const [id,payment,disabled] of [['skipGold','coins',wallet.coins<100],['skipRare','crystals',wallet.crystals<1],['skipFree','free',false]]){
    const button=$(id);
    button.hidden=(payment==='free')!==Boolean(free);
    button.disabled=disabled||!available;
    button.onclick=()=>{
      if(!dialog.open||button.hidden||button.disabled)return;
      if(expected!==revision){dialog.close();showPanel('conflict');return}
      let saved;
      try{
        const next=nextBoard(current,entry,true);
        if(!next)throw Error('No other mosaic available. No gems were spent.');
        saved={...next,wallet:MosaicEconomy.skip(wallet,family,payment),
          claims:journeyClaims.slice(),highestLevel,routeVersion,revision:revision+1};
      }catch(error){$('skipError').textContent=error.message;return}
      if(!storeJourney(saved)){
        if(panel.open)dialog.close();
        else $('skipError').textContent='Could not save. No gems were spent.';
        return;
      }
      dialog.close();
      savedRound=saved;
      showHome(saved);
    };
  }
  $('skipCancel').onclick=()=>dialog.close();
  dialog.showModal();
}
