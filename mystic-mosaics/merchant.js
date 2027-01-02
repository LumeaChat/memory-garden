// Adapt Mosaics' current test wallet. The shared shop never writes to storage.
let merchant;
function mosaicsShop(){
  purse.classList.add('merchant-review');
  $('purseClose').hidden=true;
  const kinds=Object.keys(unlockAt);
  const gem=id=>$(id).parentElement.querySelector('svg').cloneNode(true);
  function artwork(...keys){
    const art=document.createElement('template');
    art.innerHTML=keys.map(k=>spellArt(k,'merchant-'+keys.length+'-'+k)).join('');
    return art.content;
  }
  function review(action,picks,text){
    $('purseTitle').textContent=action==='fund'?'Test funds':
      action==='buy'||action==='pair'?'Review purchase':'Review exchange';
    $('purseConfirm').textContent=action==='buy'||action==='pair'?'Confirm purchase':'Confirm exchange';
    $('purseBack').textContent='Cancel';
    walletOffer(action,picks,text);
    if(!purse.open)purse.showModal();
    $('purseBack').focus();
  }
  function booster(k){
    const title=magicKinds[k][0],detail=MosaicEconomy.prices[k]+' Golden Gems';
    return {title,detail,hideTitle:true,priceIcon:gem('gold'),priceAmount:MosaicEconomy.prices[k],priceLabel:detail,art:artwork(k),held:wallet.inventory[k],
      locked:magicUnlocked(k)?null:'Locked · Level '+unlockAt[k],
      onChoose:()=>review('buy',[k],'Buy 1 '+title+' for '+detail+'?')};
  }
  function bundle(){
    const available=kinds.filter(magicUnlocked);
    return {title:'Choose two boosters',detail:'5 charges each · 1 Rare Gem',priceIcon:gem('rareTotal'),priceAmount:'1 · 5 charges each',priceLabel:'1 Rare Gem for 5 charges each',
      locked:available.length<2?'Unlock two boosters to buy':null,
      art:artwork('carpet','blast'),
      onChoose:()=>{
        const choices=$('purseChoices');
        choices.replaceChildren();
        choices.hidden=false;
        $('purseTitle').textContent='Booster bundle';
        $('purseMessage').textContent='Choose two different boosters.';
        $('purseConfirm').hidden=true;
        $('purseBack').hidden=false;
        $('purseBack').textContent='Cancel';
        appendBoosterPair(choices,available,review);
        purse.showModal();
      }};
  }
  // Informational only. Stage 4 catalogue prices, with no checkout binding.
  function showBundles(){
    $('purseTitle').textContent='Game bundles';
    $('purseChoices').hidden=$('purseConfirm').hidden=true;
    $('purseMessage').innerHTML=`
      <p>Memory Garden + Mystic Treasures · £4.99</p>
      <p>Memory Garden + Mystic Mosaics · £4.49</p>
      <p>Mystic Mosaics + Mystic Treasures · £4.49</p>
      <p>All three games · £6.99</p>
      <p>Each paid full game includes 100 Golden Gems and 5 Rare Gems once. Checkout is unavailable in this preview.</p>`;
    $('purseBack').hidden=false;
    $('purseBack').textContent='Back to shop';
    purse.showModal();
  }
  const offer=(action,title,detail,id)=>({title,detail,hideTitle:true,receiveIcon:gem(id),receiveAmount:action==='crystal'?1:200,art:gem(id),priceIcon:gem(action==='crystal'?'gold':'rareTotal'),priceAmount:action==='crystal'?200:1,priceLabel:title+' · '+detail,
    onChoose:()=>review(action,[],title+' · '+detail)});
  const label=(title,detail)=>({title,detail});
  return createIllustratedShop({
    subtitle:'Mosaics · Test wallet only',
    balances:()=>[
      {icon:gem('gold'),value:wallet.coins,label:'Golden Gems'},
      {icon:gem('rareTotal'),value:wallet.crystals,label:'Rare Gems'}
    ],
    funding:()=>review('fund',[],'Add test funds · 500 Golden Gems + 3 Rare Gems'),
    departments:{
      Boosters:()=>[[booster('lift'),booster('recall')],[booster('carpet'),booster('blast')],[bundle()]],
      Exchange:()=>[
        [offer('crystal','Receive 1 Rare Gem','Pay 200 Golden Gems','rareTotal')],
        [offer('coins','Receive 200 Golden Gems','Pay 1 Rare Gem','gold')],
        []
      ],
      Unlocks:()=>{
        const realms=realmArt.map(([,name,image])=>({title:name.replace(/ Realm$/,''),image,onChoose:()=>{
          $('purseTitle').textContent=name;
          $('purseChoices').hidden=$('purseConfirm').hidden=true;
          $('purseMessage').textContent='This realm is already available in the developer preview. No unlock purchase is needed.';
          $('purseBack').hidden=false;
          $('purseBack').textContent='Back to shop';
          purse.showModal();
        }}));
        return [realms.slice(0,2),realms.slice(2)];
      },
      Games:()=>{
        const game=(title,image,detail,status)=>({title,image,status,onChoose:()=>{
          $('purseTitle').textContent=title;
          $('purseChoices').hidden=$('purseConfirm').hidden=true;
          $('purseMessage').textContent=detail;
          $('purseBack').hidden=false;
          $('purseBack').textContent='Back to shop';
          purse.showModal();
        }});
        return [
          [game('Memory Garden','../preview-500/assets/cards/tree-of-life/memory-garden/seed-of-life.png','Full game · £2.99. Checkout unavailable in this preview.'),game('Mystic Treasures','https://gcdn.picsart.com/picsart-mcp/ea69dea3-a665-4a37-ba60-906864a60028.png','Full game · £2.99. Checkout unavailable in this preview.')],
          [game('Mystic Mosaics','mosaic/purple-hammer.png','Coming soon · £2.49','Coming soon'),game('Tidy Manor','../tidy-manor-development/ground-floor-manor-corridor.png','Coming soon','Coming soon')],
          [{title:'Bundle prices ›',detail:'',onChoose:showBundles}]
        ];
      }
    }
  });
}
