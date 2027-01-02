// The opening designs predate catalogue keys. Their variants share one family.
function skipFamily(entry){
  if(entry.id<=5)return ['','daisy','crescent-moon','dragonfly','blooming-tulip','butterfly'][entry.id];
  if(entry.catalogId==='daisy-original')return 'daisy';
  return entry.catalogId.replace(/-\d+$/,'');
}

// Drain the original route first, then rotate deferred boards FIFO. Never
// archive the shared ledger, the revision, or the queue inside its own items.
function nextBoard(current,entry,defer){
  const {wallet,claims,revision,highestLevel,routeVersion,later=[],reviewing,parked,...board}=current;
  const waiting=later.slice();
  const following=!reviewing&&playableRoute().find(e=>e.id>entry.id);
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
  if(!themedPreview||!writer||!paused||snapshot?.won||snapshot?.parked)return;
  const dialog=$('skipDialog');
  const family=skipFamily(entry);
  const free=wallet.skippedFamilies?.includes(family);
  const current=snapshot??freshBoard(activeRealm);
  const last=!current.later?.length&&(current.reviewing||!playableRoute().some(e=>e.id>entry.id));
  $('skipPolicy').textContent=last
    ? 'This is the last mosaic here. It will stay paused until you choose to return.'
    : 'Your progress stays saved. This mosaic will return after the regular mosaics in this realm.';
  $('skipCost').textContent=free?'You already paid for this design. Skip again for free.'
    :'Pay once for this design. All variants, phases and realms are included.';
  $('skipBalance').textContent=free?'':'Available · '+wallet.coins+' Golden Gems · '+wallet.crystals+' Rare Gems';
  $('skipError').textContent=!free&&wallet.coins<100&&wallet.crystals<1?'Not enough gems to skip.':'';
  const expected=revision;
  for(const [id,payment,disabled] of [['skipGold','coins',wallet.coins<100],['skipRare','crystals',wallet.crystals<1],['skipFree','free',false]]){
    const button=$(id);
    button.hidden=(payment==='free')!==Boolean(free);
    button.disabled=disabled;
    button.onclick=()=>{
      if(!dialog.open||button.hidden||button.disabled)return;
      if(expected!==revision){dialog.close();showPanel('conflict');return}
      let saved;
      try{
        const next=nextBoard(current,entry,true);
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
