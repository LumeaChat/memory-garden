// The same catalogue drives the gateway and in-game shop. The server rechecks
// the selection under the account lock before creating or reopening an order.
window.MysticShop = async function(host, linked, signIn) {
  const root=host.shadowRoot || host.attachShadow({mode:'open'});
  root.innerHTML='<link rel="stylesheet" href="/shop.css?v=1"><div role="status">Checking your library…</div>';
  const message=root.querySelector('[role=status]');
  const names=MysticLibrary.games;
  const money=pence=>'£'+(pence/100).toFixed(2);
  try{
    const response=await fetch('/shop.json',{cache:'no-store'});
    if(!response.ok)throw Error('Shop unavailable');
    const catalogue=await response.json();
    const owned=linked?await MysticLibrary.owned():new Set();
    const available=catalogue.filter(o=>o.games.every(id=>!owned.has(id)));
    const prices=new Map(catalogue.filter(o=>o.games.length===1).map(o=>[o.games[0],o.pence]));
    message.textContent=!available.length?'You own all three games. Enjoy your adventures!':
      linked?'One-time upgrades · Future levels included · Sanctuary locks still apply':
      'Sign in to purchase or restore your games. Sanctuary locks still apply.';
    const error=document.createElement('p');
    error.setAttribute('role','alert');
    root.append(error);
    function group(title,offers,bundle){
      if(!offers.length)return;
      const heading=document.createElement('h2');
      heading.textContent=title;
      const list=document.createElement('div');
      list.className=bundle?'bundles':'singles';
      root.append(heading,list);
      for(const {games,pence} of offers){
        const label=games.map(id=>names[id][0]).join(' + ');
        const item=document.createElement('article');
        const saving=games.reduce((sum,id)=>sum+prices.get(id),0)-pence;
        const id=games[0];
        item.innerHTML=bundle?
          '<div><small>Save '+money(saving)+'</small><h3>'+label+'</h3></div>':
          '<div class="art '+id+'"></div><h3>'+label+'</h3>';
        const button=document.createElement('button');
        button.dataset.games=games.join(' ');
        button.textContent=(bundle?'Get bundle':'Upgrade')+' · '+money(pence);
        button.setAttribute('aria-label',label+' for '+money(pence));
        button.onclick=async()=>{
          if(!linked)return signIn();
          button.disabled=true;
          try{
            const current=await MysticLibrary.owned();
            if(games.some(id=>current.has(id))){
              await MysticShop(host,linked,signIn);
              return;
            }
            await MysticInterface.checkout({type:'games',games});
          }catch(e){error.textContent=e.message;error.scrollIntoView({block:'nearest'})}
          finally{button.disabled=false}
        };
        item.append(button);list.append(item);
      }
    }
    group('Individual games',available.filter(o=>o.games.length===1),false);
    group('Game bundles',available.filter(o=>o.games.length>1),true);
  }catch{message.textContent='Unable to check your library. Reload to try again.'}
};
