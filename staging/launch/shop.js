// Shared by the gateway and the in-game shop. The server quotes and verifies checkout.
window.MysticShop = async function(host, linked, signIn) {
  const root=host.shadowRoot || host.attachShadow({mode:'open'});
  root.innerHTML='<link rel="stylesheet" href="/shop.css?v=2"><div role="status">Checking your library…</div>';
  const message=root.querySelector('[role=status]');
  const names=MysticLibrary.games;
  const money=pence=>'£'+(pence/100).toFixed(2);
  const key=games=>[...games].sort().join(' ');
  try{
    const response=await fetch('/shop.json',{cache:'no-store'});
    if(!response.ok)throw Error('Shop unavailable');
    const catalogue=await response.json();
    const prices=new Map(catalogue.map(o=>[key(o.games),o.pence]));
    const owned=linked?await MysticLibrary.owned():new Set();
    if(!message.isConnected)return;
    const ids=Object.keys(names);
    const complete=ids.every(id=>owned.has(id));
    message.textContent=complete?'You own all three games. Enjoy your adventures!':
      linked?'One-time upgrades · Future levels included · Sanctuary locks still apply':
      'Sign in to purchase or restore your games. Sanctuary locks still apply.';
    const box=document.createElement('section');
    box.className='bundle';
    box.innerHTML=`
      <div class="bundlehead"><span aria-hidden="true">✧</span>
      <div><h2 id="title">Mystic Bundles</h2><small>Each paid full game includes a one-time bonus of 100 coins and 5 rare crystals, even in a bundle.</small></div></div>
      <div class="bundlechoices" role="group" aria-labelledby="title"></div>
      <div aria-live="polite" aria-atomic="true">
        <div class="bundletotal"><span id="bundlecount"></span><strong id="bundleprice"></strong></div>
        <small id="bundlesaving"></small>
      </div>
      <button type="button" class="buybtn" id="bundlecheckout" disabled></button>
      <div role="alert"></div>`;
    const find=selector=>box.querySelector(selector);
    const button=find('button');
    const error=find('[role=alert]');
    const inputs=ids.map(id=>{
      const row=document.createElement('label');
      const purchased=owned.has(id);
      row.className='bundlechoice'+(purchased?' owned':'');
      row.innerHTML=`<img src="/art/${id}" alt=""><span>${names[id][0]}
        <small>${purchased?'✓ Owned':money(prices.get(id))}</small></span>
        <input type="checkbox" data-bundle-game="${id}" value="${id}">`;
      const input=row.querySelector('input');
      input.disabled=purchased;
      find('.bundlechoices').append(row);
      return input;
    });
    const picked=()=>inputs.filter(i=>i.checked&&!owned.has(i.value)).map(i=>i.value);
    function refresh(){
      const games=picked(), n=games.length;
      const price=n?prices.get(key(games)):0;
      const saving=games.reduce((sum,id)=>sum+prices.get(id),0)-price;
      find('#bundlecount').textContent=n+(n===1?' game':' games')+' selected';
      find('#bundleprice').textContent=money(price);
      find('#bundlesaving').textContent=saving>0?'You save '+money(saving)+' compared with buying separately.':
        ids.length-owned.size>=2?'Choose at least two games for a bundle saving.':'';
      button.disabled=!n||!Number.isInteger(price);
      button.textContent=complete?'All games owned':(linked?'Continue':'Sign in to buy')+' · '+money(price);
    }
    box.onchange=refresh;
    button.onclick=async()=>{
      if(!linked)return signIn();
      const games=picked();
      if(!games.length)return;
      button.disabled=true;
      error.textContent='';
      for(const input of inputs)input.disabled=true;
      try{
        const current=await MysticLibrary.owned();
        if(ids.some(id=>owned.has(id)!==current.has(id))){
          await MysticShop(host,linked,signIn);
          return;
        }
        await MysticInterface.checkout({type:'games',games});
      }catch(e){error.textContent=e.message}
      finally{
        for(const input of inputs)input.disabled=owned.has(input.value);
        refresh();
      }
    };
    refresh();
    root.append(box);
  }catch{message.textContent='Unable to check your library. Reload to try again.'}
};
