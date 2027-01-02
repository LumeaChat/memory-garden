let wallet,writer=false;
const purse=$('purse');
function balances(){
  if(!wallet)return;
  $('gold').textContent=wallet.coins;
  $('rareTotal').textContent=wallet.crystals;
  $('purseTotals').textContent=wallet.coins+' Golden Gems · '+wallet.crystals+' Rare Gems';
}
let noticeTimer;
function notifyAward(message){
  const n=$('gemNotice');
  n.textContent=message;
  n.hidden=false;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>n.hidden=true,3200);
}
function creditSnapshot(snapshot){
  const id=String(rewardSlot(level));
  const shatter=mode==='unravel';
  const tile=themedPreview?-1:MosaicEconomy.hiddenTile(id,positions);
  const found=shatter&&(themedPreview?MosaicTreasures.discovery(wallet,id,positions,cells):
    tile>=0&&cells[tile]===null);
  const next=MosaicEconomy.settle(wallet,{id,number:level.id,difficulty:level.difficulty,
    testStage:developerTest,inventory:magicCharges,found,
    shatter:shatter&&won,restore:!shatter&&won});
  snapshot.wallet=next;
  return next;
}
function migrateWallet(snapshot){
  if(snapshot?.wallet)return MosaicEconomy.verify(snapshot.wallet);
  // Older developer saves have phase-local supplies, never player credit.
  if(developerTest)return MosaicEconomy.welcome();
  const claims=snapshot?.claims||[];
  const legacy=progress.unravel+progress.weave+Number(featherCleared.unravel)+Number(featherCleared.weave)+claims.length;
  const w=MosaicEconomy.welcome(claims,legacy);
  if(snapshot){
    const entry=levelForSave(snapshot);
    const id=String(rewardSlot(entry));
    // Legacy Restore saves prove the phase, but have no reliable usage history.
    if(snapshot.mode==='weave'&&!w.shattered.includes(id)){
      w.shattered.push(id);
      w.coins+=MosaicEconomy.rates[entry.difficulty];
    }
    if(snapshot.mode==='weave'||Object.values(snapshot.charges||{}).some(n=>n<2))w.used.push(id);
  }
  return w;
}
function walletStartup(start){
  if(developerTest&&!journeyKey.startsWith('mtDevelopmentJourney1Test')&&!journeyKey.startsWith('mtRelaxed1:'))
    throw Error('A separate test journey is required.');
  function boot(){
    writer=true;
    try{start()}catch{writer=false;showPanel('conflict','Cannot read the saved wallet. Reload to try again.')}
  }
  // Serialize all synchronous journey writes across same-origin tabs.
  if(!navigator.locks)return showPanel('conflict','Open this preview in a browser with Web Locks support.');
  navigator.locks.request(journeyKey,{ifAvailable:true},lock=>{
    if(!lock)return showPanel('conflict','Close the other mosaic tab, then reload to continue.');
    boot();
    return new Promise(resolve=>addEventListener('pagehide',()=>{writer=false;resolve()},{once:true}));
  }).catch(()=>showPanel('conflict','Wallet storage is unavailable. Reload to retry.'));
  addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
}
function walletOffer(action,picks,description){
  const approve=$('purseConfirm');
  const message=$('purseMessage');
  message.replaceChildren();
  const summary=document.createElement('div');
  summary.textContent=description;
  message.append(summary);
  let preview;
  try{
    preview=developerTest&&action==='fund'
      ?MosaicEconomy.verify({...wallet,coins:wallet.coins+500,crystals:wallet.crystals+3})
      :MosaicEconomy.trade(wallet,action,picks);
    const table=document.createElement('table');
    table.style.cssText='width:100%;margin:12px auto 0;border-collapse:collapse;font-size:.85em;text-align:right';
    const rows=[['','Golden Gems','Rare Gems'],['Current',wallet.coins,wallet.crystals],
      ['Cost',Math.max(0,wallet.coins-preview.coins),Math.max(0,wallet.crystals-preview.crystals)],
      ['Receive',Math.max(0,preview.coins-wallet.coins),Math.max(0,preview.crystals-wallet.crystals)],
      ['Remaining',preview.coins,preview.crystals]];
    rows.forEach((values,i)=>{
      const row=table.insertRow();
      values.forEach((value,j)=>{
        const cell=document.createElement(i===0||j===0?'th':'td');
        cell.textContent=value;
        cell.style.cssText='padding:5px 3px;'+(j===0?'text-align:left;':'')+(i===4?'font-weight:bold;border-top:1px solid currentColor;':'');
        row.append(cell);
      });
    });
    message.append(table);
  }catch(error){
    const note=document.createElement('div');
    note.textContent=error.message;
    message.append(note);
  }
  purse.scrollTop=0;
  $('purseChoices').hidden=true;
  $('purseBack').hidden=approve.hidden=false;
  approve.disabled=!preview;
  let confirmed=false;
  approve.onclick=()=>{
    if(confirmed||!purse.open||approve.hidden)return;
    confirmed=true;
    approve.hidden=true;
    try{
      if(picks.some(k=>!magicUnlocked(k)))throw Error('Booster locked.');
      const next=developerTest&&action==='fund'
        ?MosaicEconomy.verify({...wallet,coins:wallet.coins+500,crystals:wallet.crystals+3})
        :MosaicEconomy.trade(wallet,action,picks);
      const entry=relaxedEntry||journeyLevels[0];
      const old=readJourney()||{id:entry.id,catalogId:entry.catalogId,unstarted:true,claims:[],mode:'unravel',changed:[],mosaic:true,won:false};
      const saved={...old,wallet:next,routeVersion,revision:revision+1};
      if(!storeJourney(saved)){
        if(paused&&panel.open)purse.close();
        throw Error('Could not save. No exchange made.');
      }
      savedRound=saved;
      magicCharges={...wallet.inventory};
      drawSpells();
      if(!$('home').hidden)showHome(saved);
      const purchase=developerTest&&(action==='buy'||action==='pair');
      $('purseMessage').textContent=purchase?'Purchase saved.':action==='fund'?'Test funds added.':'Exchange saved.';
      $('purseBack').textContent=merchant?.visible?'Back to shop':'Back to wallet';
      if(merchant?.visible)$('purseBack').focus();
    }catch(error){$('purseMessage').textContent=error.message}
  };
}
function appendBoosterPair(choices,kinds,review){
  if(kinds.length>=2){
    const group=document.createElement('fieldset');group.dataset.shopSection='boosters';
    group.innerHTML='<legend>1 Rare Gem for 5 charges each of two boosters</legend>';
    const pair=document.createElement('button');
    pair.textContent='Review booster pair';
    pair.disabled=true;
    const selected=new Set();
    for(const k of kinds){
      const label=document.createElement('label'),input=document.createElement('input');
      input.type='checkbox';
      input.onchange=()=>{
        if(input.checked)selected.add(k);else selected.delete(k);
        pair.disabled=selected.size!==2;
      };
      label.append(input,' '+magicKinds[k][0]);group.append(label);
    }
    pair.onclick=()=>review('pair',[...selected],'1 Rare Gem → 5 charges each of '+[...selected].map(k=>magicKinds[k][0]).join(' and '));
    group.append(pair);choices.append(group);
  }else{
    const note=document.createElement('p');note.dataset.shopSection='boosters';
    note.textContent='Booster pairs become available after two boosters unlock.';
    choices.append(note);
  }
}
let shopTab='boosters';
function openWallet(){
  if(!wallet||!writer)return;
  balances();
  if(developerTest){
    merchant??=mosaicsShop();
    merchant.open();
    return;
  }
  const choices=$('purseChoices');
  choices.replaceChildren();
  choices.hidden=false;
  $('purseBack').hidden=$('purseConfirm').hidden=true;
  $('purseConfirm').disabled=false;
  $('purseBack').textContent='Cancel';
  $('purseMessage').textContent='1 Golden Gem = 1 Mystic Coin · 1 Rare Gem = 1 Rare Crystal';
  function offer(text,action,picks=[]){
    const b=document.createElement('button');
    b.type='button';b.textContent=text;b.dataset.shopSection=action==='buy'?'boosters':action==='fund'?'test':'exchange';
    b.onclick=()=>walletOffer(action,picks,text);
    choices.append(b);
    return b;
  }
  offer('200 Golden Gems → 1 Rare Gem','crystal');
  offer('1 Rare Gem → 200 Golden Gems','coins');
  const kinds=Object.keys(unlockAt).filter(magicUnlocked);
  for(const k of kinds){
    const button=offer('Buy 1 '+magicKinds[k][0]+' for '+MosaicEconomy.prices[k]+' Golden Gems?','buy',[k]);
    button.textContent=magicKinds[k][0];
    const owned=document.createElement('span');
    owned.className='owned';
    owned.textContent=MosaicEconomy.prices[k]+' gold · '+wallet.inventory[k]+' held';
    button.append(owned);
  }
  appendBoosterPair(choices,kinds,walletOffer);
  const tabs=document.createElement('nav');tabs.className='merchant-tabs';tabs.setAttribute('aria-label','Shop sections');
  const sections=[['boosters','Boosters'],['exchange','Exchange'],['unlocks','Unlocks'],['games','Games']];
  const info=document.createElement('p');info.className='merchant-info';choices.append(info);
  function select(id){
    shopTab=id;
    for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.tab===id));
    for(const el of choices.querySelectorAll('[data-shop-section]'))el.hidden=el.dataset.shopSection!==id&&el.dataset.shopSection!=='test';
    info.hidden=id==='boosters'||id==='exchange';
    info.textContent=id==='unlocks'?'All four realms are available in this developer preview. Live unlocks are not enabled here.':id==='games'?'Mystic Mosaics · £2.49 full game. Paid full-game bonus: 100 Golden Gems + 5 Rare Gems. Checkout is disabled in this preview.':'';
  }
  for(const [id,label] of sections){const b=document.createElement('button');b.type='button';b.dataset.tab=id;b.textContent=label;b.onclick=()=>select(id);tabs.append(b)}
  choices.prepend(tabs);select(shopTab);
  if(!purse.open)purse.showModal();
  purse.scrollTop=0;
}
$('purseBack').onclick=()=>merchant?.visible?purse.close():openWallet();
purse.addEventListener('close',()=>{
  if(merchant?.visible){
    $('purseTitle').textContent='Mystic Shop · Preview';
    merchant.refresh();
  }
});
$('purseClose').onclick=()=>purse.close();
{
  $('purseTitle').textContent=developerTest?'Mystic Shop · Preview':'Mystic Shop';
  for(const item of document.querySelectorAll('.currency-bar .currency')){
    item.tabIndex=0;
    item.setAttribute('role','button');
    item.setAttribute('aria-label','Open wallet · '+item.title);
    item.onclick=openWallet;
    item.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();openWallet()}};
  }
  const b=document.createElement('button');
  b.textContent=$('purseTitle').textContent;b.onclick=openWallet;
  $('reset').before(b);
}
