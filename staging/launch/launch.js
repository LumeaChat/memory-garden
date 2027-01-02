(async()=>{
  const {games,api,owned}=MysticLibrary;
  const $=id=>document.getElementById(id);
  const covers={
    memory:'<div class="memory-cover"><img src="/art/memory?v=mg4b" alt="Memory Garden matching game artwork" loading="lazy"><div class="cover-motion memory-motion" aria-hidden="true"><i></i><div class="magic-dust"></div></div></div>',
    treasures:'<div class="treasure-cover" role="img" aria-label="Mystic Treasures matching game artwork"><div class="cover-motion treasure-motion" aria-hidden="true"><i></i><div class="magic-dust"></div></div></div>'
  };
  const panel=$('panel'),status=$('status');
  let me,rights;
  function show(title,description){
    $('heading').textContent=title;
    $('body').replaceChildren();$('notice').textContent='';
    const p=document.createElement('p');p.textContent=description;$('body').append(p);
    if(!panel.open)panel.showModal();
  }
  function button(parent,text,fn,style=''){
    const b=document.createElement('button');b.textContent=text;b.className=style;
    b.onclick=async()=>{b.disabled=true;try{await fn()}catch(e){
      (panel.open?$('notice'):status).textContent=e.message;
    }finally{b.disabled=false}};
    parent.append(b);return b;
  }
  function account(){
    if(me){
      show('Your account',me.email+' · Your wallet is shared across all three games.');
      button($('body'),'Restore purchases',async()=>{
        await owned(); location.replace('/?restored=1');
      });
      button($('body'),'Sign out',async()=>{await api('logout',{});location.replace(location.search.includes('shop=1')?'/?shop=1':'/')});
      return;
    }
    show('Sign in','Use your verified Mystic Games account to save across devices and restore purchases. Guest progress stays separate.');
    $('body').insertAdjacentHTML('beforeend','<form id="login"><input type="email" required autocomplete="email" aria-label="Email" placeholder="Email"><input type="password" required autocomplete="current-password" aria-label="Password" placeholder="Password"><button>Sign in</button></form>');
    $('login').onsubmit=async e=>{
      e.preventDefault();const [email,password]=e.target.elements;
      try{await api('login',{email:email.value,password:password.value});location.replace(location.search.includes('shop=1')?'/?shop=1':'/')}
      catch(error){$('notice').textContent=error.message}
    };
  }
  $('account').onclick=account;
  async function buy(ids){
    if(!me)return account();
    await MysticInterface.checkout({type:'games',games:ids});
  }
  try{
    me=await api('me');
    rights=me?await owned():new Set();
    if(me){
      $('account').textContent='Account';
      const w=await api('stage2/wallet/memory');
      $('wallet').textContent=w.coins+' coins · '+w.crystals+' rare crystals';
    }
    const query=new URLSearchParams(location.search);
    if(query.has('shop')){
      document.title='Shop · Mystic Games';
      const back=document.querySelector('.shopLink');
      back.href='/';back.textContent='Home';
      document.querySelector('main').innerHTML='<h1>Mystic Shop</h1><div id="offers"></div>';
      await MysticShop($('offers'),!!me,account);
      return;
    }
    status.textContent=me?(query.has('restored')?'Purchases checked. ':'')+
      'Your verified library · '+rights.size+' of 3 games upgraded':
      'Guest play · Sign in to save across devices and restore purchases.';
    for(const [id,[name,price,tag,help]] of Object.entries({...games,manor:['Tidy Manor',null,'Bring order to an enchanted home.']})){
      const gateway=document.createElement('article');
      gateway.id=id;
      gateway.className='gateway';
      gateway.innerHTML=covers[id]||`<picture>
        <source media="(min-width:880px)" srcset="/art/${id}-landscape?v=mg4c">
        <img alt="" src="/art/${id}?v=mg4b">
      </picture>`;
      const card=document.createElement('div');
      card.className='details';
      card.innerHTML='<h2>'+name+'</h2><p>'+tag+'</p>';
      gateway.append(card);
      $('games').append(gateway);
      if(!price){card.insertAdjacentHTML('beforeend','<strong class="soon">Coming soon</strong>');continue}
      const mosaic=id==='mosaics';
      const base='/preview-500/launch-candidate/';
      let url=mosaic?'/mystic-tapestries-development/index.html':base+'index.html?game='+id+'&guest=1';
      let label='Play free';
      if(me){
        label=rights.has(id)?'Play':'Play free';
        if(mosaic){
          url='/mystic-tapestries-development/account.html?account=1&route='+await api('stage2/route/mosaics');
          if((await api('stage2/saves/mosaics')).progress)label='Resume';
        }else{
          const state=await api('stage2/economy/'+id);
          const round=state.data.rounds.at(-1);
          url=base+'index.html?game='+id+'&account=1';
          if(round){
            label='Resume level '+round.level;
            url=base+id+'.html?'+new URLSearchParams({game:id,level:round.level,mode:round.mode,account:1,action:'resume'});
          }else if(state.data.completedThrough)label='Continue';
          if(state.entitlementReview)card.querySelector('p').textContent='Save preserved. Check your purchasing account.';
        }
      }else if(mosaic?localStorage.getItem('mtDevelopmentJourney1Player'):
        sessionStorage.getItem('mystic-preview-500:guest:ledger:'+id))label='Continue';
      const link=document.createElement('a');link.textContent=label;link.href=url;link.className='primary';card.append(link);
      button(card,'How to play',()=>show(name,help),'minor');
      if(!rights.has(id)){
        const bonus=document.createElement('small');
        bonus.textContent=mosaic?'Paid upgrade bonus · 100 Golden Gems + 5 Rare Gems once':
          'Paid upgrade bonus · 100 coins + 5 rare crystals once';
        card.append(bonus);
        button(card,'Upgrade · '+price+' once',()=>buy([id]),'minor');
      }
      else card.insertAdjacentHTML('beforeend','<small>Full game owned</small>');
    }
    (()=>{const random=(a,b)=>a+Math.random()*(b-a);
    for(const layer of document.querySelectorAll('.cover-motion')){
    const dust=layer.querySelector('.magic-dust');
    function vary(p,initial){p.style.setProperty('--x',random(5,94)+'%');p.style.setProperty('--y',random(8,94)+'%');p.style.setProperty('--size',random(p.classList.contains('star')?4:1.5,p.classList.contains('star')?8:3.8)+'px');p.style.setProperty('--alpha',random(.5,.95));p.style.setProperty('--duration',random(10,17)+'s');p.style.setProperty('--dx',random(-4,4)+'px');if(initial)p.style.setProperty('--delay',-random(0,17)+'s');}
    for(let n=0;n<12;n++){const p=document.createElement('span');if(n%5===0)p.className='star';vary(p,true);p.addEventListener('animationiteration',()=>vary(p,false));dust.append(p)}
    if('IntersectionObserver' in window)new IntersectionObserver(([entry])=>layer.classList.toggle('in-view',entry.isIntersecting)).observe(layer);else layer.classList.add('in-view');
    }
    })();
    if(query.has('account'))account();
    if(Object.hasOwn(games,query.get('play')))$(query.get('play')).querySelector('a').click();
  }catch{status.textContent='Library unavailable. Reload to reconnect safely.'}
})();
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
