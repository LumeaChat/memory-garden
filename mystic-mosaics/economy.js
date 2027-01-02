// One developer-preview ledger in the same atomic record as the player journey.
// The launch candidates have separate per-game roots, not a common account.
const MosaicEconomy=(()=>{
  const prices={lift:50,recall:50,carpet:100,blast:100};
  const rates={Introductory:15,Easy:15,Moderate:25,Normal:25,Hard:40,'Super Hard':100};
  const hiddenPeriod=20;
  const valid=n=>Number.isSafeInteger(n)&&n>=0;
  function verify(w){
    if(![w.coins,w.crystals,...Object.keys(prices).map(k=>w.inventory[k])].every(valid))
      throw Error('Insufficient balance or invalid inventory.');
    return w;
  }
  function welcome(claims=[],legacyGold=0){
    // Historical completions count towards milestones but cannot pay again.
    const completed=[...new Set(claims.map(String))];
    return verify({coins:200+legacyGold,crystals:Math.floor(completed.length/10)+Number(completed.includes('5')),
      inventory:{lift:2,recall:2,carpet:2,blast:2},completed,shattered:[...completed],
      used:[],found:[],clean:[],welcome:true});
  }
  function edit(w){
    return {...w,inventory:{...w.inventory}};
  }
  function trade(wallet,action,choices=[]){
    const w=edit(wallet);
    if(action==='crystal'){w.coins-=200;w.crystals++}
    else if(action==='coins'){w.crystals--;w.coins+=200}
    else if(action==='pair'||action==='buy'){
      const pair=action==='pair';
      if(choices.length!==(pair?2:1)||new Set(choices).size!==choices.length||
         choices.some(k=>!Object.hasOwn(prices,k)))throw Error('Choose distinct boosters.');
      if(pair)w.crystals--;else w.coins-=prices[choices[0]];
      for(const k of choices)w.inventory[k]+=pair?5:1;
    }else throw Error('Unknown exchange.');
    return verify(w);
  }
  function skip(wallet,family,payment){
    const owned=wallet.skippedFamilies||[];
    if(owned.includes(family)){
      if(payment!=='free')throw Error('This design is already covered.');
      return verify(wallet);
    }
    const w=edit(wallet);
    if(payment==='coins')w.coins-=100;
    else if(payment==='crystals')w.crystals--;
    else throw Error('Choose a payment.');
    w.skippedFamilies=owned.concat(family);
    return verify(w);
  }
  function hiddenTile(id,positions,collection=false){
    let hash=2166136261;
    for(const c of 'mosaic/'+id)hash=Math.imul(hash^c.charCodeAt(0),16777619)>>>0;
    return collection||hash%hiddenPeriod===0?positions[Math.floor(hash/hiddenPeriod)%positions.length]:-1;
  }
  function settle(wallet,{id,number,difficulty,inventory,found,shatter,restore,testStage=false}){
    const w=edit(wallet);
    const used=Object.keys(prices).filter(k=>inventory[k]!==w.inventory[k]);
    if(used.length){
      if(used.length!==1||inventory[used[0]]!==w.inventory[used[0]]-1)throw Error('Invalid charge change.');
      w.inventory={...inventory};
      if(!w.used.includes(id))w.used=w.used.concat(id);
    }
    const completed=w.completed.includes(id);
    if(found&&!completed&&!w.found.includes(id)){
      w.found=w.found.concat(id);
      w.crystals++;
    }
    if(!shatter&&!restore)return verify(w);
    if(!Object.hasOwn(rates,difficulty))throw Error('Unknown mosaic difficulty.');
    if(shatter&&!w.shattered.includes(id)){
      w.shattered=w.shattered.concat(id);
      w.coins+=rates[difficulty];
    }
    // The test selector can start Restore first. Pay that stage once and
    // defer the completion bonus and milestones until both receipts exist.
    const early=testStage&&w.restoreFirst?.includes(id);
    if(restore&&!completed&&!w.shattered.includes(id)){
      if(!testStage)throw Error('Missing Shatter receipt.');
      if(!early){
        w.restoreFirst=(w.restoreFirst||[]).concat(id);
        w.coins+=rates[difficulty];
      }
    }else if(!completed&&(restore||early&&shatter)){
      w.completed=w.completed.concat(id);
      w.coins+=(early?0:rates[difficulty])+10;
      if(number===5)w.crystals++;
      if(w.completed.length%10===0)w.crystals++;
      if(difficulty==='Super Hard'&&!w.used.includes(id)){
        w.clean=w.clean.concat(id);
        w.crystals++;
      }
    }
    return verify(w);
  }
  return {prices,rates,verify,welcome,trade,skip,hiddenTile,settle};
})();
